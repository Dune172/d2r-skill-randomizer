import fs from 'fs';
import path from 'path';
import { CLASS_DEFS } from '../config';
import { BOOK, bookDialogue, bookQuestLines, type BookSpot } from './book';
import { applyOpenActsShuffle, hostModes, type OpenActsTables, type Table } from './apply';
import { shuffleFromPlacement, shuffleOpenActs, type OpenActsShuffle } from './fill';
import { CAIN_GOSSIP_KEYS, applyDialogue, applyHints, dialogueStrings, hintStrings, neutralStrings, type QuestString } from './hints';
import { openActsLabel, starterName, type OpenActsSettings } from './options';
import { LOCATIONS, type OpenActsOptions } from './pool';
import { patchStarterSave, startSkillSlot } from './starter-save';
import type { SaveItem } from './save-item';
import { INSTALL_SCRIPT_NAME, starterInstallScript } from './install-script';

/**
 * Generator glue for Open Acts (Node only). The route calls runOpenActsShuffle in the
 * table phase, then buildOpenActsFiles once the mod's skills and charstats are final.
 */

/** The fill's options for these settings. */
export function shuffleOptions(settings: OpenActsSettings, startWithCube: boolean): OpenActsOptions {
  return {
    startWithCube, bossLocations: settings.bosses, openActs: settings.acts,
    ...(settings.pool && settings.pool > 1 ? { pool: settings.pool } : {}),
  };
}

/**
 * Shuffle and write the result into the tables. Null when the shuffle is off. With a
 * `preset` placement (an Archipelago room's, chosen by its world so its logic knows the
 * spots) that placement is checked and used instead of a fill of our own.
 */
export function runOpenActsShuffle(
  seed: number, settings: OpenActsSettings, startWithCube: boolean, tables: OpenActsTables,
  preset?: ReadonlyMap<string, string>, freeSpots = false,
): OpenActsShuffle | null {
  if (!settings.shuffle) return null;
  const opts = { ...shuffleOptions(settings, startWithCube), freeSpots };
  const modes = hostModes(tables.objects);
  const shuffle = preset ? shuffleFromPlacement(preset, opts, modes) : shuffleOpenActs(seed, opts, modes);
  applyOpenActsShuffle(shuffle, tables);
  return shuffle;
}

export interface OpenActsFilesInput {
  dataDir: string;
  seed: number;
  modName: string;
  savepath: string;
  settings: OpenActsSettings;
  shuffle: OpenActsShuffle | null;
  /** Who carries the Book of Skill, when it moved (book.ts). */
  book?: BookSpot | null;
  startWithCube: boolean;
  /**
   * Named monster shuffle: superunique key → who is there now and where ("Rakanishu, in the
   * Halls of the Dead"), for the spoiler file. The hints only ever name acts.
   */
  bossNames?: ReadonlyMap<string, string>;
  /** Quest-log lines to change whatever else is on (entrance shuffle); the shuffle's hints win. */
  questLines?: Readonly<Record<string, string>>;
  /** What Cain says at the end of every gossip line in Acts I to III (clues.ts townGossip). */
  cainRoad?: string;
  /** NPC lines to change last, whatever else is on (the townspeople's clues and the bounty list, clues.ts). */
  dialogue?: Readonly<Record<string, string>>;
  /** Race Mode ships only this class's starter (CLASS_DEFS code), otherwise all eight. */
  raceClassCode: string | null;
  charstats: Table;
  skills: Table;
  /**
   * Items every starter character also carries (charstats starting items never reach a
   * save), e.g. Krampus Is Coming's Wrapped Presents. Placed in inventory columns 0–7.
   */
  starterItems?: readonly StarterItem[];
  /** Starters begin with Cain rescued (patchStarterSave rescueCain); off for Archipelago. */
  rescueCain?: boolean;
}

/** An inventory item for the starter saves; its cell and fingerprint are assigned here. */
export type StarterItem = Omit<SaveItem, 'x' | 'y' | 'fingerprint'>;

/** Inventory columns the templates leave free (scrolls and the Cube sit in 8–9). */
const FREE_COLUMNS = 8;
const INVENTORY_ROWS = 4;

/** A stable non-zero 32-bit fingerprint per seed, class and item. */
function fingerprint(seed: number, classIndex: number, item: number): number {
  let h = Math.imul(seed ^ 0x6b72616d, 0x9e3779b1) ^ Math.imul(classIndex + 1, 0x85ebca6b) ^ Math.imul(item + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) || 1;
}

export interface OpenActsFiles {
  /** quests.json with the hint (or neutral) lines; only with the shuffle or questLines. */
  questsJson?: string;
  /** vo.json with the NPC subtitles that named vanilla spots rewritten; only with the shuffle or dialogue. */
  voJson?: string;
  /** quest-shuffle.json for the mod folder; only with the shuffle and spoiler on. */
  spoilerJson?: string;
  /** File name → patched starter character; only when acts start open. */
  starterSaves?: Map<string, Buffer>;
  starterReadme?: string;
  /** "Install starter characters.cmd" for the mod folder; with the starter saves. */
  installScript?: string;
}

/** Who a boss spot holds after the named monster shuffle; undefined when it didn't change. */
function bossName(names: ReadonlyMap<string, string> | undefined, location: string): string | undefined {
  const spot = names && LOCATIONS.find(l => l.id === location);
  return spot?.kind === 'boss' && spot.superunique ? names?.get(spot.superunique) : undefined;
}

export function buildOpenActsFiles(input: OpenActsFilesInput): OpenActsFiles {
  const { settings, shuffle } = input;
  const files: OpenActsFiles = {};

  if (shuffle || input.questLines) {
    const raw = fs.readFileSync(path.join(input.dataDir, 'local', 'strings', 'quests.json'), 'utf-8');
    const entries = JSON.parse(raw.replace(/^﻿/, '')) as QuestString[];
    if (input.questLines) applyHints(entries, input.questLines);
    if (input.book) applyHints(entries, bookQuestLines(input.book, settings.hints));
    if (shuffle) applyHints(entries, settings.hints ? hintStrings(shuffle.manifest) : neutralStrings(input.startWithCube, new Set(shuffle.placements.values())));
    // Same layout as the game's file: BOM, CRLF, 2-space indent.
    files.questsJson = '﻿' + JSON.stringify(entries, null, 2).replace(/\n/g, '\r\n');
  }

  if (shuffle || Object.keys(input.dialogue ?? {}).length) {
    // NPC subtitles that named the vanilla spots (the voices stay vanilla).
    const voRaw = fs.readFileSync(path.join(input.dataDir, 'local', 'strings', 'vo.json'), 'utf-8');
    const vo = JSON.parse(voRaw.replace(/^﻿/, '')) as QuestString[];
    const lines = {
      ...(shuffle ? dialogueStrings(settings.hints ? shuffle.manifest : null, new Set(shuffle.placements.values()), settings.pool) : {}),
      ...(input.book ? bookDialogue(input.book, settings.hints) : {}),
      ...input.dialogue,
    };
    if (input.cainRoad) for (const key of CAIN_GOSSIP_KEYS) if (lines[key]) lines[key] += ` ${input.cainRoad}`;
    applyDialogue(vo, lines);
    files.voJson = '﻿' + JSON.stringify(vo, null, 2).replace(/\n/g, '\r\n');
    if (shuffle && settings.spoiler) {
      files.spoilerJson = JSON.stringify({
        seed: input.seed,
        openActs: settings.acts,
        bossesHoldItems: settings.bosses,
        startWithCube: input.startWithCube,
        ...(settings.pool && settings.pool > 1 ? { poolVersion: settings.pool } : {}),
        playthrough: [
          ...shuffle.manifest,
          ...(input.book ? [{ sphere: input.book.sphere, itemName: BOOK.name, key: false, act: input.book.location.act, location: input.book.location.id, locationName: input.book.location.name }] : []),
        ].map(m => ({
          sphere: m.sphere, item: m.itemName, key: m.key, act: m.act, location: bossName(input.bossNames, m.location) ?? m.locationName,
        })),
      }, null, 2);
    }
  }

  if (settings.acts.length) {
    const classCol = input.charstats.headers.indexOf('class');
    const startCol = input.charstats.headers.indexOf('StartSkill');
    if (classCol < 0 || startCol < 0) throw new Error('open-acts: charstats.txt has no class/StartSkill column');
    const classes = input.raceClassCode
      ? CLASS_DEFS.filter(d => d.code === input.raceClassCode)
      : CLASS_DEFS;
    const saves = new Map<string, Buffer>();
    const extra = input.starterItems ?? [];
    if (extra.length > FREE_COLUMNS * INVENTORY_ROWS) throw new Error(`open-acts: ${extra.length} starter items do not fit`);
    for (const [classIndex, def] of classes.entries()) {
      const template = path.join(input.dataDir, 'starter-saves', `${def.name.toLowerCase()}${input.startWithCube ? '-cube' : ''}.d2s`);
      const row = input.charstats.rows.find(r => r[classCol] === def.name);
      if (!row) throw new Error(`open-acts: charstats.txt has no ${def.name}`);
      const slot = startSkillSlot(input.skills.headers, input.skills.rows, def.charclass, row[startCol]);
      // The file name must match the name inside the save.
      const name = starterName(settings.name, def.name, classes.length === 1);
      saves.set(`${name}.d2s`, patchStarterSave(fs.readFileSync(template), {
        name, startSkillSlot: slot, openActs: settings.acts, hardcore: settings.hardcore,
        rescueCain: input.rescueCain,
        items: extra.map((item, i) => ({
          ...item, x: i % FREE_COLUMNS, y: Math.floor(i / FREE_COLUMNS), fingerprint: fingerprint(input.seed, classIndex, i),
        })),
      }));
    }
    files.starterSaves = saves;
    const script = starterInstallScript(input.savepath);
    if (script) files.installScript = script;
    const opened = openActsLabel(settings.acts);
    files.starterReadme = [
      'D2R Randomizer - Open Acts starter characters',
      '',
      `These level-1 ${settings.hardcore ? 'HARDCORE ' : ''}characters start with ${opened} already open`,
      '(waypoint and quest tabs), in Normal, Nightmare and Hell.',
      'They are built for this seed: load them only with this mod.',
      ...(settings.hardcore ? ['Hardcore: a character that dies stays dead. Keep a backup copy of these files.'] : []),
      '',
      ...(script ? [
        `To install, double-click "${INSTALL_SCRIPT_NAME}" in the mod folder (one level up`,
        'from this one). It copies these characters into your save folder and never replaces',
        'a character that is already there. If Windows asks whether to run it, choose Run.',
        '',
        'Or copy them yourself: put the .d2s files from this folder in',
      ] : ['To install, copy the .d2s files from this folder to:']),
      `  %USERPROFILE%\\Saved Games\\Diablo II Resurrected\\mods\\${input.savepath}\\`,
      '',
      `Create the "${input.savepath}" folder if it does not exist yet (or launch the mod once).`,
      'Then start the mod and pick the character from the list.',
      '',
      'PLAY ONE OF THESE CHARACTERS. A character you create yourself in this mod starts with',
      'only Act I open.',
      ...(shuffle && settings.acts.includes(3) ? [
        'The quest items are shuffled on the assumption that these acts are open, so such a',
        'character will usually get stuck before Duriel: the items it needs can be in Act III.',
      ] : []),
      '',
    ].join('\r\n');
  }
  return files;
}
