import fs from 'fs';
import path from 'path';
import { isSwingJab } from './skills-writer';
import type { ClassCode } from './types';

/**
 * HD animations that the game looks up by skills.txt row.
 *
 * Every HD character model has a <model>_state_machine.json whose states pick a clip per
 * animation mode. A state for a sequence attack, a repeated attack (Zeal, Fend, Strafe) or a
 * shape-shift transformation also carries a `skillIndex`: the skills.txt row it belongs to.
 * The shuffle moves rows, so with the game's own files a moved skill still hits, but the
 * character (or the mercenary, or Duriel) plays no animation.
 *
 * This ships those files with every row reference moved to the seed's rows: a state follows
 * its skill to the new row, a row that borrows a skill's mechanics (a substitute, a
 * mercenary copy) gets a copy of that skill's states, and a skill on a class whose model has
 * no states for it gets stand-ins built from that class's own clips (STAND_INS).
 *
 * data/hd/character/{player,enemy} hold the game's files (build 95032): the eight classes,
 * and every monster model that has a state for a class skill's row.
 */
const CHARACTER_DIR = path.join(process.cwd(), 'data', 'hd', 'character');

const CLASS_MODELS: Readonly<Record<ClassCode, string>> = {
  ama: 'amazon', sor: 'sorceress', nec: 'necromancer', pal: 'paladin',
  bar: 'barbarian', dru: 'druid', ass: 'assassin', war: 'warlock',
};

/** Player modes: a sequence (SQ) and the ordinary first attack (A1). */
const SEQUENCE_MODE = 18;
const PLAYER_ATTACK_MODE = 7;
/** The same two modes on a monster model, which the wolf and bear forms are. */
const FORM_SEQUENCE_MODE = 14;
const FORM_ATTACK_MODE = 4;

const WEAPON_CLASSES = ['hth', 'bow', '1hs', '1ht', 'stf', '2hs', '2ht', 'xbw', '1js', '1jt', '1ss', '1st', 'ht1', 'ht2'];

interface AnimationState {
  name: string;
  _name?: string;
  stateId: number;
  modeId: number;
  /** A skills.txt row, or -1 for a mode's ordinary state. */
  skillIndex: number;
  stepIndex: number;
  loopCount: number;
  animationBindings: Record<string, string[]>;
}
interface TransitionGroup { name: string; from: number; settings: { name: string; to: number; crossfadeSeconds: number }[] }
interface StateMachine {
  animations: { name: string }[];
  states: AnimationState[];
  transitions: TransitionGroup[];
}

/** One row of the shipped skills.txt. */
export interface AnimatedRow {
  row: number;
  /** The vanilla row of the skill whose mechanics it runs; -1 when no state in the game's files fits it (SWING_JAB). */
  vanillaRow: number;
  /** That skill's name. */
  mechanics: string;
  /** The class whose tree it is in, or null (monster skills, mercenary copies). */
  classCode: ClassCode | null;
  anim: string;
}

/**
 * The shipped skills.txt as this module needs it. `mechanicsOf` is resolveMechanics' map and
 * `copyOf` maps an appended copy (Mercenary Jab) to the vanilla skill it copies.
 */
export function animatedRows(
  skills: { headers: string[]; rows: string[][] },
  vanillaNames: readonly string[],
  mechanicsOf: ReadonlyMap<string, string>,
  copyOf: ReadonlyMap<string, string>,
): AnimatedRow[] {
  const vanillaRow = new Map<string, number>();
  vanillaNames.forEach((name, i) => { if (!vanillaRow.has(name)) vanillaRow.set(name, i); });
  const animCol = skills.headers.indexOf('anim');
  const classCol = skills.headers.indexOf('charclass');
  return skills.rows.flatMap((r, row) => {
    const mechanics = copyOf.get(r[0]) ?? mechanicsOf.get(r[0]) ?? r[0];
    if (isSwingJab(skills.headers, r, mechanics)) {
      return [{ row, vanillaRow: -1, mechanics: SWING_JAB, classCode: (r[classCol] || null) as ClassCode | null, anim: 'A1' }];
    }
    const from = vanillaNames[row] === mechanics ? row : vanillaRow.get(mechanics);
    if (from === undefined) return []; // a row this mod added that no vanilla state is about
    return [{ row, vanillaRow: from, mechanics, classCode: (r[classCol] || null) as ClassCode | null, anim: r[animCol] ?? '' }];
  });
}

/** What AnimatedRow.mechanics calls a Jab that swings three times (skills-writer.ts). */
const SWING_JAB = 'Jab, three swings';

/** What a stand-in state plays: ordinary swings, a cast, a held cast, or running. */
type StandInClip = 'attack' | 'cast' | 'channel' | 'run';
interface StandInStep { clip: StandInClip; loop: boolean }
const once = (clip: StandInClip): StandInStep => ({ clip, loop: false });
const held = (clip: StandInClip): StandInStep => ({ clip, loop: true });

/**
 * States for a skill on a class whose model has none, one entry per step, in the shape of
 * the states its own class has. A sequence skill missing here gets one plain cast.
 */
const STAND_INS: Readonly<Record<string, readonly StandInStep[]>> = {
  [SWING_JAB]: [once('attack'), once('attack')],
  'Fend': [once('attack'), once('attack')],
  'Strafe': [once('attack'), once('attack')],
  'Zeal': [once('attack'), once('attack')],
  'Inferno': [once('cast'), held('channel')],
  'Arctic Blast': [once('cast'), held('channel')],
  'Bind Demon': [once('cast'), held('channel')],
  'Blade Fury': [once('cast'), held('channel')],
  'Charge': [held('run'), once('attack')],
  'Mirrored Blades': [once('attack'), once('attack')],
  // Locked to their class, but a substitute elsewhere can borrow them.
  'Double Throw': [once('attack')],
  'Leap': [once('cast'), once('cast'), once('cast')],
  'Leap Attack': [once('cast'), once('attack'), once('attack'), once('attack')],
  'Dragon Flight': [once('cast'), once('attack')],
  'Dragon Claw': [once('attack')],
  'Fists of Fire': [once('attack')],
  'Claws of Thunder': [once('attack')],
  'Blades of Ice': [once('attack')],
};

/**
 * Blending into a fast swing or shot has to be nearly instant, or it is over before the blend
 * is and the character holds the pose it had (running, for a Strafe on the move). These are
 * the game's own values: between the steps of Zeal on the Necromancer, and between the
 * Amazon's repeated Strafe shots and her ordinary states (standing, walking, running, attacks).
 */
const FAST_BLEND = 0.01;
const FAST_SWINGS: ReadonlySet<string> = new Set(['Zeal', 'Fend', 'Strafe', SWING_JAB]);
const FAST_BLEND_MODES: ReadonlySet<number> = new Set([1, 2, 3, 7, 8]);

/** Skills whose repeats play the row's sequence states although their anim column is A1. */
const REPEATED_ATTACKS: ReadonlySet<string> = new Set(['Zeal', 'Fend', 'Strafe', SWING_JAB]);

/**
 * Skills the game has states for on classes they are not native to, but only for the one or
 * two weapon types its own items grant them on (Zeal on a one-handed sword, Inferno on a
 * two-handed one). Their missing weapon types are filled in like a stand-in.
 */
const FILL_WEAPONS: ReadonlySet<string> = new Set(['Zeal', 'Inferno', 'Arctic Blast']);

/** The held sprays. Every class's model has clips for both, and they are interchangeable. */
const SPRAYS = ['Inferno', 'Arctic Blast'] as const;

/** Weapon types whose repeated swings alternate between both attack clips. */
const TWO_SWINGS: ReadonlySet<string> = new Set(['stf', '2hs', '2ht']);

/** The clips each step kind stands for on this model, by weapon type. */
function standInBindings(vanilla: StateMachine, sprayRows: readonly number[]): (clip: StandInClip) => Record<string, string[]> {
  const has = new Set(vanilla.animations.map(a => a.name));
  const channels = vanilla.states.filter(s => s.modeId === SEQUENCE_MODE && s.stepIndex === 1 && sprayRows.includes(s.skillIndex));
  const channel = (weapon: string) => channels.map(s => s.animationBindings[weapon]).find(clips => clips?.length);
  return clip => Object.fromEntries(WEAPON_CLASSES.flatMap(weapon => {
    const own = (...names: string[]) => names.map(n => `${weapon}_${n}`).filter(n => has.has(n));
    // One-handed repeats use the first swing only, as the game's own Zeal does on every class.
    let clips = clip === 'attack' ? own('attack1', ...(TWO_SWINGS.has(weapon) ? ['attack2'] : []))
      : own(clip === 'run' ? 'run' : 'cast');
    if (clips.length === 0 && clip === 'attack') clips = own('attack2'); // the Assassin's 1js, 1jt, 1ss, 1st
    if (clip === 'channel' && clips.length > 0) {
      // The weapon's own held clip, or the one for the nearest grip.
      const [grip, other] = ['stf', '2hs', '2ht'].includes(weapon) ? ['2hs', '1hs'] : ['1hs', '2hs'];
      clips = channel(weapon) ?? channel(grip) ?? channel(other) ?? clips;
    }
    return clips.length > 0 ? [[weapon, clips]] : [];
  }));
}

/** A state machine being edited: states come and go together with their transitions. */
class Editor {
  private nextId: number;
  constructor(readonly machine: StateMachine) {
    this.nextId = Math.max(...machine.states.map(s => s.stateId)) + 1;
  }

  /** Copies a state for a skills.txt row, reachable from and leading to the same states. */
  copy(source: AnimationState, row: number, change: Partial<AnimationState> = {}): number {
    const { states, transitions } = this.machine;
    const stateId = this.nextId++;
    const tag = `_row${row}_${stateId}`;
    states.push({
      ...source, ...change, stateId, skillIndex: row, name: source.name + tag,
      ...(source._name === undefined ? {} : { _name: source._name + tag }),
    });
    for (const group of transitions) {
      const to = group.settings.find(t => t.to === source.stateId);
      if (to) group.settings.push({ ...to, to: stateId, name: to.name + tag });
    }
    const from = transitions.find(g => g.from === source.stateId);
    if (from) transitions.push({ ...from, from: stateId, name: from.name + tag, settings: from.settings.map(t => ({ ...t, name: t.name + tag })) });
    return stateId;
  }

  /** A new state built on the model's ordinary first attack, which has no events or sounds. */
  add(attackMode: number, row: number, change: Partial<AnimationState>): number {
    const attack = this.machine.states.find(s => s.modeId === attackMode && s.skillIndex === -1);
    if (!attack) throw new Error(`No ordinary attack state (mode ${attackMode})`);
    return this.copy(attack, row, change);
  }

  /** Sets the blend times of a row's new steps, given in order. */
  blendSteps(steps: readonly number[], fast: boolean): void {
    const modeOf = new Map(this.machine.states.map(s => [s.stateId, s.skillIndex === -1 ? s.modeId : null]));
    const followUps = new Set(fast ? steps.slice(1) : []);
    const ordinary = (id: number) => FAST_BLEND_MODES.has(modeOf.get(id) ?? -1);
    for (const group of this.machine.transitions) for (const t of group.settings) {
      if (steps.includes(group.from) && steps.includes(t.to)) t.crossfadeSeconds = fast ? FAST_BLEND : 0.1;
      else if ((followUps.has(t.to) && ordinary(group.from)) || (followUps.has(group.from) && ordinary(t.to))) t.crossfadeSeconds = FAST_BLEND;
    }
  }

  remove(ids: ReadonlySet<number>): void {
    const m = this.machine;
    m.states = m.states.filter(s => !ids.has(s.stateId));
    m.transitions = m.transitions.filter(g => !ids.has(g.from))
      .map(g => ({ ...g, settings: g.settings.filter(t => !ids.has(t.to)) }));
  }
}

/** Moves every row reference in one model's states to the shipped rows running that skill. */
function moveRows(editor: Editor, rowsOf: ReadonlyMap<number, readonly number[]>): void {
  const removed = new Set<number>();
  for (const state of [...editor.machine.states]) {
    if (state.skillIndex < 0) continue;
    const rows = rowsOf.get(state.skillIndex);
    if (!rows) continue; // not in this mod's skills.txt (the Warlock's, in a base-game mod)
    if (rows.length === 0) removed.add(state.stateId); // left out this seed: its row runs another skill
    else {
      for (const row of rows.slice(1)) editor.copy(state, row);
      state.skillIndex = rows[0];
    }
  }
  if (removed.size > 0) editor.remove(removed);
}

/** States for the skills on this class that its model has none for, and missing weapon types. */
function addStandIns(editor: Editor, vanilla: StateMachine, rows: readonly AnimatedRow[], sprayRows: readonly number[]): void {
  const bindings = standInBindings(vanilla, sprayRows);
  const native = new Set(vanilla.states.filter(s => s.modeId === SEQUENCE_MODE).map(s => s.skillIndex));
  for (const r of rows) {
    const steps = STAND_INS[r.mechanics];
    if (!native.has(r.vanillaRow)) {
      if (r.anim !== 'SQ' && !REPEATED_ATTACKS.has(r.mechanics)) continue;
      editor.blendSteps((steps ?? [once('cast')]).map((step, stepIndex) => editor.add(PLAYER_ATTACK_MODE, r.row, {
        modeId: SEQUENCE_MODE, stepIndex, loopCount: step.loop ? 0 : 1, animationBindings: bindings(step.clip),
      })), FAST_SWINGS.has(r.mechanics));
    } else if (FILL_WEAPONS.has(r.mechanics)) {
      for (const state of editor.machine.states) {
        if (state.modeId !== SEQUENCE_MODE || state.skillIndex !== r.row) continue;
        const kept = Object.entries(state.animationBindings).filter(([, clips]) => clips.length > 0);
        state.animationBindings = { ...bindings(steps[state.stepIndex].clip), ...Object.fromEntries(kept) };
      }
    }
  }
}

/**
 * Zeal, Fend and the three-swing Jab also work in werewolf and werebear form when their class
 * has the form. Fury is the same attack, so they get the states the wolf has for Fury.
 */
function addFormAttacks(editor: Editor, rows: readonly AnimatedRow[]): void {
  for (const r of rows) {
    if (!r.classCode || !['Zeal', 'Fend', SWING_JAB].includes(r.mechanics)) continue;
    ['attack1', 'attack1', 'attack2'].forEach((clip, stepIndex) => editor.add(FORM_ATTACK_MODE, r.row, {
      modeId: FORM_SEQUENCE_MODE, stepIndex, animationBindings: { hth: [clip] },
    }));
  }
}

const vanillaText = new Map<string, string>();
function readMachine(relative: string): StateMachine {
  let text = vanillaText.get(relative);
  if (text === undefined) {
    text = fs.readFileSync(path.join(CHARACTER_DIR, relative), 'utf8').replace(/^\uFEFF/, '');
    vanillaText.set(relative, text);
  }
  return JSON.parse(text) as StateMachine;
}

/**
 * The state machine files for this seed, by path under data/.
 * `vanillaNames` is skills.txt's first column before the shuffle; `rows` is the shipped file.
 */
export function buildHdAnimations(vanillaNames: readonly string[], rows: readonly AnimatedRow[]): Map<string, Buffer> {
  const rowsOf = new Map<number, number[]>(vanillaNames.map((_, i) => [i, []]));
  for (const r of rows) rowsOf.get(r.vanillaRow)?.push(r.row);
  const sprayRows = SPRAYS.map(name => vanillaNames.indexOf(name));

  const files = new Map<string, Buffer>();
  const ship = (relative: string, machine: StateMachine) =>
    files.set(`hd/character/${relative}`, Buffer.from(JSON.stringify(machine), 'utf8'));

  for (const [code, model] of Object.entries(CLASS_MODELS)) {
    const relative = `player/${model}/${model}_state_machine.json`;
    const editor = new Editor(readMachine(relative));
    moveRows(editor, rowsOf);
    addStandIns(editor, readMachine(relative), rows.filter(r => r.classCode === code), sprayRows);
    ship(relative, editor.machine);
  }
  for (const model of fs.readdirSync(path.join(CHARACTER_DIR, 'enemy'))) {
    const relative = `enemy/${model}/${model}_state_machine.json`;
    const editor = new Editor(readMachine(relative));
    moveRows(editor, rowsOf);
    if (model === 'wolf' || model === 'bear') addFormAttacks(editor, rows);
    ship(relative, editor.machine);
  }
  return files;
}
