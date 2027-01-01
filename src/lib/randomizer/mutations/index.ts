/**
 * Mutation orchestrator: challenge mutations and player-picked ones alike.
 * Server-only — imports file I/O via the individual mutation modules.
 */
import { MUTATIONS, getMutationIds, getActiveMutations, assertNoConflictingMutations } from '@/lib/mutations/registry';
import { applyHyperdrive } from './hyperdrive';
import { applyHeavyBurden, injectArmorProcs } from './heavy-burden';
import { applyHollowShell } from './hollow-shell';
import { applyBloodthirst } from './bloodthirst';
import { applyTheHorde } from './the-horde';
import { applyGlassCannon } from './glass-cannon';
import { applyPestilence } from './pestilence';
import { applyArcaneSurge } from './arcane-surge';
import { applyTitansGrip, injectWeaponProcs } from './titans-grip';
import { applyDeadReckoning } from './dead-reckoning';
import { applyTemperedEdge } from './tempered-edge';
import { applyEntropy } from './entropy';
import { applyHouseAlwaysWins } from './house-always-wins';
import { applyMolasses } from './molasses';
import { applyNoGuard, NO_GUARD_EXCLUDED_SKILLS } from './no-guard';
import { GLASS_CANNON_EXCLUDED_SKILLS, glassCannonExcludesSkills } from '../../mutations/glass-cannon-skills';
import { applyCourtOfKings } from './court-of-kings';
import { applyBandOfBrothers } from './band-of-brothers';
import { applyKrampus } from './krampus';
import { applyColdSnap } from './cold-snap';
import { applyHolyCow } from './holy-cow';
import { applyHuntingSeason } from './hunting-season';
import { applySoulmates } from './soulmates';
import { applyLovestruck } from './lovestruck';
import { applyHeartbreaker } from './heartbreaker';
import { assertNoFractionalCells } from './util';
import type { MonsterCopy } from '../monster-pets';

export { getActiveMutations };

/**
 * All mutable txt data needed across mutations.
 * Tables match loadTxtFile() output; the optional destination map is metadata.
 */
export interface MutationContext {
  monsterDestinationActs?: ReadonlyMap<string, number>;
  /** The challenge number, or 0 for a Generate page pick; absent is 0. */
  weekNumber?: number;
  /** Wrapped Presents each new character starts with (Krampus Is Coming); absent is 1. */
  presentCount?: number;
  monstats:      { headers: string[]; rows: string[][] };
  charstats:     { headers: string[]; rows: string[][] };
  skills:        { headers: string[]; rows: string[][] };
  superuniques:  { headers: string[]; rows: string[][] };
  treasureclass: { headers: string[]; rows: string[][] };
  experience:    { headers: string[]; rows: string[][] };
  armor:         { headers: string[]; rows: string[][] };
  weapons:       { headers: string[]; rows: string[][] };
  misc:          { headers: string[]; rows: string[][] };
  uniqueitems:   { headers: string[]; rows: string[][] };
  magicprefix:   { headers: string[]; rows: string[][] };
  magicsuffix:   { headers: string[]; rows: string[][] };
  levels:        { headers: string[]; rows: string[][] };
  hireling:      { headers: string[]; rows: string[][] };
  /** monumod.txt and monprop.txt (every mod ships both: generate-mod moves superunique auras into monprop). */
  monumod:       { headers: string[]; rows: string[][] };
  monprop:       { headers: string[]; rows: string[][] };
  /** cubemain.txt and itemtypes.txt — loaded only when Krampus Is Coming or Heartbreaker is active (their cube recipes). */
  cubemain?:     { headers: string[]; rows: string[][] };
  itemtypes?:    { headers: string[]; rows: string[][] };
  /** itemstatcost.txt and properties.txt — loaded only when Krampus Is Coming is active (the present's tooltip hint). */
  itemstatcost?: { headers: string[]; rows: string[][] };
  properties?:   { headers: string[]; rows: string[][] };
  /** monseq.txt (monster animation sequences) — loaded only when Holy Cow is active. */
  monseq?:       { headers: string[]; rows: string[][] };
  /** skilldesc.txt, the unshuffled skill tables and the ring skill's icon — only when Lovestruck is active. */
  skilldesc?:        { headers: string[]; rows: string[][] };
  vanillaSkills?:    { headers: string[]; rows: string[][] };
  vanillaSkilldesc?: { headers: string[]; rows: string[][] };
  ringIconCel?: number;
  /**
   * hd/character/monsters.json (monster id → HD token), mutable. Krampus, Holy Cow
   * and Soulmates add their rows here; the generator ships it whenever it is present.
   */
  monsterGraphics?: Record<string, string>;
  /** Monster rows a mutation copied, so Bind Demon can still take them (monster-pets.ts). */
  monsterCopies?: MonsterCopy[];
}

type ApplyFn = (ctx: MutationContext) => void;

const APPLY_FNS: Record<number, ApplyFn> = {
  1:  applyHyperdrive,
  2:  applyHeavyBurden,
  3:  applyHollowShell,
  4:  applyBloodthirst,
  5:  applyTheHorde,
  6:  applyGlassCannon,
  7:  applyPestilence,
  8:  applyArcaneSurge,
  9:  applyHouseAlwaysWins,
  10: applyTemperedEdge,
  11: applyTitansGrip,
  13: applyDeadReckoning,
  14: applyEntropy,
  15: applyMolasses,
  16: applyNoGuard,
  17: applyCourtOfKings,
  18: applyBandOfBrothers,
  20: applyKrampus,
  21: applyColdSnap,
  22: applyHolyCow,
  23: applyHuntingSeason,
  24: applySoulmates,
  25: applyLovestruck,
  26: applyHeartbreaker,
  // Forgotten Arts (19) needs final skill IDs and art assets: the route applies it last.
};

/** True if the mutation with this slug is in the list. */
export function hasMutation(ids: readonly number[], mutationId: string): boolean {
  return ids.some((id) => MUTATIONS[id]?.id === mutationId);
}

/**
 * Skills the active mutations remove from the shuffle pool entirely.
 *
 * Placement runs long before applyMutations — the tree is already built by
 * the time mutations touch txt data — so this is a PRE-hook, passed straight into
 * placeSkills(opts.excludeSkills). Excluded skills do not appear in any tree;
 * their slot is filled by a substitute that keeps the dropped skill's row
 * identity and borrows another placed skill's mechanics.
 *
 * Callers must pass the same set to the preview endpoint, or the spoiler tree
 * will not match the tree in the generated mod.
 *
 * `weekNumber` is the challenge number (0 for Generate page picks): Glass Cannon's
 * Thorns removal starts at a set challenge so earlier seeds keep their trees.
 */
export function getMutationExcludedSkillsFor(ids: readonly number[], weekNumber = 0): Set<string> {
  const excluded = new Set<string>();
  if (hasMutation(ids, 'no-guard')) {
    for (const name of NO_GUARD_EXCLUDED_SKILLS) excluded.add(name);
  }
  if (hasMutation(ids, 'glass-cannon') && glassCannonExcludesSkills(weekNumber)) {
    for (const name of GLASS_CANNON_EXCLUDED_SKILLS) excluded.add(name);
  }
  return excluded;
}

/** Week-number form of getMutationExcludedSkillsFor (0 = no challenge). */
export function getMutationExcludedSkills(weekNumber: number): Set<string> {
  return getMutationExcludedSkillsFor(weekNumber > 0 ? getMutationIds(weekNumber) : [], weekNumber);
}

/**
 * Pre-remap hook: inject magic affix modifications that must be in place
 * before remapClassItemSkills runs so skill IDs are assigned correctly.
 * Call this on raw affix data, before the skill remapper.
 */
export function preApplyMagicAffixMutationsFor(
  ids: readonly number[],
  prefix: { headers: string[]; rows: string[][] },
  suffix: { headers: string[]; rows: string[][] },
): void {
  for (const id of ids) {
    if (MUTATIONS[id]?.id === 'heavy-burden') {
      injectArmorProcs(prefix.headers, prefix.rows);
      injectArmorProcs(suffix.headers, suffix.rows);
    }
    if (MUTATIONS[id]?.id === 'titans-grip') {
      injectWeaponProcs(prefix.headers, prefix.rows);
      injectWeaponProcs(suffix.headers, suffix.rows);
    }
  }
}

/** Week-number form of preApplyMagicAffixMutationsFor. */
export function preApplyMagicAffixMutations(
  weekNumber: number,
  prefix: { headers: string[]; rows: string[][] },
  suffix: { headers: string[]; rows: string[][] },
): void {
  preApplyMagicAffixMutationsFor(getMutationIds(weekNumber), prefix, suffix);
}

/** True if the given mutation id is one of the active mutations for this week number. */
export function isMutationActiveForWeek(weekNumber: number, mutationId: string): boolean {
  return hasMutation(getMutationIds(weekNumber), mutationId);
}

/** Apply these mutations, in list order, to the provided context. */
export function applyMutations(ids: readonly number[], ctx: MutationContext): void {
  assertNoConflictingMutations(ids);
  for (const id of ids) {
    const fn = APPLY_FNS[id];
    if (fn) fn(ctx);
  }

  // Every txt column a mutation touches is an integer field, and the game
  // misreads a decimal cell as a much larger number. Vanilla data has no bare
  // decimal cells, so any match here is a mutation bug. skilldesc.txt is the exception
  // (Energy Shield's tooltip has -6.25), and the vanilla skill tables are only read.
  const unchecked = new Set(['monsterGraphics', 'monsterCopies', 'skilldesc', 'vanillaSkills', 'vanillaSkilldesc']);
  for (const [name, file] of Object.entries(ctx) as [string, MutationContext[keyof MutationContext]][]) {
    if (!file || typeof file !== 'object' || unchecked.has(name) || !('headers' in file)) continue;
    if (typeof file.headers === 'string' || typeof file.rows === 'string') continue;
    assertNoFractionalCells(`${name}.txt`, file.headers, file.rows);
  }
}

/** Apply the active mutations for the given week number to the provided context. */
export function applyWeeklyMutations(weekNumber: number, ctx: MutationContext): void {
  applyMutations(getMutationIds(weekNumber), { ...ctx, weekNumber });
}
