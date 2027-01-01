/**
 * generate-mod.ts — the randomization pipeline: seed and options in, mod zip out.
 *
 * Moved verbatim out of src/app/api/randomize/route.ts so the pipeline has one reusable
 * entry point. The route keeps what belongs to a request (parsing, the cache key, the
 * queue and the rate limit); everything that decides a mod's bytes lives here.
 *
 * RNG CONSUMPTION ORDER IS LOAD-BEARING. `rng` flows through runPlacement ->
 * updateSkillsSynergies -> updateSkillDescSynergies -> the StartSkill pick, and
 * reordering any of those silently changes every seed's mod. Guarded by
 * scripts/verify-generate-mod-refactor.mjs, which hashes every zip entry across a spread
 * of option tuples against a fixture. Run it against a cold zip cache
 * (`node scripts/dev-cold-cache.mjs`): a structural change alters no cache key, so a
 * warm cache would serve old zips and pass without running the new code.
 */
import fs from 'fs';
import path from 'path';
import { createRNG } from '@/lib/randomizer/seed';
import { loadTreeGrid, loadSkills, loadSkillDescs, loadTxtFile, serializeTxtFile, loadSkillStrings, txtDir, type GameData } from '@/lib/data-loader';
import { engineRefFixes, groupByClass, levelBalancedPlacement } from '@/lib/randomizer/skill-placer';
import { animatedRows, buildHdAnimations } from '@/lib/randomizer/hd-animations';
import { buildMissileGraphics } from '@/lib/randomizer/missile-graphics';
import { resolveMechanics } from '@/lib/randomizer/skill-mechanics';
import { remapMissileSynergies, shareSubstituteSynergies, type MissileSynergyInput } from '@/lib/randomizer/missile-synergies';
import { runPlacement } from '@/lib/randomizer/placement-step';
import type { ResolvedClassBuild } from '@/lib/builder/class-build-server';
import { applyRaceMode, getHirelingSkillNames, pickRaceClassCode, RACE_LOCKED_REQLEVEL } from '@/lib/randomizer/race-mode';
import { updateSkillsSynergies, updateSkillDescSynergies } from '@/lib/randomizer/synergy-updater';
import { isSwingJab, writeSkillsRows, reorderSkillsRows } from '@/lib/randomizer/skills-writer';
import { buildControllerSkillSettings } from '@/lib/randomizer/controller-skills-writer';
import { writeSkillDescRows } from '@/lib/randomizer/skilldesc-writer';
import { assignPrerequisites } from '@/lib/randomizer/prereq-assigner';
import { buildAllTreeSprites } from '@/lib/sprites/tree-stitcher';
import { buildAllIconSprites, buildHireableSprite } from '@/lib/sprites/icon-assembler';
import { challengeItemRando, challengeMonsterSelection } from '@/lib/challenge/rules';
import { buildZip } from '@/lib/zip-builder';
import { loadPatchedAnimAssets } from '@/lib/anim/anim-assets';
import { scaleMonstats } from '@/lib/randomizer/players-scaler';
import { SPOTS_CLOSED_BY_GUESTS, applyGuests, contentsLevel, planGuests, withGuests } from '@/lib/randomizer/dungeon-guests';
import { dungeonFloorLevels, matchDungeonLevels } from '@/lib/randomizer/dungeon-levels';
import { ENTRANCE_QUEST_LINES, UNKNOWN_DUNGEON, shuffleEntrances } from '@/lib/randomizer/entrance-shuffle';
import { cainClues, townGossip } from '@/lib/randomizer/clues';
import { dangerMap } from '@/lib/randomizer/danger';
import { BOUNTY_KILLS, bountyTargets } from '@/lib/bounties';
import { shuffleNamedMonsters } from '@/lib/randomizer/named-monsters';
import { randomizeEnemies, finalizeEnemyManifest, refreshEnemyManifest } from '@/lib/randomizer/enemy-randomizer';
import { addMonsterStrings } from '@/lib/monster-strings';
import { PARTNER_NAMES } from '@/lib/randomizer/mutations/soulmates';
import { addMonsterCopyPetRows, type MonsterCopy } from '@/lib/randomizer/monster-pets';
import { remapMonstatsSkillIds, stripSubstitutedHirelingSkills, stripSubstitutedMonsterSkills } from '@/lib/randomizer/monstats-skill-remapper';
import { addMercenarySkillCopies, pointMercenaryMonstatsAtCopies, pointMissilesAtCopies, pointMonstersAtCopies, type MercSkillCopy } from '@/lib/randomizer/merc-skill-copies';
import type { ClassCode, SkillPlacement } from '@/lib/randomizer/types';
import { applySuperuniqueAuras, auraMonsterId } from '@/lib/randomizer/monster-auras';
import { applyTeleportStaffUnique, applyBloodRavenQuestDrop, applyHoradricCube } from '@/lib/randomizer/starting-items';
import { writeHirelingRows } from '@/lib/randomizer/hireling-writer';
import { remapClassItemSkills, remapCubeSkills, remapUniqueItemSkills, remapSetAndRunewordSkills } from '@/lib/randomizer/item-skills-writer';
import {
  applyClassSkills, matchesItemStrength, randomizeItemProperties, type ItemRandoLevel, type ItemRandoReport,
  SETITEM_PROP_NAMES, SETITEM_APROP_NAMES, SET_PARTIAL_NAMES, SET_FULL_NAMES, RUNEWORD_PROP_NAMES,
} from '@/lib/randomizer/item-randomizer';
import { activeClassDefs } from '@/lib/randomizer/config';
import { baseGameModName, baseGameSavepath, BASE_GAME_README } from '@/lib/base-game';
import { applySkillPoints } from '@/lib/skill-points';
import { DEFAULT_QOL, applyStatPoints, applyTownSkills, type QolOptions } from '@/lib/qol';
import { newRules } from '@/lib/playtest';
import { DEFAULT_EXPLORATION, explorationActive, type ExplorationOptions } from '@/lib/exploration';
import { shuffleShareOf } from '@/lib/shuffle-amount';
import { DEFAULT_MOD_EXTRAS, openClassItems, type ModExtras } from '@/lib/mod-extras';
import { scaleExperienceRows } from '@/lib/randomizer/experience-scaler';
import { applyMutations, preApplyMagicAffixMutationsFor, getMutationExcludedSkillsFor, hasMutation } from '@/lib/randomizer/mutations';
import { KRAMPUS_NAME_KEY, KRAMPUS_HELPER_KEY, KRAMPUS_SPAWNS, presentSaveItem } from '@/lib/randomizer/mutations/krampus';
import { krampusAssetFiles, useKrampusUnit, monsterStringsWithKrampus, presentAssetFiles, itemNamesWithPresent, uniqueGraphicsWithPresent } from '@/lib/krampus-assets';
import { RING_SKILL, RING_SKILL_SOURCE, controllerSettingsWithRingSkill } from '@/lib/randomizer/mutations/lovestruck';
import { LOVESTRUCK_STRINGS, HEARTBREAKER_STRINGS, itemNamesWith, ringSkillIcons, uniqueGraphicsWithRing, itemGraphicsWithBox, boxAssetFiles } from '@/lib/love-hurts-assets';
import { MUTATIONS } from '@/lib/mutations/registry';
import { mutationSavepathSuffix } from '@/lib/mutations/custom';
import { buildGambleTable } from '@/lib/randomizer/mutations/house-always-wins';
import { appendShapeshiftMarker, localesOf, skillTreeLabel } from '@/lib/randomizer/skill-strings';
import { MYSTERY_ICON, applyMysteryStrings, hideSkillDetailLines } from '@/lib/randomizer/mutations/mystery-box';
import chatPanelRaw from '@/lib/randomizer/ui/chatpanel.json';
import chatPanelHdRaw from '@/lib/randomizer/ui/chatpanelhd.json';
import { applyForgottenArts, configureForgottenArtsShop, addSpellSynergyTooltips, AKARA_SHOP_WEIGHTS, SPELL_SHOP_ACTS, buildForgottenArtsItemGraphics, BOOK_SPELLS, FORGOTTEN_ARTS_PROGRESSION, FORGOTTEN_ARTS_EQUIPMENT, SPELL_EXPLORATION_REWARDS, EARLY_BOOK_SPELLS } from '@/lib/randomizer/mutations/forgotten-arts';
import { buildGlobalSkillIcons } from '@/lib/sprites/global-skill-icons';
import { buildForgottenArtsItemAssets } from '@/lib/sprites/forgotten-arts-items';
import { seasonDateFor, seasonFilesForNow } from '@/lib/seasons/overlay';
import { openActsSavepath, type OpenActsSettings } from '@/lib/randomizer/open-acts/options';
import { buildOpenActsFiles, runOpenActsShuffle, shuffleOptions, type StarterItem } from '@/lib/randomizer/open-acts/generate';
import type { OpenActsShuffle } from '@/lib/randomizer/open-acts/fill';
import { moveBook, type BookSpot } from '@/lib/randomizer/open-acts/book';
import { ApModeOptions, ApManifest, ApTables, applyApCharstats, applyApTables, buildApLayoutFiles, buildApManifest } from '@/lib/randomizer/ap-mode';

const DATA_DIR = path.join(process.cwd(), 'data');

/**
 * Options are the values the route resolved from the request, already validated and
 * clamped. `weekNumber` and `forgottenArts` are resolved by the caller, once, before
 * caching or queueing, so a challenge rollover mid-request cannot mix two weeks' rules.
 */
export interface GenerateModOptions {
  /** A hand-built class from the Class Builder; its seed randomizes the other seven. */
  classBuild: ResolvedClassBuild | null;
  weeklyEnabled: boolean;
  /** The challenge number when weeklyEnabled, otherwise 0. */
  weekNumber: number;
  forgottenArts: boolean;
  enablePrereqs: boolean;
  playersEnabled: boolean;
  playersCount: number;
  playersActs: number[];
  startingTeleportStaff: boolean;
  teleportStaffLevel: number;
  teleportStaffDropSource: string;
  teleportStaffSpeed: boolean;
  hirelingAura: boolean;
  disableChat: boolean;
  startingHoradricCube: boolean;
  xpMultiplier: number;
  xpActs: number[];
  xpDifficulties: number[];
  /** Skill points per level (1–3); absent is vanilla 1. Challenges and AP never set it. */
  skillPoints?: number;
  /** Shuffle amount 100/50/25 (src/lib/shuffle-amount.ts); absent is a full shuffle. Never with a build. */
  shuffleAmount?: number;
  /** Own-class skills 0–30 (src/lib/skill-mix.ts); absent or 0 is a normal shuffle. Never with a build or partial shuffle. */
  ownClassCount?: number;
  /** Left-out classes (src/lib/skill-mix.ts); absent or empty is none. Never with a build. */
  leftOutClasses?: readonly ClassCode[];
  /** Seasonal decorations and open class items (src/lib/mod-extras.ts); absent is the default. */
  extras?: ModExtras;
  /** Stat points, town skills, left click (src/lib/qol.ts); absent is vanilla. Challenges and AP never set it. */
  qol?: QolOptions;
  raceMode: boolean;
  enemyShuffle: boolean;
  /** Named monster and entrance shuffles, Cain's clues and the goal (src/lib/exploration.ts); absent is off. Challenges and AP never set it. */
  exploration?: ExplorationOptions;
  /**
   * A mod for players without Reign of the Warlock (src/lib/base-game.ts): built from the
   * base-game tables (data/txt/base/), written to data/global/excel/base/, with the Warlock
   * left out. Absent or false is the normal Reign of the Warlock mod, byte for byte.
   */
  baseGame?: boolean;
  /**
   * Reroll unique, set and runeword properties (src/lib/randomizer/item-randomizer.ts).
   * Absent or 0 is vanilla items, byte for byte. A challenge plays its own setting
   * (challengeItemRando); Forgotten Arts never sets it.
   */
  itemRando?: ItemRandoLevel;
  /** Open Acts settings; DEFAULT_OPEN_ACTS when off. */
  openActs: OpenActsSettings;
  /** Wrapped Presents per new character under Krampus Is Coming (src/lib/challenge/early-presents.ts); absent is 1. */
  startingPresents?: number;
  /** Every mutation applied: the challenge's set, or the player's picks. */
  mutationIds: readonly number[];
  /** The player's picks only (empty for a challenge): the savepath suffix and mutations.json. */
  customMutations: readonly number[];
  /**
   * Presence switches on Archipelago mode. Every AP effect is gated on this being set,
   * so every other mod is byte-for-byte unaffected.
   */
  ap?: ApModeOptions;
}

export interface GenerateModResult {
  zip: Buffer;
  modName: string;
  savepath: string;
  /** Present only in Archipelago mode: what the companion client needs to know about this mod. */
  manifest?: ApManifest;
  /** Present only when items were rerolled: how many items and lines changed. */
  itemRandoReport?: ItemRandoReport;
}

/** The game's monster id → HD token map (data/hd/character/monsters.json). */
function readMonsterGraphics(): Record<string, string> {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'hd', 'character', 'monsters.json'), 'utf8')
    .replace(/^﻿/, '')) as Record<string, string>;
}

/** The monster string table (or `existing`) with the text of a hidden dungeon door added. */
function withUnknownDungeon(existing?: string): string {
  const entries = JSON.parse((existing ?? fs.readFileSync(path.join(DATA_DIR, 'local', 'strings', 'monsters.json'), 'utf8'))
    .replace(/^\uFEFF/, '')) as Record<string, unknown>[];
  const locales = Object.keys(entries[0]).filter(k => k !== 'id' && k !== 'Key');
  entries.push({ id: UNKNOWN_DUNGEON.id, Key: UNKNOWN_DUNGEON.key, ...Object.fromEntries(locales.map(l => [l, UNKNOWN_DUNGEON.text])) });
  return '\uFEFF' + JSON.stringify(entries, null, 2).replace(/\n/g, '\r\n');
}

/** English names of the game's monster string keys (Boneash → Bone Ash). */
function readMonsterNames(): Map<string, string> {
  const entries = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'local', 'strings', 'monsters.json'), 'utf8')
    .replace(/^\uFEFF/, '')) as { Key: string; enUS: string }[];
  return new Map(entries.map(e => [e.Key, e.enUS]));
}

export async function generateMod(seed: number, opts: GenerateModOptions): Promise<GenerateModResult> {
  const {
    classBuild,
    weeklyEnabled,
    weekNumber,
    forgottenArts,
    enablePrereqs,
    playersEnabled,
    playersCount,
    playersActs,
    startingTeleportStaff,
    teleportStaffLevel,
    teleportStaffDropSource,
    teleportStaffSpeed,
    hirelingAura,
    disableChat,
    startingHoradricCube,
    xpMultiplier,
    xpActs,
    xpDifficulties,
    skillPoints = 1,
    shuffleAmount = 100,
    ownClassCount = 0,
    leftOutClasses = [],
    extras = DEFAULT_MOD_EXTRAS,
    qol: qolOpt = DEFAULT_QOL,
    raceMode,
    enemyShuffle,
    exploration = DEFAULT_EXPLORATION,
    baseGame = false,
    itemRando = 0,
    openActs,
    mutationIds,
    customMutations,
    ap,
  } = opts;

  // Forgotten Arts rewrites uniqueitems.txt around its spell items, and a challenge has
  // fixed rules. The routes never ask for these.
  if (itemRando && (forgottenArts || (weeklyEnabled && itemRando !== challengeItemRando(weekNumber)))) {
    throw new Error('Item randomization cannot be combined with Forgotten Arts or a challenge that does not use it');
  }

  // Base-game mods are the plain randomizer: challenges, mutations, Open Acts and
  // Archipelago were all built on the Reign of the Warlock tables (Open Acts starter
  // characters were made in a Reign of the Warlock game, Forgotten Arts uses Warlock
  // summons). The routes refuse these combinations before they get here.
  if (baseGame && (ap || weeklyEnabled || forgottenArts || mutationIds.length
    || openActs.acts.length || openActs.shuffle)) {
    throw new Error('A base-game mod cannot be combined with challenges, mutations, Open Acts or Archipelago');
  }
  if (explorationActive(exploration) && (ap || weeklyEnabled || forgottenArts)) {
    throw new Error('The exploration options cannot be combined with challenges or Archipelago');
  }
  // What only playtesters and challenges from 20 on get for now.
  const rules = newRules(weekNumber, ap !== undefined, exploration.playtest);
  const gameData: GameData = baseGame ? 'base' : 'rotw';
  const txt = (filename: string) => loadTxtFile(filename, gameData);
  const classDefs = activeClassDefs(baseGame);

  // AP mode rebuilds itemstatcost and cubemain from the vanilla files, which would
  // silently undo any feature that also edits them. The AP route never asks for these.
  // Open Acts' quest shuffle edits objects and treasure classes only (never itemstatcost
  // or cubemain), so AP mode takes it, but only as the world's own placement
  // (ApModeOptions.questShuffle): the room's logic must know where the items are.
  if (ap && (weeklyEnabled || forgottenArts || classBuild || raceMode || mutationIds.length
    || (openActs.shuffle && !ap.questShuffle))) {
    throw new Error('Archipelago mode cannot be combined with challenges, mutations, a quest shuffle of its own, Race Mode or a Class Builder build');
  }
  if (ap?.questShuffle && !openActs.shuffle) {
    throw new Error('apMode: a quest placement needs GenerateModOptions.openActs.shuffle');
  }
  if (ap && openActs.acts.length && !ap.openActs) {
    throw new Error('Archipelago mode opens acts only through ApModeOptions.openActs');
  }

  const rng = createRNG(seed);

  const mysteryActive = hasMutation(mutationIds, 'mystery-box');

  // Load all data
  const treePages = loadTreeGrid();
  const skills = loadSkills();
  const skillDescs = loadSkillDescs();
  const skillsTxt = txt('skills.txt');
  const skillDescTxt = txt('skilldesc.txt');

  // Step 5-6: Randomize trees and place skills
  // Mutation pre-hook: No Guard pulls every defense-granting skill, and Glass Cannon
  // Thorns, out of the shuffle pool before placement, so their tree slots get
  // substitutes instead.
  const placed = runPlacement(rng, {
    treePages,
    skills,
    excludeSkills: getMutationExcludedSkillsFor(mutationIds, weekNumber),
    build: classBuild ?? undefined,
    shuffleShare: shuffleShareOf(shuffleAmount),
    ...(baseGame ? { classes: classDefs } : {}),
    levelBalance: levelBalancedPlacement(weekNumber, ap !== undefined),
    ownClassCount,
    leftOutClasses,
    unlockClassSkills: engineRefFixes(weekNumber, ap !== undefined),
    noDoubles: rules,
    usableOnly: rules,
  });
  const treeAssignments = placed.treeAssignments;
  const droppedSkillNames = placed.droppedSkillNames;
  let placements = placed.placements;
  let substitutes = placed.substitutes;

  // Race Mode: keep one seed-chosen class as the real randomized tree; replace every
  // other class's 30 slots with Prayer filler. Runs after placeSkills (does not consume
  // the main RNG) so the race class's shuffle stays reproducible. Mercenary skills keep
  // their rows (hireling.txt names them) and are locked on filler classes below.
  let raceFillerSkills = new Set<string>();
  let raceLockedSkills = new Set<string>();
  if (raceMode) {
    const vanillaHireling = txt('hireling.txt');
    const mercSkills = getHirelingSkillNames(vanillaHireling.headers, vanillaHireling.rows);
    ({ placements, substitutes, fillerSkills: raceFillerSkills, lockedSkills: raceLockedSkills } =
      applyRaceMode(seed, placements, substitutes, skills, mercSkills, baseGame));
  }
  const placementsByClass = groupByClass(placements);

  // Substitute in-place row overwrite: for each dropped skill that got a substitute,
  // copy the source skill's row (mechanics, display, etc.) over the dropped skill's
  // row, preserving identity columns (skill name, *Id, skilldesc) so writers still
  // find the row by name. charclass and grid position are (re)set by writers below.
  {
    const skillColIdx = 0; // skill name column always first
    const skillsIdColIdx = skillsTxt.headers.indexOf('*Id');
    const skillsDescColIdx = skillsTxt.headers.indexOf('skilldesc');
    for (const sub of substitutes) {
      const dIdx = skillsTxt.rows.findIndex(r => r[skillColIdx] === sub.droppedSkill.skill);
      const sIdx = skillsTxt.rows.findIndex(r => r[skillColIdx] === sub.sourceSkill.skill);
      if (dIdx >= 0 && sIdx >= 0) {
        const d = skillsTxt.rows[dIdx];
        const s = skillsTxt.rows[sIdx];
        const keepSkill = d[skillColIdx];
        const keepId = skillsIdColIdx !== -1 ? d[skillsIdColIdx] : undefined;
        const keepDesc = skillsDescColIdx !== -1 ? d[skillsDescColIdx] : undefined;
        for (let i = 0; i < s.length; i++) d[i] = s[i];
        d[skillColIdx] = keepSkill;
        if (skillsIdColIdx !== -1 && keepId !== undefined) d[skillsIdColIdx] = keepId;
        if (skillsDescColIdx !== -1 && keepDesc !== undefined) d[skillsDescColIdx] = keepDesc;
      }

      // skilldesc.txt overwrite — col 0 is skilldesc name (identity), copy the rest
      const dDescIdx = skillDescTxt.rows.findIndex(r => r[0] === sub.droppedSkill.skilldesc);
      const sDescIdx = skillDescTxt.rows.findIndex(r => r[0] === sub.sourceSkill.skilldesc);
      if (dDescIdx >= 0 && sDescIdx >= 0) {
        const d = skillDescTxt.rows[dDescIdx];
        const s = skillDescTxt.rows[sDescIdx];
        for (let i = 1; i < s.length; i++) d[i] = s[i];
      }
    }
  }

  // Derived skilldesc map: for substitute placements, look up display/icon
  // data under the source's skilldesc rather than the dropped skill's original
  // entry. Prevents the icon-assembler from reading stale Zeal data when the
  // row has been repurposed for Charged Bolt.
  //
  // Substitution can CHAIN: sources are drawn from `placements`, which already
  // contains earlier substitutes, so sub.sourceSkill can itself be a synthetic
  // substitute whose skilldesc names an earlier DROPPED skill. The txt-row
  // overwrite above resolves chains implicitly (each copy reads a row earlier
  // subs already overwrote, in creation order), but this parsed-model map must
  // follow the chain explicitly — otherwise a chained substitute inherits the
  // INTERMEDIATE skill's vanilla entry, and the icon path slices the final
  // source's class sheet (placement.skill.charclass, which the SkillEntry
  // spread resolves transitively) at the intermediate skill's IconCel,
  // rendering unrelated art. Chains are acyclic by construction (a sub's
  // source predates it), the seen-guard is just insurance.
  const subSourceDesc = new Map<string, string>();
  for (const sub of substitutes) {
    subSourceDesc.set(sub.droppedSkill.skilldesc, sub.sourceSkill.skilldesc);
  }
  const resolveSourceDesc = (desc: string): string => {
    const seen = new Set<string>();
    while (subSourceDesc.has(desc) && !seen.has(desc)) {
      seen.add(desc);
      desc = subSourceDesc.get(desc)!;
    }
    return desc;
  };
  const effectiveSkillDescs = new Map(skillDescs);
  for (const sub of substitutes) {
    const source = skillDescs.get(resolveSourceDesc(sub.sourceSkill.skilldesc));
    if (source) {
      effectiveSkillDescs.set(sub.droppedSkill.skilldesc, {
        ...source,
        skilldesc: sub.droppedSkill.skilldesc,
        lineNumber: (skillDescs.get(sub.droppedSkill.skilldesc)?.lineNumber) ?? source.lineNumber,
      });
    }
  }

  // Strip charclass from rows for skills that were dropped WITHOUT a substitute.
  // Dropped skills that got substituted will have their row's charclass reset by
  // writeSkillsRows below (based on placement.targetClass).
  if (droppedSkillNames.size > 0) {
    const substitutedNames = new Set(substitutes.map(s => s.droppedSkill.skill));
    const ccIdx = skillsTxt.headers.indexOf('charclass');
    if (ccIdx !== -1) {
      for (const row of skillsTxt.rows) {
        if (droppedSkillNames.has(row[0]) && !substitutedNames.has(row[0])) {
          row[ccIdx] = '';
        }
      }
    }
  }

  // Step 7: Update synergies. Scans every cell of each placed skill's rows
  // and rewrites `skill('X'.blvl|.lvl)` refs to point at co-located
  // classmates. Covers skillsTxt.rows, the pet rows a summon grants, and the
  // matching skilldesc.txt row — skilldesc carries its own copy of many
  // damage formulas, and leaving those unremapped made tooltips compute off
  // the pre-shuffle synergy skill. All three share one allocation state per
  // skill, so a given ref resolves identically everywhere. Mutates both row
  // sets in place; returns the substitutions chosen so the skilldesc display
  // can be kept consistent with the formula.
  const formulaSubstitutions = updateSkillsSynergies(
    skillsTxt.rows,
    placements,
    placementsByClass,
    rng,
    skillsTxt.headers,
    skillDescTxt.rows,
  );

  // Build str name lookup from the live skilldesc.txt rows. The substitution
  // pass above already overwrote each dropped row's `str name` with its
  // source's, so the row is substitute-aware by construction — and unlike
  // effectiveSkillDescs it stays correct when substitution CHAINS (a source
  // is itself picked from `placements`, which already holds earlier
  // substitutes, so resolving a source through vanilla data can name the
  // wrong skill).
  const descStrNameIdx = skillDescTxt.headers.indexOf('str name');
  const skillDescStrNames = new Map<string, string>();
  if (descStrNameIdx !== -1) {
    for (const row of skillDescTxt.rows) {
      if (row[0] && row[descStrNameIdx]) skillDescStrNames.set(row[0], row[descStrNameIdx]);
    }
  }

  // skill name → skilldesc, needed to translate formula-substituted skill
  // names into the strName entries that populate dsc3textb.
  const skillByName = new Map<string, { skilldesc: string }>();
  for (const p of placements) {
    skillByName.set(p.skill.skill, { skilldesc: p.skill.skilldesc });
  }

  // Reverse lookup for the dsc3textb slots: a slot holds a str name like
  // `skillname96`, and we need the skill it originally named so the slot can
  // be rekeyed to whatever replaced that skill in the formula. Built from
  // VANILLA skilldesc data (not effectiveSkillDescs) — the slot values were
  // copied verbatim from the source row during substitution, so they carry
  // vanilla semantics.
  const strNameToSkillName = new Map<string, string>();
  for (const s of skills) {
    const desc = skillDescs.get(s.skilldesc);
    if (desc?.strName) strNameToSkillName.set(desc.strName, s.skill);
  }

  const displayPicks = new Map<string, Map<string, string>>();
  const descSynergyUpdates = updateSkillDescSynergies(
    placements,
    placementsByClass,
    skillDescStrNames,
    skillDescTxt,
    formulaSubstitutions,
    skillByName,
    strNameToSkillName,
    rng,
    displayPicks,
  );

  // Missile damage follows the same synergies (missile-synergies.ts); missiles.txt itself is
  // remapped where it is loaded, near the end.
  const engineFixes = engineRefFixes(weekNumber, ap !== undefined);
  const mechanicsOf = resolveMechanics(substitutes);
  const missileSynergies: MissileSynergyInput = {
    skills: skillsTxt, placements, mechanicsOf, formula: formulaSubstitutions, displayPicks,
  };
  if (engineFixes) shareSubstituteSynergies(missileSynergies);
  // Item procs of a skill that kept its own row are left alone (item-skills-writer.ts).
  const procSubstitutes = engineFixes && rules ? new Set(substitutes.map(s => s.droppedSkill.skill)) : undefined;

  // Assign prerequisites based on grid position (or empty map if disabled)
  const prereqAssignments = enablePrereqs
    ? assignPrerequisites(placements, placementsByClass)
    : new Map();

  // Step 8: Write modified txt files
  // Archipelago keeps vanilla QoL whatever it is handed.
  const qol = ap ? DEFAULT_QOL : qolOpt;
  writeSkillsRows(skillsTxt.headers, skillsTxt.rows, placements, prereqAssignments,
    { ...(qol.leftClick ? { allLeftClick: true } : {}), ...(engineFixes ? { mechanicsOf } : {}) });
  if (qol.townSkills) applyTownSkills(skillsTxt.headers, skillsTxt.rows);

  // Race Mode: a merc skill left on a filler class keeps its real mechanics, so make it
  // unlearnable there. Mercs ignore reqlevel and still cast it.
  if (raceLockedSkills.size > 0) {
    const reqlevelIdx = skillsTxt.headers.indexOf('reqlevel');
    if (reqlevelIdx !== -1) {
      for (const row of skillsTxt.rows) {
        if (raceLockedSkills.has(row[0])) row[reqlevelIdx] = RACE_LOCKED_REQLEVEL;
      }
    }
  }

  // Reorder skills.txt rows into contiguous class blocks (fixes StaffMod pool lookup).
  // Must run after writeSkillsRows has updated all column values (charclass, reqlevel, etc.).
  const vanillaRowNames = skillsTxt.rows.map(r => r[0]);
  const { reorderedRows, idMapping } = reorderSkillsRows(skillsTxt.rows, placements);
  skillsTxt.rows = reorderedRows;

  // Controller behavior is keyed by skills.txt row — move it with the skills.
  let controllerSkillSettingsJson = buildControllerSkillSettings(vanillaRowNames, idMapping, substitutes);

  writeSkillDescRows(skillDescTxt.headers, skillDescTxt.rows, placements, descSynergyUpdates);

  // Hireling randomization (aura and/or attack skills, per user options)
  let hirelingTxtContent: string | undefined;
  let assignedHirelingSkills = new Set<string>();
  // Held across the weekly-mutation step below: Band of Brothers scales the same
  // rows writeHirelingRows just wrote skill names into, and the file is
  // re-serialized after mutations run.
  let hirelingTxtFile: ReturnType<typeof loadTxtFile> | null = null;
  if (hirelingAura) {
    hirelingTxtFile = txt('hireling.txt');
    // Race Mode filler rows are Prayer clones posing as paladin auras — keep them out
    // of the merc aura pool so mercs roll real auras.
    const hirelingPlacements = raceFillerSkills.size > 0
      ? placements.filter(p => !raceFillerSkills.has(p.skill.skill))
      : placements;
    assignedHirelingSkills = writeHirelingRows(hirelingTxtFile.headers, hirelingTxtFile.rows,
      hirelingPlacements, rng, { aura: hirelingAura, skills: false });

    // Also collect vanilla attack skills (Mode ∈ {4,7,14}) so they get correct
    // HireableIconCel values in the hireable sprite. Without this, all attack
    // skills default to HireableIconCel=0 and show the wrong icon.
    const HIRELING_ATTACK_MODES = new Set(['4', '7', '14']);
    for (let i = 1; i <= 6; i++) {
      const sCol = hirelingTxtFile.headers.indexOf(`Skill${i}`);
      const mCol = hirelingTxtFile.headers.indexOf(`Mode${i}`);
      if (sCol === -1 || mCol === -1) continue;
      for (const row of hirelingTxtFile.rows) {
        if (row[sCol] && HIRELING_ATTACK_MODES.has(row[mCol])) {
          assignedHirelingSkills.add(row[sCol]);
        }
      }
    }
  }

  /** cubemain.txt with its skill refs moved to this seed's rows (every copy that ships). */
  const loadCubemain = () => {
    const cubemain = txt('cubemain.txt');
    if (engineFixes) remapCubeSkills(cubemain, placements, idMapping, createRNG(seed ^ 0x43554245), procSubstitutes); // 'CUBE'
    return cubemain;
  };

  // Remap class-restricted item skill affixes (magicprefix / magicsuffix).
  // Procs (CTC + charged) are randomized from castable pools using a
  // dedicated sub-RNG so we don't disturb the main pipeline's RNG order.
  const magicPrefixTxt = txt('magicprefix.txt');
  const magicSuffixTxt = txt('magicsuffix.txt');
  preApplyMagicAffixMutationsFor(mutationIds, magicPrefixTxt, magicSuffixTxt);
  // Dedicated sub-RNG (derived from, but independent of, the main seed) so
  // injected-proc skill selection doesn't disturb the main pipeline's RNG order.
  const procRng = createRNG(seed ^ 0x50524f43); // 'PROC'
  // Separate stream for re-rolling vanilla procs whose row became an aura/passive,
  // so those re-rolls never shift the injected-proc picks above.
  const procRerollRng = createRNG(seed ^ 0x5245524f); // 'RERO'
  magicPrefixTxt.rows = remapClassItemSkills(magicPrefixTxt.headers, magicPrefixTxt.rows, placements, idMapping, procRng, procRerollRng, procSubstitutes);
  magicSuffixTxt.rows = remapClassItemSkills(magicSuffixTxt.headers, magicSuffixTxt.rows, placements, idMapping, procRng, procRerollRng, procSubstitutes);
  let magicPrefixContent = serializeTxtFile(magicPrefixTxt.headers, magicPrefixTxt.rows);
  let magicSuffixContent = serializeTxtFile(magicSuffixTxt.headers, magicSuffixTxt.rows);

  // itemtypes.txt — include as-is to ensure StaffMods is correct for all class item types
  // (e.g. grim=war so white warlock grimoires get warlock staff mods, not Sorceress mods)
  let itemtypesTxt: string | undefined;
  const itemtypesPath = path.join(txtDir(gameData), 'itemtypes.txt');
  if (fs.existsSync(itemtypesPath)) {
    itemtypesTxt = fs.readFileSync(itemtypesPath, 'utf-8');
  }

  // Build StartSkill candidates from the verified, already-updated skillsTxt rows.
  // Reading directly from the txt we just wrote guarantees the skill name matches
  // exactly what D2R will read, and that charclass was successfully updated.
  const charclassColIdx = skillsTxt.headers.indexOf('charclass') !== -1
    ? skillsTxt.headers.indexOf('charclass') : 2;

  const reqlevelColIdx = skillsTxt.headers.indexOf('reqlevel') !== -1
    ? skillsTxt.headers.indexOf('reqlevel') : 174;
  const row1SkillsByClass = new Map<string, string[]>();
  for (const row of skillsTxt.rows) {
    const cc = row[charclassColIdx];
    const rl = row[reqlevelColIdx];
    if (cc && rl === '1') {
      if (!row1SkillsByClass.has(cc)) row1SkillsByClass.set(cc, []);
      row1SkillsByClass.get(cc)!.push(row[0]);
    }
  }

  let skillsTxtContent = serializeTxtFile(skillsTxt.headers, skillsTxt.rows);

  // Tab-label overrides for all 7 class skill trees (3 tabs each) + Warcraft.
  // Applied on top of the official skills.json so all skill name keys remain intact.
  //
  // SkillCategoryXxN is the Nth tab left-to-right, and the engine sits it over
  // SkillPage 4-N (vanilla proof: SkillCategoryAm1 = "Javelin and Spear" while
  // `jab` is SkillPage 3; SkillCategorySo3 = "Fire Spells" while `fire bolt` is
  // SkillPage 1). So the tab strip reads Skill Tree 1/2/3 left-to-right, and the
  // matching item strings (StrSklTabItem*, keyed by SkillPage via charstats.txt
  // StrSkillTab1/2/3) must read "Skill Tree 4-P" for SkillPage P. Keep the two in
  // sync or items name the wrong tree. Other languages get skillTreeLabel(locale, N).
  const SKILL_CATEGORY_OVERRIDES: { id: number; Key: string; enUS: string }[] = [
    { id: 11193, Key: 'SkillCategoryAm1', enUS: 'Skill Tree 1' },
    { id: 11194, Key: 'SkillCategoryAm2', enUS: 'Skill Tree 2' },
    { id: 11195, Key: 'SkillCategoryAm3', enUS: 'Skill Tree 3' },
    { id: 11196, Key: 'SkillCategorySo1', enUS: 'Skill Tree 1' },
    { id: 11197, Key: 'SkillCategorySo2', enUS: 'Skill Tree 2' },
    { id: 11198, Key: 'SkillCategorySo3', enUS: 'Skill Tree 3' },
    { id: 11199, Key: 'SkillCategoryNe1', enUS: 'Skill Tree 1' },
    { id: 11200, Key: 'SkillCategoryNe2', enUS: 'Skill Tree 2' },
    { id: 11201, Key: 'SkillCategoryNe3', enUS: 'Skill Tree 3' },
    { id: 11202, Key: 'SkillCategoryPa1', enUS: 'Skill Tree 1' },
    { id: 11203, Key: 'SkillCategoryPa2', enUS: 'Skill Tree 2' },
    { id: 11204, Key: 'SkillCategoryPa3', enUS: 'Skill Tree 3' },
    { id: 11205, Key: 'SkillCategoryBa1', enUS: 'Skill Tree 1' },
    { id: 11206, Key: 'SkillCategoryBa2', enUS: 'Skill Tree 2' },
    { id: 11207, Key: 'SkillCategoryBa3', enUS: 'Skill Tree 3' },
    { id: 11208, Key: 'SkillCategoryDr1', enUS: 'Skill Tree 1' },
    { id: 11209, Key: 'SkillCategoryDr2', enUS: 'Skill Tree 2' },
    { id: 11210, Key: 'SkillCategoryDr3', enUS: 'Skill Tree 3' },
    { id: 11211, Key: 'SkillCategoryAs1', enUS: 'Skill Tree 1' },
    { id: 11212, Key: 'SkillCategoryAs2', enUS: 'Skill Tree 2' },
    { id: 11213, Key: 'SkillCategoryAs3', enUS: 'Skill Tree 3' },
    { id: 27563, Key: 'SkillCategoryWa1', enUS: 'Skill Tree 1' },
    { id: 27564, Key: 'SkillCategoryWa2', enUS: 'Skill Tree 2' },
    { id: 27565, Key: 'SkillCategoryWa3', enUS: 'Skill Tree 3' },
  ];

  // Load the full official skills.json, patch the 24 tab-label overrides, and re-serialize.
  // Using the complete file ensures proc item skill names (and all other keys) resolve
  // correctly — D2R already ships this exact file so it will not reject it.
  // Use the module-level cache (loadSkillStrings) and clone so mutations don't corrupt it.
  const skillStringsEntries = loadSkillStrings().map(e => ({ ...e }));
  for (const override of SKILL_CATEGORY_OVERRIDES) {
    const entry = skillStringsEntries.find(e => e.Key === override.Key);
    if (!entry) continue;
    const tab = Number(override.Key.slice(-1));
    for (const locale of localesOf(entry)) entry[locale] = skillTreeLabel(locale, tab);
    entry.enUS = override.enUS;
  }

  // Append a "Usable while Shapeshifted" marker to the long-description string of every
  // skill whose final restrict is 1 (usable in any form) or 2 (shapeshift-form only).
  // Source of truth is the final skillsTxt rows after writeSkillsRows + substitution.
  {
    const restrictIdx = skillsTxt.headers.indexOf('restrict');
    const skilldescIdx = skillsTxt.headers.indexOf('skilldesc');
    const strLongIdx = skillDescTxt.headers.indexOf('str long');
    if (restrictIdx !== -1 && skilldescIdx !== -1 && strLongIdx !== -1) {
      const skilldescToStrLong = new Map<string, string>();
      for (const row of skillDescTxt.rows) {
        skilldescToStrLong.set(row[0], row[strLongIdx]);
      }
      const flaggedKeys = new Set<string>();
      for (const row of skillsTxt.rows) {
        const r = row[restrictIdx];
        if (r !== '1' && r !== '2') continue;
        const strLong = skilldescToStrLong.get(row[skilldescIdx]);
        if (strLong) flaggedKeys.add(strLong);
      }
      for (const entry of skillStringsEntries) {
        if (flaggedKeys.has(entry.Key)) appendShapeshiftMarker(entry);
      }
    }
  }

  // Mystery Box: blank every placed skill's name/description/synergy strings to "???".
  // Runs last so it overrides the shapeshift marker and any other string edits.
  if (mysteryActive) {
    const placedSkilldescs = new Set(placements.map(p => p.skill.skilldesc));
    applyMysteryStrings(skillDescTxt.headers, skillDescTxt.rows, skillStringsEntries, placedSkilldescs);
    // Hide all tooltip detail lines (stat block + synergies) so only "???" shows.
    hideSkillDetailLines(skillDescTxt.headers, skillDescTxt.rows, placedSkilldescs);
  }

  const skillStringsJson = '\uFEFF' + JSON.stringify(skillStringsEntries, null, 2).replace(/\n/g, '\r\n');

  // Load item-modifiers.json; normalize BOM + CRLF like other D2R string files.
  // If the source file has LF-only endings, D2R may fail to parse it and silently
  // fall back to base-game strings (producing e.g. the tristram dialogue on item modifiers).
  let itemModifiersJson: string | undefined;
  const itemModifiersPath = path.join(DATA_DIR, 'local', 'strings', 'item-modifiers.json');
  if (fs.existsSync(itemModifiersPath)) {
    const raw = fs.readFileSync(itemModifiersPath, 'utf-8').replace(/^\uFEFF/, '');
    itemModifiersJson = '\uFEFF' + raw.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n');
  }

  // Item name string entry for the unique staff (D2R looks up index value as a string key).
  // Load the full official item-names.json first so all other item names remain intact,
  // then append the Astral Wayfarer entry. Without the full file, D2R replaces its base
  // item-names.json with the mod version and all other item names break.
  let itemNamesJson: string | undefined;
  if (startingTeleportStaff) {
    const itemNamesPath = path.join(DATA_DIR, 'local', 'strings', 'item-names.json');
    let nameEntries: object[] = [];
    if (fs.existsSync(itemNamesPath)) {
      const raw = fs.readFileSync(itemNamesPath, 'utf-8').replace(/^\uFEFF/, '');
      nameEntries = JSON.parse(raw);
    }
    nameEntries.push({ id: 99999, Key: 'Astral Wayfarer', enUS: 'Astral Wayfarer', zhTW: 'Astral Wayfarer', deDE: 'Astral Wayfarer', esES: 'Astral Wayfarer', frFR: 'Astral Wayfarer', itIT: 'Astral Wayfarer', koKR: 'Astral Wayfarer', plPL: 'Astral Wayfarer', esMX: 'Astral Wayfarer', jaJP: 'Astral Wayfarer', ptBR: 'Astral Wayfarer', ruRU: 'Astral Wayfarer', zhCN: 'Astral Wayfarer' });
    itemNamesJson = '\uFEFF' + JSON.stringify(nameEntries, null, 2).replace(/\n/g, '\r\n');
  }

  // Update charstats.txt: set StartSkill and starting items for each class
  let charstatsTxt: string | undefined;
  let uniqueitemsTxt: string | undefined;
  let tcTxt: string | undefined;
  let superuniquesTxt: string | undefined;
  // Hoist charstats and ui so the weekly mutations block can reference them
  const charstats = txt('charstats.txt');
  const charstatsPath = path.join(txtDir(gameData), 'charstats.txt');
  let ui: ReturnType<typeof loadTxtFile> | null = null;
  // Set item, set and runeword tables: always shipped, skill-remapped (and rerolled when
  // items are randomized). Vanilla's copies name some skills by row index (Leaf's +3 Fire
  // Bolt is `skill 36`), which reorderSkillsRows moves, so the game's own copies would
  // grant whatever skill landed in that row.
  let setTables: { setitems: ReturnType<typeof loadTxtFile>; sets: ReturnType<typeof loadTxtFile>; runes: ReturnType<typeof loadTxtFile> } | null = null;
  let itemRandoReport: ItemRandoReport | undefined;
  if (fs.existsSync(charstatsPath)) {
    const classCol = charstats.headers.indexOf('class');
    const startSkillCol = charstats.headers.indexOf('StartSkill');
    if (classCol !== -1 && startSkillCol !== -1) {
      for (const row of charstats.rows) {
        // A base-game mod leaves the Warlock row (and its vanilla StartSkill) alone.
        const classDef = classDefs.find(d => d.name === row[classCol]);
        if (classDef) {
          const candidates = row1SkillsByClass.get(classDef.code) ?? [];
          const startSkill = candidates.length > 0
            ? candidates[rng.randInt(0, candidates.length - 1)]
            : undefined;
          row[startSkillCol] = startSkill ?? '';
        }
      }
    }

    const uiPath = path.join(txtDir(gameData), 'uniqueitems.txt');
    ui = fs.existsSync(uiPath) ? txt('uniqueitems.txt') : null;
    setTables = { setitems: txt('setitems.txt'), sets: txt('sets.txt'), runes: txt('runes.txt') };
    if (ui) {
      // Item randomization: reroll with vanilla skill references, before the remap below
      // translates them into this seed's rows. Its own RNG stream, so nothing else moves.
      if (itemRando) {
        itemRandoReport = randomizeItemProperties({
          uniqueitems: ui, ...setTables,
          armor: txt('armor.txt'), weapons: txt('weapons.txt'), misc: txt('misc.txt'), itemtypes: txt('itemtypes.txt'),
        }, itemRando, createRNG(seed ^ 0x4954454d), { vanilla: skills, placements }, // 'ITEM'
          matchesItemStrength(weekNumber, ap !== undefined));
      }
      ui.rows = remapUniqueItemSkills(ui.headers, ui.rows, placements, idMapping, procRerollRng, procSubstitutes);
      if (startingTeleportStaff) {
        ui.rows = applyTeleportStaffUnique(ui.headers, ui.rows, teleportStaffLevel, idMapping, teleportStaffSpeed);
      }
      uniqueitemsTxt = serializeTxtFile(ui.headers, ui.rows);
    }

    if (setTables) {
      const pairs = (names: [string, string, string, string][]) => names.map(([code, par]) => [code, par] as [string, string]);
      remapSetAndRunewordSkills(setTables, {
        setitems: pairs([...SETITEM_PROP_NAMES, ...SETITEM_APROP_NAMES]),
        sets: pairs([...SET_PARTIAL_NAMES, ...SET_FULL_NAMES]),
        runes: pairs(RUNEWORD_PROP_NAMES),
      }, placements, idMapping, createRNG(seed ^ 0x53455452), procSubstitutes); // 'SETR'
    }

    // Class items' skills were picked from this seed's trees, so the remaps above must not
    // move them (Astral Wayfarer is appended at the end, so the row numbers still hold).
    if (itemRandoReport && ui && setTables) {
      applyClassSkills({ uniqueitems: ui, ...setTables }, itemRandoReport.classSkills);
      uniqueitemsTxt = serializeTxtFile(ui.headers, ui.rows);
    }

    if (startingHoradricCube) {
      applyHoradricCube(charstats.headers, charstats.rows);
    }

    // Consumes no RNG, so a seed keeps its trees whatever the setting. Before the mutations,
    // so one that rewrites SkillsPerLevel (Forgotten Arts) still has the last word.
    if (!ap) applySkillPoints(charstats.headers, charstats.rows, skillPoints);
    applyStatPoints(charstats.headers, charstats.rows, qol.statPoints);

    // Archipelago: after the StartSkill pick above, which would hand out a free skill.
    if (ap) applyApCharstats(charstats.headers, charstats.rows, ap);

    charstatsTxt = serializeTxtFile(charstats.headers, charstats.rows);
  }

  // Step 10: Build tree sprites
  // (Source .sprite buffers are kept in a process-global cache — they're
  // static D2R assets, so re-reading them on every generation was wasted I/O.)
  const treeSprites = buildAllTreeSprites(treeAssignments, 'mkb');
  const controllerTreeSprites = buildAllTreeSprites(treeAssignments, 'controller');

  // Step 11: Build icon sprites
  // Build original IconCel lookup from substitute-aware skilldesc data so clones
  // pull their icon from the source skill's IconCel (and source's class folder
  // via placement.skill.charclass, which the substitute SkillEntry inherits).
  const skillDescIconCels = new Map<string, number>();
  for (const [name, desc] of effectiveSkillDescs.entries()) {
    skillDescIconCels.set(name, desc.IconCel);
  }

  const iconSprites = await buildAllIconSprites(
    placementsByClass,
    skillDescIconCels,
    mysteryActive ? MYSTERY_ICON : undefined,
  );

  // Build skill-name → placement lookup for hireable sprite
  const skillToPlacement = new Map(placements.map(p => [p.skill.skill, p]));

  // A mercenary skill whose row was substituted this seed would perform the substitute's
  // mechanics and freeze the mercenary: point it at a vanilla copy appended to skills.txt
  // instead (merc-skill-copies.ts). An aura slot (Mode 1) the aura randomizer filled keeps
  // a substituted row that now holds a Paladin aura (the aura pool draws from placements,
  // substitutes included): the mercenary runs it like any aura. A skill a challenge rule
  // bans (No Guard's Iron Skin) is taken out instead, which hireling.txt only survives
  // packed forward: the game stops reading a mercenary's skills at the first empty slot.
  // The same goes for a skill whose own row was changed for its new class (the three-swing Jab).
  const changedRows = new Set(skillsTxt.rows
    .filter(r => r[0] === 'Jab' && isSwingJab(skillsTxt.headers, r, mechanicsOf.get(r[0]) ?? r[0])).map(r => r[0]));
  let mercCopies: MercSkillCopy[] = [];
  let mercHireling: { headers: string[]; rows: string[][] } | null = null;
  {
    const substituted = new Set([...substitutes.map(s => s.droppedSkill.skill), ...changedRows]);
    const auraStateCol = skillsTxt.headers.indexOf('aurastate');
    const isAuraRow = (name: string) =>
      auraStateCol !== -1 && !!skillsTxt.rows.find(r => r[0] === name)?.[auraStateCol]?.trim();
    const keep = (name: string, mode: string) => hirelingAura && mode === '1' && isAuraRow(name);
    const file = mercHireling = hirelingTxtFile ?? txt('hireling.txt');
    const copies = mercCopies = addMercenarySkillCopies({
      hireling: file, skills: skillsTxt, skilldesc: skillDescTxt,
      vanillaSkills: txt('skills.txt'), vanillaSkilldesc: txt('skilldesc.txt'),
      substituted, exclude: getMutationExcludedSkillsFor(mutationIds, weekNumber), keep,
    });
    const removed = stripSubstitutedHirelingSkills(file.headers, file.rows, substituted, keep);
    if (copies.length > 0 || removed > 0) hirelingTxtFile = file;
    if (copies.length > 0) skillsTxtContent = serializeTxtFile(skillsTxt.headers, skillsTxt.rows);
    for (const c of copies) {
      // The rebuilt hireable sprite draws the copy with the vanilla skill's icon.
      skillDescIconCels.set(c.copyDesc, skillDescs.get(c.skilldesc)?.IconCel ?? 0);
      skillToPlacement.set(c.copy, { skill: { charclass: c.charclass, skilldesc: c.copyDesc } } as SkillPlacement);
      if (assignedHirelingSkills.size > 0) assignedHirelingSkills.add(c.copy);
    }
  }

  // Build hireable sprite and collect HireableIconCel values
  let hireableSprite: Buffer | undefined;
  let hireableIconCelMap = new Map<string, number>();
  if (assignedHirelingSkills.size > 0) {
    const result = await buildHireableSprite(assignedHirelingSkills, skillToPlacement, skillDescIconCels);
    hireableSprite = result.sprite;
    hireableIconCelMap = result.hireableIconCels;
  }

  // Add HireableIconCel column to skilldesc.txt and write values
  const hirIconCelCol = (() => {
    let idx = skillDescTxt.headers.indexOf('HireableIconCel');
    if (idx === -1) {
      idx = skillDescTxt.headers.length;
      skillDescTxt.headers.push('HireableIconCel');
      for (const row of skillDescTxt.rows) row.push('0');
    }
    return idx;
  })();

  for (const [skillName, cel] of hireableIconCelMap) {
    const placement = skillToPlacement.get(skillName);
    if (!placement?.skill.skilldesc) continue;
    const row = skillDescTxt.rows.find(r => r[0] === placement.skill.skilldesc);
    if (row) row[hirIconCelCol] = String(cel);
  }

  let skillDescTxtContent = serializeTxtFile(skillDescTxt.headers, skillDescTxt.rows);

  // Step 11b: monstats — always included to remap skill IDs after row reordering,
  // plus optional players scaling and/or xp boost.
  let monstatsTxt: string | undefined;
  const monstatsSrc = txt('monstats.txt');
  const summonIds = new Set(skills.flatMap(s => s.summon ? [s.summon] : []));
  // One shared levels table, so density mutations compose with spawn rewrites and doors.
  const levelsSrc = enemyShuffle || exploration.entrances || hasMutation(mutationIds, 'court-of-kings') || hasMutation(mutationIds, 'soulmates')
    ? txt('levels.txt') : null;
  const enemies = enemyShuffle && levelsSrc ? randomizeEnemies(
    seed, monstatsSrc, levelsSrc, txt('monstats2.txt'), txt('missiles.txt'),
    JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'hd', 'character', 'monsters.json'), 'utf8')),
    summonIds, weeklyEnabled ? challengeMonsterSelection(weekNumber) : undefined,
  ) : null;
  // Dungeon doors: touches only the links between levels and the moved dungeons' door text.
  let entranceLinks = exploration.entrances && levelsSrc ? shuffleEntrances(seed, levelsSrc, UNKNOWN_DUNGEON.key) : null;
  // Dungeons from other acts: the contents of the dungeon levels trade places.
  const guestTables = entranceLinks && exploration.crossActs ? { lvlmaze: txt('lvlmaze.txt'), lvlprest: txt('lvlprest.txt') } : null;
  const levelsBeforeGuests = guestTables && levelsSrc ? dungeonFloorLevels(levelsSrc, monstatsSrc) : null;
  let guestContents: Map<number, number> | null = null;
  if (entranceLinks && guestTables && levelsSrc) {
    const plan = planGuests(seed);
    guestContents = applyGuests(plan, { levels: levelsSrc, ...guestTables }, UNKNOWN_DUNGEON.key);
    entranceLinks = withGuests(entranceLinks, plan);
  }
  const suSrc = txt('superuniques.txt');
  // monster id → HD token: shared by every step that adds monster rows.
  let monsterGraphics: Record<string, string> | undefined = enemies?.graphics;
  if ((exploration.namedMonsters || entranceLinks) && !monsterGraphics) monsterGraphics = readMonsterGraphics();
  // Enemies fit the door their dungeon is behind now.
  const dungeonLevels = entranceLinks && levelsSrc && monsterGraphics
    ? matchDungeonLevels({ links: entranceLinks, levels: levelsSrc, monstats: monstatsSrc, superuniques: suSrc, graphics: monsterGraphics,
      guests: levelsBeforeGuests ? { before: levelsBeforeGuests, missiles: txt('missiles.txt') } : undefined }) : null;
  if (dungeonLevels && enemies && levelsSrc) {
    const contents = guestContents;
    refreshEnemyManifest(enemies.manifest, monstatsSrc, levelsSrc, contents ? id => contentsLevel(contents, id) : undefined);
  }
  // Named monsters trade places. Before the passes below, so their copies get the same
  // skill remap, substitute strip, players and XP scaling as every other monster.
  const namedMonsters = exploration.namedMonsters && monsterGraphics ? shuffleNamedMonsters({
    seed, monstats: monstatsSrc, monstats2: txt('monstats2.txt'), missiles: txt('missiles.txt'),
    superuniques: suSrc, graphics: monsterGraphics, spellLevels: dungeonLevels?.spellLevels,
    reserved: new Set([...(hasMutation(mutationIds, 'krampus') ? KRAMPUS_SPAWNS.map(s => s.superunique) : []), ...(guestTables ? SPOTS_CLOSED_BY_GUESTS : [])]),
  }) : null;
  // The act each copied monster now lives in, which its scaling goes by.
  let destinationActs = namedMonsters || dungeonLevels
    ? new Map([...(enemies?.destinationActs ?? []), ...(dungeonLevels?.destinationActs ?? []), ...(namedMonsters?.destinationActs ?? [])])
    : enemies?.destinationActs;
  // Remap Skill1–8 numeric IDs to match the new row positions in skills.txt
  let scaledMonRows = remapMonstatsSkillIds(monstatsSrc.headers, monstatsSrc.rows, idMapping);
  // Strip from every monster any Skill1-8 slot whose skill was substituted this
  // seed (its skills.txt row now holds foreign mechanics). Monsters cast by name
  // under a hardcoded sequence, so a repurposed row crashes the game (Ancients/
  // Whirlwind, Duriel/Jab, Shadow summons/claws). Purely monster-side: player
  // skill trees are unchanged. Skills that kept their mechanics are left in.
  const substitutedSkillNames = new Set([...substitutes.map(s => s.droppedSkill.skill), ...changedRows]);
  // A mercenary's own monstats slot gives its sequence-mode skill (the Act II Jab) its
  // animation: point it at the mercenary's copy, which the strip leaves alone.
  if (mercHireling) pointMercenaryMonstatsAtCopies({ headers: monstatsSrc.headers, rows: scaledMonRows }, mercHireling, mercCopies);
  pointMonstersAtCopies({ headers: monstatsSrc.headers, rows: scaledMonRows }, changedRows, mercCopies);
  scaledMonRows = stripSubstitutedMonsterSkills(monstatsSrc.headers, scaledMonRows, substitutedSkillNames);
  if (playersEnabled && playersCount > 1)
    scaledMonRows = scaleMonstats(monstatsSrc.headers, scaledMonRows, playersCount, playersActs, summonIds, destinationActs);
  if (xpMultiplier > 1)
    scaledMonRows = scaleExperienceRows(monstatsSrc.headers, scaledMonRows, xpMultiplier, xpActs, xpDifficulties, summonIds, destinationActs);
  monstatsSrc.rows = scaledMonRows;

  // Step 11c: superuniques — Corpsefire TC drop (always included in zip)
  const tcSrc = txt('treasureclassex.txt');
  if (startingTeleportStaff) {
    applyBloodRavenQuestDrop(suSrc.headers, suSrc.rows, tcSrc.headers, tcSrc.rows, teleportStaffDropSource);
  }

  // Step 11c2: Open Acts quest-item shuffle. After enemy shuffle, so boss rows keep the
  // drop wrappers; never combined with weekly mutations or Forgotten Arts.
  let openActsObjects: ReturnType<typeof loadTxtFile> | null = null;
  let openActsShuffle: OpenActsShuffle | null = null;
  if (openActs.shuffle) {
    openActsObjects = txt('objects.txt');
    openActsShuffle = runOpenActsShuffle(seed, openActs, startingHoradricCube, {
      objects: openActsObjects, monstats: monstatsSrc, superuniques: suSrc, treasureclass: tcSrc,
    }, ap?.questShuffle, rules);
  }
  // The Book of Skill: another named monster carries Radament's quest.
  let book: BookSpot | null = null;
  if (openActsShuffle && rules) {
    const graphics = monsterGraphics ?? readMonsterGraphics();
    book = moveBook(seed, openActsShuffle, shuffleOptions(openActs, startingHoradricCube), { monstats: monstatsSrc, superuniques: suSrc, graphics });
    if (book) {
      monsterGraphics = graphics;
      destinationActs = new Map([...(destinationActs ?? []), [book.id, book.location.act]]);
    }
  }

  // Step 11d: mutations (the challenge's set, or the player's picks)
  let armorTxt: string | undefined;
  let weaponsTxt: string | undefined;
  let experienceTxt: string | undefined;
  let miscTxt: string | undefined;
  let gambleTxt: string | undefined;
  let levelsTxt: string | undefined;
  let monumodTxt: string | undefined;
  let monpropTxt: string | undefined;
  let monpetTxt: string | undefined;
  // Every mod ships both: Aura Enchanted is switched off and superunique auras move to
  // monprop (applySuperuniqueAuras below). Cold Snap and Krampus edit them too.
  const monumodSrc = txt('monumod.txt');
  const monpropSrc = txt('monprop.txt');
  let mutationCubemainTxt: string | undefined;
  // Items written into Open Acts starter saves (Krampus Is Coming's presents).
  let starterItems: StarterItem[] = [];
  let mutationItemStatCostTxt: string | undefined;
  let mutationPropertiesTxt: string | undefined;
  let monsterStringsJson: string | undefined;
  let monseqTxt: string | undefined;
  let mutationAssets: Map<string, Buffer> | undefined;
  let globalSkillIcons: Map<string, Buffer> | undefined;
  let itemGraphicsJson: string | undefined;
  let uniqueGraphicsJson: string | undefined;
  const mutationCopies: MonsterCopy[] = [];

  if (mutationIds.length) {
    const expSrc = txt('experience.txt');
    const armorSrc = txt('armor.txt');
    const weaponsSrc = txt('weapons.txt');
    const miscSrc = txt('misc.txt');
    // Band of Brothers scales hireling rows. When the hireling-aura option is
    // off nothing has loaded the file yet, so load it here; when it is on we
    // reuse the same rows writeHirelingRows already populated. Loading is gated
    // on the mutation being active so a weekly run without it keeps shipping no
    // hireling.txt at all, exactly as before.
    if (!hirelingTxtFile && hasMutation(mutationIds, 'band-of-brothers')) {
      hirelingTxtFile = txt('hireling.txt');
    }
    const krampus = hasMutation(mutationIds, 'krampus');
    // The Wrapped Present's unwrap recipe and its Gift Pool item type.
    // Heartbreaker's Box of Chocolates has the same two.
    const heartbreaker = hasMutation(mutationIds, 'heartbreaker');
    const cubemainSrc = krampus || heartbreaker ? loadCubemain() : null;
    const itemtypesSrc = krampus || heartbreaker ? txt('itemtypes.txt') : null;
    // The present's "cube it" tooltip line: a text-only stat and its property.
    const itemstatcostSrc = krampus ? txt('itemstatcost.txt') : null;
    const propertiesSrc = krampus ? txt('properties.txt') : null;
    // Holy Cow moves the act bosses' scripted sequences onto cow animations.
    const monseqSrc = hasMutation(mutationIds, 'holy-cow') ? txt('monseq.txt') : null;
    const soulmates = hasMutation(mutationIds, 'soulmates');
    if ((krampus || monseqSrc || soulmates) && !monsterGraphics) monsterGraphics = readMonsterGraphics();

    // Lovestruck's ring casts a copy of a vanilla skill, with an icon on the shared sheet.
    const ringSkill = hasMutation(mutationIds, 'lovestruck') ? await ringSkillIcons() : null;

    applyMutations(mutationIds, {
      weekNumber,
      monsterDestinationActs: destinationActs,
      monstats:      monstatsSrc,
      charstats:     charstats,
      skills:        skillsTxt,
      superuniques:  suSrc,
      treasureclass: tcSrc,
      experience:    expSrc,
      armor:         armorSrc,
      weapons:       weaponsSrc,
      misc:          miscSrc,
      uniqueitems:   ui ?? { headers: [], rows: [] },
      magicprefix:   magicPrefixTxt,
      magicsuffix:   magicSuffixTxt,
      levels:        levelsSrc ?? { headers: [], rows: [] },
      hireling:      hirelingTxtFile ?? { headers: [], rows: [] },
      monumod:       monumodSrc,
      monprop:       monpropSrc,
      presentCount:  opts.startingPresents ?? 1,
      ...(cubemainSrc && itemtypesSrc ? { cubemain: cubemainSrc, itemtypes: itemtypesSrc } : {}),
      ...(itemstatcostSrc && propertiesSrc ? { itemstatcost: itemstatcostSrc, properties: propertiesSrc } : {}),
      ...(monseqSrc ? { monseq: monseqSrc } : {}),
      ...(ringSkill ? { skilldesc: skillDescTxt, vanillaSkills: txt('skills.txt'), vanillaSkilldesc: txt('skilldesc.txt'), ringIconCel: ringSkill.iconCel } : {}),
      monsterGraphics,
      monsterCopies: mutationCopies,
    });

    if (monseqSrc) monseqTxt = serializeTxtFile(monseqSrc.headers, monseqSrc.rows);
    if (cubemainSrc) mutationCubemainTxt = serializeTxtFile(cubemainSrc.headers, cubemainSrc.rows);
    if (itemtypesSrc) itemtypesTxt = serializeTxtFile(itemtypesSrc.headers, itemtypesSrc.rows);
    if (itemstatcostSrc) mutationItemStatCostTxt = serializeTxtFile(itemstatcostSrc.headers, itemstatcostSrc.rows);
    if (propertiesSrc) mutationPropertiesTxt = serializeTxtFile(propertiesSrc.headers, propertiesSrc.rows);
    // Open Acts starter characters are saves, so charstats starting items never reach them:
    // their Wrapped Presents are written into the saves (buildOpenActsFiles below).
    if (krampus && openActs.acts.length && ui && itemstatcostSrc && propertiesSrc) {
      const present = presentSaveItem({ uniqueitems: ui, itemstatcost: itemstatcostSrc, properties: propertiesSrc });
      starterItems = Array.from({ length: opts.startingPresents ?? 1 }, () => present);
    }
    if (krampus && monsterGraphics) {
      // The Krampus unit (enlarged goatman + gift stack) when it matches the game build;
      // otherwise his rows keep the plain goatman token applyKrampus gave them.
      const unit = useKrampusUnit(monsterGraphics) ? krampusAssetFiles() : null;
      // The Wrapped Present's inventory art ships even when the unit is stale.
      mutationAssets = new Map([...(unit ?? []), ...presentAssetFiles()]);
      monsterStringsJson = monsterStringsWithKrampus(KRAMPUS_NAME_KEY, KRAMPUS_HELPER_KEY);
    }

    if (soulmates) {
      monsterStringsJson = addMonsterStrings(PARTNER_NAMES.map((n, i) => ({ id: 42010 + i, ...n })), monsterStringsJson);
    }

    if (ringSkill) {
      globalSkillIcons = ringSkill.files;
      skillDescTxtContent = serializeTxtFile(skillDescTxt.headers, skillDescTxt.rows);
      controllerSkillSettingsJson = controllerSettingsWithRingSkill(controllerSkillSettingsJson, skillsTxt.rows.findIndex(r => r[0] === RING_SKILL));
      itemNamesJson = itemNamesWith(LOVESTRUCK_STRINGS, itemNamesJson);
      uniqueGraphicsJson = uniqueGraphicsWithRing();
    }
    if (heartbreaker) {
      itemNamesJson = itemNamesWith(HEARTBREAKER_STRINGS, itemNamesJson);
      itemGraphicsJson = itemGraphicsWithBox();
      mutationAssets = new Map([...(mutationAssets ?? []), ...boxAssetFiles()]);
    }

    // Re-serialize charstats (may have been modified by Hyperdrive/Hollow Shell)
    charstatsTxt = serializeTxtFile(charstats.headers, charstats.rows);
    // Re-serialize skills (may have been modified by Arcane Surge)
    skillsTxtContent = serializeTxtFile(skillsTxt.headers, skillsTxt.rows);
    // Re-serialize uniqueitems (may have been modified by Hollow Shell)
    if (ui) uniqueitemsTxt = serializeTxtFile(ui.headers, ui.rows);
    // Re-serialize tc (may have been modified by Pestilence/Scavenger's World/Dead Reckoning)
    tcTxt = serializeTxtFile(tcSrc.headers, tcSrc.rows);

    armorTxt      = serializeTxtFile(armorSrc.headers, armorSrc.rows);
    weaponsTxt    = serializeTxtFile(weaponsSrc.headers, weaponsSrc.rows);
    experienceTxt = serializeTxtFile(expSrc.headers, expSrc.rows);
    miscTxt       = serializeTxtFile(miscSrc.headers, miscSrc.rows);

    // House Always Wins: gambling is the only source of weapons/armor, so ship a
    // comprehensive gamble pool (vanilla omits daggers, throwing weapons, class items…).
    if (hasMutation(mutationIds, 'house-always-wins')) {
      const g = buildGambleTable(weaponsSrc, armorSrc, miscSrc);
      gambleTxt = serializeTxtFile(g.headers, g.rows);
    }
    magicPrefixContent = serializeTxtFile(magicPrefixTxt.headers, magicPrefixTxt.rows);
    magicSuffixContent = serializeTxtFile(magicSuffixTxt.headers, magicSuffixTxt.rows);
  }

  // Superunique auras: Aura Enchanted names auras by fixed skill id, which the row reorder
  // moves, so the superuniques that had it carry a monprop aura instead (monster-auras.ts).
  // After the mutations, which can take over a superunique's slot (Krampus).
  {
    const graphics = monsterGraphics ?? readMonsterGraphics();
    const auras = applySuperuniqueAuras({
      seed, monstats: monstatsSrc, superuniques: suSrc, monumod: monumodSrc, monprop: monpropSrc,
      skills: skillsTxt, graphics, archipelago: ap !== undefined,
      substituted: new Set(substitutes.map(s => s.droppedSkill.skill)),
    });
    if (auras.some(a => a.monster === auraMonsterId(a.superunique))) monsterGraphics = graphics;
    monumodTxt = serializeTxtFile(monumodSrc.headers, monumodSrc.rows);
    monpropTxt = serializeTxtFile(monpropSrc.headers, monpropSrc.rows);

    // Bind Demon reads monpet.txt by monstats Id: the shuffle's copies and the aura copies
    // take the row of the monster they were copied from, or no demon they replace could be
    // bound (monster-pets.ts). Base-game tables have no bind rows, so nothing to add there.
    const copies: MonsterCopy[] = [
      ...(enemies?.manifest.profiles.map(p => ({ id: p.id, source: p.source })) ?? []),
      ...(dungeonLevels?.copies ?? []),
      ...(namedMonsters?.copies ?? []),
      ...(book ? [{ id: book.id, source: book.source }] : []),
      ...mutationCopies,
      ...auras.flatMap(a => a.copyOf ? [{ id: a.monster, source: a.copyOf }] : []),
    ];
    if (copies.length && !baseGame) {
      const monpetSrc = txt('monpet.txt');
      if (addMonsterCopyPetRows(monpetSrc, copies)) monpetTxt = serializeTxtFile(monpetSrc.headers, monpetSrc.rows);
    }
  }

  // Serialized here rather than at write time so it captures both the hireling
  // skill randomization above and any Band of Brothers scaling from the weekly
  // mutation block.
  if (hirelingTxtFile) {
    hirelingTxtContent = serializeTxtFile(hirelingTxtFile.headers, hirelingTxtFile.rows);
  }

  monstatsTxt     = serializeTxtFile(monstatsSrc.headers, monstatsSrc.rows);
  if (levelsSrc) levelsTxt = serializeTxtFile(levelsSrc.headers, levelsSrc.rows);
  const lvlmazeTxt = guestTables ? serializeTxtFile(guestTables.lvlmaze.headers, guestTables.lvlmaze.rows) : undefined;
  const lvlprestTxt = guestTables ? serializeTxtFile(guestTables.lvlprest.headers, guestTables.lvlprest.rows) : undefined;
  if (enemies) finalizeEnemyManifest(enemies.manifest, monstatsSrc);
  superuniquesTxt = serializeTxtFile(suSrc.headers, suSrc.rows);
  // Serialize tcTxt if any feature modified tcSrc (teleport staff, weekly mutations, Open Acts)
  if (startingTeleportStaff || mutationIds.length || openActsShuffle) {
    tcTxt = serializeTxtFile(tcSrc.headers, tcSrc.rows);
  }

  let inventorySpellsJson: string | undefined;
  let inventorySpellAssets: Map<string, Buffer> | undefined;
  let cubemainTxt: string | undefined = mutationCubemainTxt;
  // Vanilla's copy names Frost Nova by row (the Hit Power crafts), so the remapped table
  // ships even when nothing else edits it.
  if (engineFixes && !cubemainTxt) {
    const cubemain = loadCubemain();
    cubemainTxt = serializeTxtFile(cubemain.headers, cubemain.rows);
  }
  let objectsTxt: string | undefined;
  let itemStatCostTxt: string | undefined = mutationItemStatCostTxt;
  let propertiesTxt: string | undefined = mutationPropertiesTxt;
  if (forgottenArts) {
    if (!ui) throw new Error('Forgotten Arts requires uniqueitems.txt');
    const itemtypes = txt('itemtypes.txt');
    const misc = txt('misc.txt');
    const cubemain = loadCubemain();
    const objects = txt('objects.txt');
    const itemstatcost = txt('itemstatcost.txt');
    const vanillaSkilldesc = txt('skilldesc.txt');
    const vanillaSkills = txt('skills.txt');
    const displayNames = new Map<string, string>();
    const strings = new Map(loadSkillStrings().map(entry => [entry.Key, entry.enUS]));
    const nameColumn = vanillaSkilldesc.headers.indexOf('str name');
    const descColumn = vanillaSkills.headers.indexOf('skilldesc');
    for (const row of vanillaSkills.rows) {
      const desc = vanillaSkilldesc.rows.find(d => d[0] === row[descColumn]);
      displayNames.set(row[0], strings.get(desc?.[nameColumn] ?? '') ?? row[0]);
    }
    const globalIcons = await buildGlobalSkillIcons(BOOK_SPELLS.map(skill => {
      const row = vanillaSkills.rows.find(r => r[0] === skill);
      const desc = vanillaSkilldesc.rows.find(d => d[0] === row?.[descColumn]);
      if (!row || !desc) throw new Error(`Missing original icon data for ${skill}`);
      return {
        skill,
        charclass: row[vanillaSkills.headers.indexOf('charclass')],
        iconCel: Number(desc[vanillaSkilldesc.headers.indexOf('IconCel')]),
      };
    }));
    globalSkillIcons = globalIcons.files;
    inventorySpellAssets = buildForgottenArtsItemAssets();
    const books = applyForgottenArts({
      skills: skillsTxt, skilldesc: skillDescTxt, vanillaSkills, vanillaSkilldesc,
      charstats, uniqueitems: ui, treasureclass: tcSrc, itemtypes,
      misc, itemstatcost, cubemain, objects, superuniques: suSrc,
      equipmentProperties: [magicPrefixTxt, magicSuffixTxt], displayNames, iconCels: globalIcons.iconCels,
    });
    // Append after spell uniques so existing saves retain their unique IDs.
    // Explicit TC drops need no suppression of the original Bane Ash unique.
    ui.rows = applyTeleportStaffUnique(ui.headers, ui.rows, 18, idMapping, false, true);
    applyBloodRavenQuestDrop(suSrc.headers, suSrc.rows, tcSrc.headers, tcSrc.rows, 'Corpsefire', true);
    configureForgottenArtsShop({ misc, uniqueitems: ui, cubemain }, books);
    const properties = txt('properties.txt');
    const synergies = addSpellSynergyTooltips({ itemstatcost, properties, uniqueitems: ui, cubemain, vanillaSkills, displayNames }, books);
    propertiesTxt = serializeTxtFile(properties.headers, properties.rows);
    inventorySpellsJson = JSON.stringify({
      mutation: 'Forgotten Arts', status: 'experimental', seed,
      rules: [
        'Create a new character for v7. Existing spell charms lack the saved requirement offset. All classes start with a Fire Bolt scroll and Horadric Cube.',
        'Hover over spell items to see which available spells strengthen them. Cube an existing spell item by itself to refresh its description, keeping its spell and bonus.',
        'Carry scroll charms for +1 or book charms for +3 to a spell. Copies stack. Casting costs mana.',
        'Equipment can roll +1–2, +2–4 or +4–6 to an individual catalogue spell at affix levels 1–34, 35–59 or 60+. These bonuses stack with charms and also grant the spell while equipped.',
        'Charged equipment scales with item level: 1–40 gives spell levels 1–10, 41–76 gives 11–19, and 77+ gives level 20. Difficulty is not a strict gate; boss drops and bases can overlap progression bands.',
        'Charms have no character-level requirement. Stronger spells and books enter later loot tiers.',
        'HD spell charms use Identify scroll/tome artwork with red accents shifted to purple. Unique titles show once without a charm subtitle. Ordinary portal and identify item artwork is unchanged.',
        'Cube three matching +1 scrolls into a +3 book, three matching +3 books into a +9 grimoire, or three matching +9 grimoires into a +27 codex. Bought and looted scrolls of the same spell can be mixed. Total levels are preserved.',
        'Previously purchased invisible shop scrolls can be cubed individually to repair their base code without changing the spell or skill bonus.',
        `Potion vendors in all five acts roll fresh finite scroll stock on every normal vendor refresh. Normal pools expand by act to all ${BOOK_SPELLS.length} spells in Act V. Nightmare/Hell vendors use the full catalogue above character level 25. Common starter spells cost 7,500 base gold; Charged Bolt and Teeth cost 12,500; later spells scale by native spell tier up to 60,000, with premiums for Static Field, Corpse Explosion, Teleport and Blessed Hammer. Vendor multipliers/quest discounts still apply. Duplicates are possible.`,
        'Found or crafted spell items sell for 1,000 gold per granted skill level before vendor caps: 1,000 / 3,000 / 9,000 / 27,000. Bought scrolls resell for half their spell-specific base value before vendor caps; old retired shop variants retain their previous pricing. Normal uniques remain available alongside spell items.',
        'Bookcases use regional chest loot. Late-area Chest C pools have a 5% spell chance per pick. Corpsefire and Bone Ash each grant a bonus early scroll on every Normal kill. Griswold grants an early scroll in every difficulty. Corpsefire also drops Astral Wayfarer in every difficulty, preserving his existing loot.',
        'Normal Act I estimates 13–17 charm-granted levels with roughly one scroll per 90 eligible ordinary kills before equipment bonuses, including the starter, assuming 630–990 ordinary kills, three encounter rewards, one purchased level and one container level. Extra purchases, farming and luck can exceed this range.',
        'Summon scrolls raise skeletons, mages, golems, revives and Warlock demons. Mastery scrolls (Skeleton, Golem, Summon Resist, Demonic) are passive: carry them to strengthen pets. Masteries never roll as charges.',
        'Skill trees and point spending are disabled. Stash/Cube storage should not grant skills.',
      ],
      limitations: [
        `${BOOK_SPELLS.length} spells: elemental, bone, curse and utility spells plus Necromancer and Warlock summons and their masteries. Class-specific attacks, channels, forms, traps and shadow warriors are excluded.`,
        'Vanilla runeword/set skill grants are kept (remapped to the shuffled skill rows), not removed.',
        'Casting, inventory refresh, Cube recipes, vendor stock/prices, bookcase operation and drop balance need in-game testing.',
        'Purple inventory tint uses native runtime color rules and needs an in-game visual check; ground textures are unchanged and legacy palette colors may differ.',
      ],
      books,
      synergies,
      progression: FORGOTTEN_ARTS_PROGRESSION,
      equipment: FORGOTTEN_ARTS_EQUIPMENT,
      earlySpells: EARLY_BOOK_SPELLS,
      shop: { eligibleSpells: BOOK_SPELLS, earlyWeights: AKARA_SHOP_WEIGHTS, acts: SPELL_SHOP_ACTS, unlimitedStock: false, selection: 'native weighted unique roll per scroll on every vendor refresh', normalAct1Stock: 3, duplicatesAllowed: true },
      explorationRewards: SPELL_EXPLORATION_REWARDS,
      icons: Object.fromEntries(globalIcons.iconCels),
    }, null, 2);
    const namesPath = path.join(DATA_DIR, 'local', 'strings', 'item-names.json');
    const names = JSON.parse(fs.readFileSync(namesPath, 'utf8').replace(/^\uFEFF/, '')) as { id: number; Key: string; [locale: string]: string | number }[];
    // IDs are global across ALL locale files. Max(item-names)+1 collides
    // with ui.json and item-modifiers.json and displays "An Evil Force".
    // Reserved mod range, checked against the extracted 3.3 string catalogue.
    let nextId = 40000;
    const locales = ['enUS', 'zhTW', 'deDE', 'esES', 'frFR', 'itIT', 'koKR', 'plPL', 'esMX', 'jaJP', 'ptBR', 'ruRU', 'zhCN'];
    names.push({ id: 99999, Key: 'Astral Wayfarer', ...Object.fromEntries(locales.map(locale => [locale, 'Astral Wayfarer'])) });
    for (const book of books) {
      names.push({ id: nextId++, Key: book.key, ...Object.fromEntries(locales.map(locale => [locale, book.name])) });
    }
    for (const book of books.filter(b => b.source === 'drop' && b.bonus === 1)) {
      const spell = displayNames.get(book.skill) ?? book.skill;
      for (const [Key, text] of [[`D2RR_FA_Power_${book.skillId}`, spell], [`D2RR_FA_Charges_${book.skillId}`, `of ${spell}`]]) {
        names.push({ id: nextId++, Key, ...Object.fromEntries(locales.map(locale => [locale, text])) });
      }
    }
    // Item names fill 40000–40999. The extracted catalogue has no IDs between
    // 28102 and 251779, so tooltip strings take their own block above it.
    if (nextId > 41000) throw new Error(`Forgotten Arts: item names overflow their string ID block (${nextId})`);
    for (const [index, synergy] of synergies.entries()) {
      names.push({ id: 41000 + index, Key: synergy.key, ...Object.fromEntries(locales.map(locale => [locale, synergy.text])) });
    }
    itemNamesJson = '\uFEFF' + JSON.stringify(names, null, 2).replace(/\n/g, '\r\n');
    const readGraphics = (filename: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'hd', 'items', filename), 'utf8').replace(/^\uFEFF/, ''));
    const graphics = buildForgottenArtsItemGraphics(books, readGraphics('items.json'), readGraphics('uniques.json'));
    itemGraphicsJson = JSON.stringify(graphics.items, null, 2);
    uniqueGraphicsJson = JSON.stringify(graphics.uniques, null, 2);
    cubemainTxt = serializeTxtFile(cubemain.headers, cubemain.rows);
    objectsTxt = serializeTxtFile(objects.headers, objects.rows);
    itemStatCostTxt = serializeTxtFile(itemstatcost.headers, itemstatcost.rows);
    miscTxt = serializeTxtFile(misc.headers, misc.rows);
    superuniquesTxt = serializeTxtFile(suSrc.headers, suSrc.rows);
    itemtypesTxt = serializeTxtFile(itemtypes.headers, itemtypes.rows);
    skillsTxtContent = serializeTxtFile(skillsTxt.headers, skillsTxt.rows);
    skillDescTxtContent = serializeTxtFile(skillDescTxt.headers, skillDescTxt.rows);
    charstatsTxt = serializeTxtFile(charstats.headers, charstats.rows);
    uniqueitemsTxt = serializeTxtFile(ui.headers, ui.rows);
    tcTxt = serializeTxtFile(tcSrc.headers, tcSrc.rows);
    magicPrefixContent = serializeTxtFile(magicPrefixTxt.headers, magicPrefixTxt.rows);
    magicSuffixContent = serializeTxtFile(magicSuffixTxt.headers, magicSuffixTxt.rows);
  }

  // Krampus Is Coming: the Wrapped Present's name and HD unique art (never with
  // Forgotten Arts, which writes its own item names and unique art).
  if (!forgottenArts && hasMutation(mutationIds, 'krampus')) {
    itemNamesJson = itemNamesWithPresent(itemNamesJson);
    uniqueGraphicsJson = uniqueGraphicsWithPresent();
  }

  if (openActsObjects) objectsTxt = serializeTxtFile(openActsObjects.headers, openActsObjects.rows);

  // Step 12: Build zip
  // A base-game mod gets its own name and save folder (src/lib/base-game.ts), so it never
  // shares a folder with the same seed's Reign of the Warlock mod.
  const modName = baseGameModName(classBuild ? classBuild.modName : `seed${seed}`, baseGame);
  // Race mode and the weekly challenge get isolated save folders so competitive
  // characters don't mix with casual ones. Race: seed + race class (e.g. seed123pal).
  // Weekly: the mod name — unique per challenge since the weekly seed is week-derived.
  // Open Acts starters are built for one seed, so they get a folder of their own too.
  // Picked mutations add a suffix (e.g. D2RRandomizer_m1-5-7) so mutated characters
  // stay apart from unmutated ones.
  // An Archipelago slot gets its own folder too, so its character is never mixed with others.
  const savepath = ap ? ap.savepath : weeklyEnabled ? modName : forgottenArts ? `${modName}_forgotten_arts_v7`
    : (openActs.acts.length ? openActsSavepath(modName, raceMode ? pickRaceClassCode(seed) : null)
      : raceMode ? `${modName}${pickRaceClassCode(seed, baseGame)}`
      : baseGameSavepath('D2RRandomizer', baseGame)) + mutationSavepathSuffix(customMutations);
  if (entranceLinks) monsterStringsJson = withUnknownDungeon(monsterStringsJson);
  // What moved where, for the spoiler files. The quest shuffle's spoiler setting covers
  // this file too. A race mod only has it when that setting was turned on by hand.
  const explorationSpoiler = openActs.shuffle ? openActs.spoiler : !raceMode;
  const monsterNames = namedMonsters ? readMonsterNames() : null;
  const namedSpots = namedMonsters?.moves.map(m => ({
    superunique: m.slot.superunique, monster: monsterNames?.get(m.nameKey) ?? m.monster, act: m.slot.act, place: m.slot.place,
  }));
  // Bounty hunt: the names come from the seed alone, so the tracker page lists the same ones.
  // Only a challenge can have Krampus, who takes some of their places.
  if (exploration.goal === 'bounty' && hasMutation(mutationIds, 'krampus')) throw new Error('The bounty hunt cannot be combined with Krampus');
  const bounty = exploration.goal === 'bounty' ? bountyTargets(seed, !!guestTables).map(target => {
    const move = namedMonsters?.moves.find(m => m.monster === target.superunique);
    return { name: target.name, act: move?.slot.act ?? target.act, place: move?.slot.place ?? target.place, moved: !!move };
  }) : [];
  const quest = openActsShuffle && openActs.hints
    ? { placements: openActsShuffle.placements, opts: shuffleOptions(openActs, startingHoradricCube), bookMoved: !!book } : null;
  // Read from the finished tables, so the hints about danger count every shuffle above.
  const cain = cainClues({
    seed, clues: exploration.clues, bounty, doors: entranceLinks, quest,
    moved: namedSpots?.map(({ monster, act, place }) => ({ name: monster, act, place })) ?? [],
  });
  const gossip = exploration.clues ? townGossip({
    seed, quest, doors: entranceLinks, cain, bounty,
    danger: dangerMap({ levels: levelsSrc ?? txt('levels.txt'), monstats: monstatsSrc, superuniques: suSrc }, entranceLinks),
    vanilla: dangerMap({ levels: txt('levels.txt'), monstats: txt('monstats.txt'), superuniques: txt('superuniques.txt') }, null),
  }) : null;
  const openActsFiles = buildOpenActsFiles({
    dialogue: { ...gossip?.lines, ...cain },
    cainRoad: gossip?.cainRoad,
    dataDir: DATA_DIR, seed, modName, savepath, settings: openActs, shuffle: openActsShuffle, book,
    questLines: entranceLinks ? ENTRANCE_QUEST_LINES : undefined,
    bossNames: namedSpots && new Map(namedSpots.map(s => [s.superunique, `${s.monster}, in ${s.place}`])),
    // An Archipelago slot plays one class: only its character is made.
    startWithCube: startingHoradricCube,
    raceClassCode: raceMode ? pickRaceClassCode(seed) : ap ? ap.characterClass : null,
    charstats, skills: skillsTxt, starterItems,
    // Tristram must stay open: leaving Act I closes Cain's quest, and the game then refuses
    // the Scroll of Inifuss and the Cairn Stones. Rescued, his stones open it in every game.
    // Archipelago quests are checks, so only rooms without a Cain check ask for it: those
    // with the quest items shuffled, and every open-acts room from apworld 0.12.0 on.
    rescueCain: !ap || !!ap.questShuffle || !!ap.cainRescued,
  });
  // Archipelago: the key stat, the optional key gates and the chat-panel message box.
  // Challenges, Forgotten Arts and mutations are refused with AP mode (see the top of
  // generateMod), and the quest shuffle touches neither table, so each can start from the
  // vanilla file.
  let apTables: ApTables | undefined;
  let apLayoutFiles: Map<string, Buffer> | undefined;
  if (ap) {
    const itemstatcost = txt('itemstatcost.txt');
    const cubemain = txt('cubemain.txt');
    apTables = applyApTables({ ap, itemstatcost, cubemain, charstats });
    const starter = [...(openActsFiles.starterSaves?.keys() ?? [])];
    if (ap.openActs && starter.length !== 1) throw new Error(`apMode: Open Acts made ${starter.length} starter saves, expected 1`);
    apTables.starterSave = ap.openActs ? `starter-saves/${starter[0]}` : null;
    itemStatCostTxt = serializeTxtFile(itemstatcost.headers, itemstatcost.rows);
    cubemainTxt = serializeTxtFile(cubemain.headers, cubemain.rows);
    apLayoutFiles = buildApLayoutFiles(DATA_DIR);
  }

  // Shipped inside the zip, so the mod and the manifest describing it cannot drift apart.
  const manifest = ap && apTables
    ? buildApManifest({ seed, modName, ap, placements, skillsRows: skillsTxt.rows, tables: apTables })
    : undefined;
  const formatUiJson = (obj: unknown) =>
    '\uFEFF' + JSON.stringify(obj, null, 4).replace(/\n/g, '\r\n');
  const dataVersionBuild = fs.readFileSync(path.join(DATA_DIR, 'dataversionbuild.txt'), 'utf-8').trim();
  const animAssets = loadPatchedAnimAssets();
  // Missiles name the skill they take their damage from (missiles.txt Skill): a mercenary
  // skill copy's missiles follow the copy (merc-skill-copies.ts). Monster shuffle's private
  // projectiles ride in the same table.
  const missilesTable = enemies?.manifest.projectiles.length ? enemies.missiles : txt('missiles.txt');
  const missilesRepointed = pointMissilesAtCopies(missilesTable, mercCopies)
    + (engineFixes ? remapMissileSynergies(missilesTable, missileSynergies) : 0);
  const missilesTxt = enemies?.manifest.projectiles.length || missilesRepointed > 0
    ? serializeTxtFile(missilesTable.headers, missilesTable.rows) : undefined;
  const hdAnimations = engineFixes ? buildHdAnimations(vanillaRowNames, animatedRows(
    skillsTxt, vanillaRowNames, mechanicsOf, new Map([...mercCopies.map(c => [c.copy, c.skill] as const), [RING_SKILL, RING_SKILL_SOURCE]]))) : undefined;
  const zipBuffer = buildZip({
    modName,
    seed,
    raceMode,
    savepath,
    ...(baseGame ? { baseGame: true, readmeNote: BASE_GAME_README } : {}),
    skillsTxt: skillsTxtContent,
    skillDescTxt: skillDescTxtContent,
    treeSprites,
    controllerTreeSprites,
    controllerSkillSettingsJson,
    iconSprites,
    skillStringsJson,
    charstatsTxt,
    itemModifiersJson,
    monstatsTxt,
    uniqueitemsTxt,
    setItemsTxt: setTables ? serializeTxtFile(setTables.setitems.headers, setTables.setitems.rows) : undefined,
    setsTxt: setTables ? serializeTxtFile(setTables.sets.headers, setTables.sets.rows) : undefined,
    runesTxt: setTables ? serializeTxtFile(setTables.runes.headers, setTables.runes.rows) : undefined,
    treasureClassExTxt: tcTxt,
    superuniquesTxt,
    itemNamesJson,
    hirelingTxt: hirelingTxtContent,
    levelsTxt,
    lvlmazeTxt,
    lvlprestTxt,
    monsterGraphicsJson: monsterGraphics ? JSON.stringify(monsterGraphics, null, 2) : undefined,
    monumodTxt,
    monpropTxt,
    monpetTxt,
    monsterStringsJson,
    mutationAssets,
    // It says where every shuffled monster went, so racers don't get it.
    enemyManifestJson: enemies && !raceMode ? JSON.stringify(enemies.manifest, null, 2) : undefined,
    explorationJson: (namedSpots || entranceLinks || bounty.length) && explorationSpoiler ? JSON.stringify({
      seed,
      namedMonsters: namedSpots?.map(({ monster, act, place }) => ({ monster, act, place })),
      // Two doors in one field are told apart by where they normally lead.
      entrances: entranceLinks?.map(({ entrance: e, inside }) => (
        { act: e.act, field: e.fieldName, normally: e.dungeonName, leadsTo: inside.dungeonName })),
      bounty: bounty.length ? { kill: BOUNTY_KILLS, targets: bounty.map(({ name, act, place }) => ({ monster: name, act, place })) } : undefined,
    }, null, 2) : undefined,
    inventorySpellsJson,
    globalSkillIcons,
    inventorySpellAssets,
    cubemainTxt,
    objectsTxt,
    itemStatCostTxt,
    propertiesTxt,
    itemGraphicsJson,
    uniqueGraphicsJson,
    monseqTxt,
    missilesTxt,
    missileGraphicsJson: enemies?.manifest.projectiles.length
      ? buildMissileGraphics(enemies.manifest.projectiles) : undefined,
    hdAnimations,
    hireableSprite,
    chatPanelJson: disableChat ? formatUiJson(chatPanelRaw) : undefined,
    chatPanelHdJson: disableChat ? formatUiJson(chatPanelHdRaw) : undefined,
    magicPrefixTxt: magicPrefixContent,
    magicSuffixTxt: magicSuffixContent,
    itemtypesTxt: extras.anyClassItems && itemtypesTxt ? openClassItems(itemtypesTxt) : itemtypesTxt,
    dataVersionBuild,
    armorTxt,
    weaponsTxt,
    experienceTxt,
    miscTxt,
    gambleTxt,
    animDataD2: animAssets.animData,
    charCofs: animAssets.cofs,
    // A multiworld can outlast a season, so an AP mod is decorated only when its room asks
    // (the route always passes extras; absent means no).
    seasonFiles: !(ap ? opts.extras?.seasonal : extras.seasonal) ? undefined : seasonFilesForNow(seasonDateFor(weeklyEnabled ? weekNumber : 0)),
    questsJson: openActsFiles.questsJson,
    voJson: openActsFiles.voJson,
    openActsSpoilerJson: openActsFiles.spoilerJson,
    starterSaves: openActsFiles.starterSaves,
    starterReadme: openActsFiles.starterReadme,
    installScript: openActsFiles.installScript,
    mutationsJson: customMutations.length
      ? JSON.stringify({ mutations: customMutations.map(id => ({ id, name: MUTATIONS[id].name })) }, null, 2)
      : undefined,
    apManifestJson: manifest ? JSON.stringify(manifest, null, 2) : undefined,
    apLayoutFiles,
  });

  return { zip: zipBuffer, modName, savepath, manifest, ...(itemRandoReport ? { itemRandoReport } : {}) };
}
