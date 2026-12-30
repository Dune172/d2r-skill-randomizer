/**
 * Cain's clues and the bounty list: what the exploration options (src/lib/exploration.ts) put
 * in Deckard Cain's gossip. The quest shuffle's own hint text (open-acts/hints.ts) is frozen;
 * these lines replace some of his gossip after it, and only when an option is on.
 *
 *  needed    a place that holds something the seed can't be finished without (one per act)
 *  path      the dungeon a door leads to now, when that dungeon left its own field
 *  skip      a dungeon that holds nothing you need, nor anyone with a bounty
 *  sighting  where a bounty target that moved is now
 *
 * In each act the first line keeps the quest shuffle's count and the next lists the bounties;
 * the rest are clues about that act (Cain never gossips in Act V, so Act III has its clues).
 */
import type { EntranceLink } from './entrance-shuffle';
import { ENTRANCES } from './entrance-shuffle';
import { BOUNTY_KILLS } from '../bounties';
import { NAMED_MONSTER_SLOTS } from './named-slots';
import { sweep } from './open-acts/fill';
import { CAIN_GOSSIP_KEYS } from './open-acts/hints';
import {
  activeLocations, cainRescued, goalReached, keyItems,
  type ItemCode, type LocationId, type OpenActsOptions, type PoolLocation,
} from './open-acts/pool';
import { createRNG } from './seed';

/** Where a quest spot is, for the spots that aren't one of NAMED_MONSTER_SLOTS. */
const SPOT_PLACES: Partial<Record<LocationId, string>> = {
  'inifuss-tree': 'the Dark Wood', malus: 'the Barracks', wirt: 'Tristram', 'cube-chest': 'the Halls of the Dead',
  'staff-chest': 'the Maggot Lair', 'lam-esen': 'the Ruined Temple', 'heart-chest': 'the Kurast Sewers',
  'eye-chest': 'the Spider Cavern', 'brain-chest': 'the Flayer Dungeon', 'blood-raven': 'the Burial Grounds',
  andariel: 'the Catacombs', griswold: 'Tristram', radament: "Radament's Lair", summoner: 'the Arcane Sanctuary',
  duriel: "Duriel's Lair", icehawk: 'the Kurast Sewers', 'viper-altar': 'the Claw Viper Temple',
  'gidbinn-altar': 'the Flayer Jungle', countess: 'the Forgotten Tower', coldworm: 'the Maggot Lair',
  'scroll-chest': "Radament's Lair", 'tower-tome': 'the Stony Field', smith: 'the Barracks',
};

export function spotPlace(loc: PoolLocation): string {
  const place = SPOT_PLACES[loc.id]
    ?? (loc.kind === 'boss' ? NAMED_MONSTER_SLOTS.find(s => s.superunique === loc.superunique)?.place : undefined);
  if (!place) throw new Error(`clues: no place for ${loc.id}`);
  return place;
}

/** Dead ends: a player loses nothing by leaving them out. Every other quest spot is on the way. */
const SKIPPABLE = new Set([...ENTRANCES.map(e => e.dungeonName), 'Tristram', "Radament's Lair", 'the Kurast Sewers']);

export interface QuestPlacement { placements: ReadonlyMap<LocationId, ItemCode>; opts: OpenActsOptions }

/**
 * The items this seed can't reach Mephisto without. Fewer than keyItems when
 * acts start open: the Staff of Kings, say, matters only if Duriel or Act III is behind it.
 */
export function requiredItems({ placements, opts }: QuestPlacement): Set<ItemCode> {
  // With Cain rescued his stones are open, and the Scroll's spot drops nothing.
  const start: ItemCode[] = [...(opts.startWithCube ? ['box' as const] : []), ...(cainRescued(opts) ? ['bks' as const] : [])];
  return new Set(keyItems(opts).filter(k => !start.includes(k)
    && !goalReached(sweep(activeLocations(opts), new Map([...placements].filter(([, item]) => item !== k)), start, opts).owned)));
}

export interface PlaceVerdict { act: 1 | 2 | 3; place: string; verdict: 'needed' | 'skip' | 'other' }

/** Every place with a quest spot: needed, safe to skip, or neither (say, only a spare key item). */
export function placeVerdicts(quest: QuestPlacement): PlaceVerdict[] {
  const { placements, opts } = quest;
  const required = requiredItems(quest);
  const keys = new Set(keyItems(opts));
  const places = new Map<string, PlaceVerdict>();
  for (const loc of activeLocations(opts)) {
    const place = spotPlace(loc);
    const entry = places.get(place) ?? { act: loc.act, place, verdict: SKIPPABLE.has(place) ? 'skip' as const : 'other' as const };
    const item = placements.get(loc.id);
    if (item && required.has(item)) entry.verdict = 'needed';
    else if (item && keys.has(item) && entry.verdict === 'skip') entry.verdict = 'other';
    places.set(place, entry);
  }
  // Pool version 1 leaves the Amulet of the Viper on its altar.
  const temple = places.get('the Claw Viper Temple');
  if ((opts.pool ?? 1) < 2 && temple?.verdict === 'skip') temple.verdict = 'other';
  return [...places.values()];
}

export interface BountySpot { name: string; act: number; place: string; moved: boolean }

export interface ClueInput {
  seed: number;
  /** Cain's clues are on; without them only the bounty list is written. */
  clues: boolean;
  /** The bounty targets and where each is now; empty without a bounty hunt. */
  bounty: readonly BountySpot[];
  /** The entrance shuffle's links, or null. */
  doors: readonly EntranceLink[] | null;
  /** The quest shuffle, or null when it is off or its hints are. */
  quest: QuestPlacement | null;
}

type Kind = 'needed' | 'path' | 'skip' | 'sighting';
export interface Clue { kind: Kind; act: number; subject: string; text: string }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Every clue that is true of this seed, before any is chosen. */
export function allClues({ bounty, doors, quest }: ClueInput): Clue[] {
  const verdicts = quest ? placeVerdicts(quest) : [];
  const hunted = new Set(bounty.map(b => b.place));
  const twoDoors = (field: number) => ENTRANCES.filter(e => e.field === field).length > 1;
  return [
    ...verdicts.filter(v => v.verdict === 'needed').map(v => ({
      kind: 'needed' as const, act: v.act, subject: v.place, text: `Mark this well. Something you need lies in ${v.place}.` })),
    ...verdicts.filter(v => v.verdict === 'skip' && !hunted.has(v.place)).map(v => ({
      kind: 'skip' as const, act: v.act, subject: v.place, text: `Do not waste your strength, my friend. There is nothing you need in ${v.place}.` })),
    ...(doors ?? []).filter(d => d.entrance.field !== d.leadsTo.field).map(({ entrance: e, leadsTo }) => ({
      kind: 'path' as const, act: e.act, subject: leadsTo.dungeonName,
      text: twoDoors(e.field)
        ? `The old paths have shifted. A door in ${e.fieldName} now leads to ${leadsTo.dungeonName}.`
        : `The old paths have shifted. The dungeon door in ${e.fieldName} now leads to ${leadsTo.dungeonName}.` })),
    ...bounty.filter(b => b.moved).map(b => ({
      kind: 'sighting' as const, act: b.act, subject: b.name, text: `Travelers speak of ${b.name}. The fiend now haunts ${b.place}.` })),
  ];
}

export function bountyLine(bounty: readonly BountySpot[]): string {
  const names = bounty.map(b => b.name);
  return `${cap(NUMBERS[names.length])} fiends have a price on their heads: ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}. `
    + `Slay any ${NUMBERS[BOUNTY_KILLS]} of them before you face Baal.`;
}
const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** vo.json key → line, for the gossip these options change. */
export function cainClues(input: ClueInput): Record<string, string> {
  const { seed, clues, bounty, quest } = input;
  const out: Record<string, string> = {};
  if (!clues && !bounty.length) return out;
  const rng = createRNG(seed ^ 0x434c5545); // 'CLUE'
  // Doors to dungeons with a quest spot come first: those are the ones players look for.
  const wanted = new Set(quest ? placeVerdicts(quest).map(v => v.place) : []);
  const pool = clues ? rng.shuffle(allClues(input)) : [];
  pool.sort((a, b) => Number(b.kind === 'path' && wanted.has(b.subject)) - Number(a.kind === 'path' && wanted.has(a.subject)));
  for (const act of [1, 2, 3]) {
    const keys: string[] = CAIN_GOSSIP_KEYS.filter(k => k.startsWith(act === 1 ? 'CainGossip' : `CainAct${act}Gossip`));
    if (quest) keys.shift(); // how many items lie in each act (hints.ts)
    if (bounty.length) out[keys.shift()!] = bountyLine(bounty);
    const mine = (kind: Kind) => pool.filter(c => c.kind === kind && (c.act === act || (act === 3 && c.act > 3)));
    const queues: Clue[][] = [mine('needed').slice(0, 1), mine('path'), mine('skip'), mine('sighting')];
    while (keys.length && queues.some(q => q.length)) {
      for (const q of queues) if (keys.length && q.length) out[keys.shift()!] = q.shift()!.text;
    }
  }
  return out;
}
