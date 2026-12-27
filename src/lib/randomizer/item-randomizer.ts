/**
 * Item property randomizer: rerolls the stats on unique items, set items, set bonuses and
 * runewords.
 *
 * The approach follows d2modgen's item randomizer (github.com/mapron/d2modgen, BSL-1.0):
 * every property line in the vanilla tables goes into a pool keyed by the kind of item it
 * sits on (weapon, armor, ring, ...) and that item's level band (1–19, 20–39, ...). Each
 * item then draws its new lines from the pool for its own kind and band, so a level-20
 * ring gets lines that some level-20 ring, amulet or set piece really had, with the same
 * value ranges.
 *
 * With `matchStrength` each line is also swapped only for one of similar strength
 * (item-line-strength.ts), so a small bonus never becomes the best line of a strong item,
 * a strong one is not thrown away for nothing, and a drawback stays a drawback.
 *
 * Skill lines (+N to a skill, chance to cast, charges, auras, oskills) are drawn with their
 * VANILLA skill references. This step runs before the skill remap in item-skills-writer.ts,
 * which then translates every one of them into the shuffled skill rows exactly as it does
 * for vanilla items. That is the part d2modgen cannot do: its skill lines point at whatever
 * skill a seed moved into the row.
 *
 * Class items stay class items. An item belongs to a class through its base (orbs, pelts,
 * staves, ...), its own vanilla class bonuses (the Enlightenment runeword) or its set (Tal
 * Rasha's). Its vanilla class bonuses are never rerolled away, and every class bonus on it,
 * kept or drawn, is for that class: "+N to <class> Skill Levels", one of the class's three
 * trees, or a skill this seed put in the class's trees. Chance to cast, charges, auras and
 * oskills work for any class and are left alone.
 *
 * Uses its own RNG stream, so a seed's skill trees and every other pick are the same
 * whether or not items are randomized.
 */
import type { SeededRNG } from './seed';
import { ROW_TO_LEVEL } from './skill-placer';
import { lineStrength } from './item-line-strength';
import type { ItemRandoLevel } from '@/lib/item-rando';
import type { ClassCode, SkillEntry, SkillPlacement } from './types';

export type { ItemRandoLevel };

interface Table { headers: string[]; rows: string[][] }

export interface ItemRandoTables {
  uniqueitems: Table;
  setitems: Table;
  sets: Table;
  runes: Table;
  armor: Table;
  weapons: Table;
  misc: Table;
  itemtypes: Table;
}

export interface ItemRandoReport {
  /** Items whose lines were considered (rows that have at least one line to reroll). */
  items: number;
  /** Property lines replaced. */
  rerolled: number;
  /** Property lines left in place on purpose (see FIXED_PROPS) or kept by the Partly setting. */
  kept: number;
  /**
   * "+N to <skill>" lines of class items, with the skill (skills.txt name) this seed put in
   * the class's trees. Already written to the tables; the skill remap that follows must not
   * move them again, so applyClassSkills writes them back afterwards.
   */
  classSkills: ClassSkillLine[];
}

export interface ClassSkillLine {
  table: 'uniqueitems' | 'setitems' | 'sets' | 'runes';
  row: number;
  parCol: number;
  skill: string;
}

/** Vanilla skills (who owns a skill in vanilla) and where this seed placed each one. */
export interface ItemRandoSkills {
  vanilla: Iterable<SkillEntry>;
  placements: readonly SkillPlacement[];
}

/** The kind of item a line sits on; lines only move between items of the same kind. */
type Slot = 'weapon' | 'armor' | 'accessory' | 'ring' | 'amulet' | 'charm' | 'setbonus';

interface PropLine { code: string; par: string; min: string; max: string }

interface PoolEntry extends PropLine { bowOnly: boolean; band: number; strength: number; key: string }

/** One property slot in a table row: the four columns that hold a line. */
interface PropCols { code: number; par: number; min: number; max: number }

/**
 * Lines that stay where they are and never enter a pool. They describe the item itself
 * (sockets, ethereal, durability, quantity), only work on one specific item (Hellfire
 * Torch's random class skills, the Sunder charms, the RotW affix bundles, Eternity's
 * rebuild), or are commented-out entries the game ignores.
 */
const FIXED_PROPS: ReadonlySet<string> = new Set([
  'sock', 'ethereal', 'indestruct', 'dur', 'rep-dur', 'rep-quant', 'stack',
  'randclassskill', 'skilltab-war', 'state', 'fade', 'eternity-update', 'charge-noconsume',
  'roguesbow-affix1', 'skill-rand', 'magdam-rand', 'reanimate',
]);
const isFixed = (code: string): boolean =>
  FIXED_PROPS.has(code) || code.startsWith('*') || /-Affix\d+$/i.test(code) || code.startsWith('pierce-immunity-');

/** Lines that only do anything on bows and crossbows. */
const BOW_ONLY: ReadonlySet<string> = new Set(['explosivearrow', 'magicarrow']);

/** At most one of each of these per item (a second aura or state does nothing). */
const ONE_PER_ITEM: ReadonlySet<string> = new Set(['aura']);

const MAX_BAND = 4;
const bandOf = (level: number): number => Math.max(0, Math.min(MAX_BAND, Math.floor(level / 20)));

/** A pool for one slot and band should offer at least this many lines before it borrows. */
const MIN_POOL = 12;

/** Strength matching: a new line is at most this much stronger than the one it replaces... */
export const MAX_STRONGER = 1.5;
/** ...or this many points stronger, so the weakest lines still have something to become. */
export const MAX_STRONGER_POINTS = 2;
/** The lowest share of the old line's strength to accept, relaxed in steps while choices are few. */
const MIN_SHARES = [0.7, 0.5, 0.3];
/** Different stats a line should have to choose from before the search stops widening. */
const MIN_CHOICES = 8;

/** Random item stats match strength on the Generate page and in challenges from this one on. */
export const MATCH_STRENGTH_FROM_CHALLENGE = 19;

/**
 * Whether a mod's rerolled lines are matched by strength. Challenge 18 launched without it,
 * and an Archipelago room keeps the items it was made with for as long as it runs.
 */
export function matchesItemStrength(weekNumber: number, archipelago = false): boolean {
  if (archipelago) return false;
  return weekNumber === 0 || weekNumber >= MATCH_STRENGTH_FROM_CHALLENGE;
}

/** The strongest line that may replace one of strength `s` (both positive). */
export const strengthCap = (s: number): number => Math.max(s * MAX_STRONGER, s + MAX_STRONGER_POINTS);

function col(t: Table, name: string): number {
  return t.headers.indexOf(name);
}

/** Every property slot in a table whose columns follow `code/par/min/max` naming. */
function propCols(t: Table, names: [string, string, string, string][]): PropCols[] {
  const out: PropCols[] = [];
  for (const [c, p, mi, ma] of names) {
    const cols = { code: col(t, c), par: col(t, p), min: col(t, mi), max: col(t, ma) };
    if (cols.code !== -1 && cols.par !== -1 && cols.min !== -1 && cols.max !== -1) out.push(cols);
  }
  return out;
}

const range = (n: number, from = 1) => Array.from({ length: n }, (_, i) => i + from);

export const UNIQUE_PROP_NAMES = range(12).map(i => [`prop${i}`, `par${i}`, `min${i}`, `max${i}`] as [string, string, string, string]);
export const SETITEM_PROP_NAMES = range(9).map(i => [`prop${i}`, `par${i}`, `min${i}`, `max${i}`] as [string, string, string, string]);
export const SETITEM_APROP_NAMES = range(5).flatMap(i => (['a', 'b'] as const).map(s =>
  [`aprop${i}${s}`, `apar${i}${s}`, `amin${i}${s}`, `amax${i}${s}`] as [string, string, string, string]));
export const SET_PARTIAL_NAMES = range(4, 2).flatMap(i => (['a', 'b'] as const).map(s =>
  [`PCode${i}${s}`, `PParam${i}${s}`, `PMin${i}${s}`, `PMax${i}${s}`] as [string, string, string, string]));
export const SET_FULL_NAMES = range(8).map(i => [`FCode${i}`, `FParam${i}`, `FMin${i}`, `FMax${i}`] as [string, string, string, string]);
export const RUNEWORD_PROP_NAMES = range(7).map(i => [`T1Code${i}`, `T1Param${i}`, `T1Min${i}`, `T1Max${i}`] as [string, string, string, string]);

/** skilltab params are grouped by three in this order (properties.txt: Class Skill Tab ID). */
const TAB_CLASSES: readonly ClassCode[] = ['ama', 'sor', 'nec', 'pal', 'bar', 'dru', 'ass', 'war'];
const CLASS_CODES: ReadonlySet<string> = new Set(TAB_CLASSES);

/** "+N to <class> Skill Levels", "+N to <tree> Skills" or "+N to <skill> (<class> Only)". */
const isClassLine = (code: string): boolean => CLASS_CODES.has(code) || code === 'skilltab' || code === 'skill';

/**
 * Item types any class can equip whose vanilla skill bonuses (itemtypes.txt StaffMods) make
 * them one class's item. Knives are left out: their Warlock StaffMods are new in 3.x, and
 * daggers were never a class item.
 */
const STAFFMOD_TYPES: ReadonlySet<string> = new Set(['staf', 'wand', 'scep']);

/** The one class in the list, or undefined if there are none or several. */
function onlyClass(classes: Iterable<ClassCode | undefined>): ClassCode | undefined {
  const set = new Set<ClassCode>();
  for (const c of classes) if (c !== undefined) set.add(c);
  return set.size === 1 ? [...set][0] : undefined;
}

/** A type closure -> the class its base belongs to (Sorceress for orbs and staves). */
function buildBaseClassResolver(t: ItemRandoTables): (types: Set<string>) => ClassCode | undefined {
  const code = col(t.itemtypes, 'Code');
  const cls = col(t.itemtypes, 'Class');
  const staff = col(t.itemtypes, 'StaffMods');
  const byType = new Map<string, ClassCode>();
  for (const r of t.itemtypes.rows) {
    const owner = r[cls] || (STAFFMOD_TYPES.has(r[code]) ? r[staff] : '');
    if (r[code] && CLASS_CODES.has(owner)) byType.set(r[code], owner as ClassCode);
  }
  return types => onlyClass([...types].map(ty => byType.get(ty)));
}

/** Item code -> its type codes plus every type they are equivalent to (itemtypes.txt). */
function buildTypeResolver(t: ItemRandoTables): (itemCode: string) => Set<string> {
  const equiv = new Map<string, string[]>();
  {
    const code = col(t.itemtypes, 'Code');
    const e1 = col(t.itemtypes, 'Equiv1');
    const e2 = col(t.itemtypes, 'Equiv2');
    for (const r of t.itemtypes.rows) {
      if (r[code]) equiv.set(r[code], [r[e1], r[e2]].filter(Boolean));
    }
  }
  const baseTypes = new Map<string, string[]>();
  for (const table of [t.armor, t.weapons, t.misc]) {
    const code = col(table, 'code');
    const type = col(table, 'type');
    const type2 = col(table, 'type2');
    for (const r of table.rows) {
      if (r[code]) baseTypes.set(r[code], [r[type], r[type2]].filter(Boolean));
    }
  }
  const cache = new Map<string, Set<string>>();
  const closure = (types: string[]): Set<string> => {
    const seen = new Set<string>();
    const stack = [...types];
    while (stack.length) {
      const ty = stack.pop()!;
      if (seen.has(ty)) continue;
      seen.add(ty);
      stack.push(...(equiv.get(ty) ?? []));
    }
    return seen;
  };
  return (itemCode: string) => {
    let hit = cache.get(itemCode);
    if (!hit) {
      // Runewords and the like name an item TYPE rather than a base item.
      hit = closure(baseTypes.get(itemCode) ?? [itemCode]);
      cache.set(itemCode, hit);
    }
    return hit;
  };
}

function slotOf(types: Set<string>): Slot | null {
  if (types.has('weap')) return 'weapon';
  if (types.has('ring')) return 'ring';
  if (types.has('amul')) return 'amulet';
  if (types.has('char') || types.has('jewl')) return 'charm';
  if (types.has('glov') || types.has('boot') || types.has('belt')) return 'accessory';
  if (types.has('tors') || types.has('helm') || types.has('shld')) return 'armor';
  return null;
}

/** An item to reroll: where its lines live and which pool it draws from. */
interface Target {
  row: string[];
  cols: PropCols[];
  slot: Slot;
  band: number;
  bow: boolean;
  /** The class the item belongs to, if any. */
  cls: ClassCode | undefined;
  table: ClassSkillLine['table'];
  rowIndex: number;
}

function readLine(row: string[], c: PropCols): PropLine {
  return { code: row[c.code] ?? '', par: row[c.par] ?? '', min: row[c.min] ?? '', max: row[c.max] ?? '' };
}

function writeLine(row: string[], c: PropCols, line: PropLine): void {
  row[c.code] = line.code;
  row[c.par] = line.par;
  row[c.min] = line.min;
  row[c.max] = line.max;
}

// A class-skills line ignores its param (some vanilla rows hold a stray 0 or note there).
const lineKey = (l: PropLine) => `${l.code}\u0000${CLASS_CODES.has(l.code) ? '' : l.par}`;

/**
 * Collect every rerollable item from the four tables, then reroll each one in table
 * order. Mutates the unique, set item, set and runeword rows in place.
 */
export function randomizeItemProperties(
  tables: ItemRandoTables,
  level: ItemRandoLevel,
  rng: SeededRNG,
  skills: ItemRandoSkills,
  matchStrength = false,
): ItemRandoReport {
  const report: ItemRandoReport = { items: 0, rerolled: 0, kept: 0, classSkills: [] };
  if (level === 0) return report;

  const typesOf = buildTypeResolver(tables);
  const baseClassOf = buildBaseClassResolver(tables);
  const targets: Target[] = [];

  // Vanilla skills by row index and by name, since lines name them either way.
  const vanillaSkill = new Map<string, SkillEntry>();
  for (const s of skills.vanilla) {
    vanillaSkill.set(String(s.id), s);
    vanillaSkill.set(s.skill.toLowerCase(), s);
  }
  const skillOf = (par: string) => vanillaSkill.get(par.trim().toLowerCase());
  const strengthOf = (l: PropLine) => lineStrength(l, par => skillOf(par)?.skill ?? par) ?? 0;
  const classSkills = new Map<ClassCode, SkillPlacement[]>();
  for (const p of skills.placements) {
    (classSkills.get(p.targetClass) ?? classSkills.set(p.targetClass, []).get(p.targetClass)!).push(p);
  }

  /** The class a vanilla class bonus is for. */
  const lineClass = (l: PropLine): ClassCode | undefined => {
    if (CLASS_CODES.has(l.code)) return l.code as ClassCode;
    if (l.code === 'skilltab') return TAB_CLASSES[Math.floor(Number(l.par) / 3)];
    if (l.code !== 'skill') return undefined;
    const cls = skillOf(l.par)?.charclass;
    return cls && CLASS_CODES.has(cls) ? cls as ClassCode : undefined;
  };
  const rowClasses = (row: string[], cols: PropCols[]) => cols.map(c => lineClass(readLine(row, c)));
  /** A class the seed shuffles (a base-game mod has no Warlock). */
  const playable = (cls: ClassCode | undefined) => (cls && classSkills.has(cls) ? cls : undefined);

  const enabled = (t: Table, r: string[]) => {
    const disabled = col(t, 'disabled');
    return disabled === -1 || r[disabled] !== '1';
  };

  // Unique items.
  {
    const t = tables.uniqueitems;
    const code = col(t, 'code');
    const lvl = col(t, 'lvl');
    const cols = propCols(t, UNIQUE_PROP_NAMES);
    for (const [rowIndex, r] of t.rows.entries()) {
      if (!r[code] || !enabled(t, r)) continue;
      const types = typesOf(r[code]);
      const slot = slotOf(types);
      if (!slot) continue;
      targets.push({
        row: r, cols, slot, band: bandOf(Number(r[lvl]) || 0), bow: types.has('miss') && !types.has('thro'),
        cls: playable(baseClassOf(types) ?? onlyClass(rowClasses(r, cols))), table: 'uniqueitems', rowIndex,
      });
    }
  }

  // Set items: their own (blue) lines and their partial set (green) lines both draw from
  // the item's slot. A set's level is its highest piece's level.
  const setLevels = new Map<string, number>();
  // The class a set is for: the one class named by its bonuses, its pieces' bonuses and its
  // class-only pieces.
  const setClasses = new Map<string, (ClassCode | undefined)[]>();
  const addSetClasses = (set: string, classes: (ClassCode | undefined)[]) =>
    (setClasses.get(set) ?? setClasses.set(set, []).get(set)!).push(...classes);
  {
    const t = tables.sets;
    const index = col(t, 'index');
    const cols = [...propCols(t, SET_PARTIAL_NAMES), ...propCols(t, SET_FULL_NAMES)];
    for (const r of t.rows) if (r[index]) addSetClasses(r[index], rowClasses(r, cols));
  }
  {
    const t = tables.setitems;
    const item = col(t, 'item');
    const set = col(t, 'set');
    const cols = [...propCols(t, SETITEM_PROP_NAMES), ...propCols(t, SETITEM_APROP_NAMES)];
    for (const r of t.rows) {
      if (!r[item] || !r[set] || !enabled(t, r)) continue;
      addSetClasses(r[set], [baseClassOf(typesOf(r[item])), ...rowClasses(r, cols)]);
    }
  }
  const setClass = (set: string) => onlyClass(setClasses.get(set) ?? []);
  {
    const t = tables.setitems;
    const item = col(t, 'item');
    const set = col(t, 'set');
    const lvl = col(t, 'lvl');
    const own = propCols(t, SETITEM_PROP_NAMES);
    const green = propCols(t, SETITEM_APROP_NAMES);
    for (const [rowIndex, r] of t.rows.entries()) {
      if (!r[item] || !enabled(t, r)) continue;
      const level = Number(r[lvl]) || 0;
      if (r[set]) setLevels.set(r[set], Math.max(setLevels.get(r[set]) ?? 0, level));
      const types = typesOf(r[item]);
      const slot = slotOf(types);
      if (!slot) continue;
      const bow = types.has('miss') && !types.has('thro');
      const cls = playable(baseClassOf(types) ?? onlyClass(rowClasses(r, [...own, ...green])) ?? setClass(r[set]));
      targets.push({ row: r, cols: own, slot, band: bandOf(level), bow, cls, table: 'setitems', rowIndex });
      targets.push({ row: r, cols: green, slot, band: bandOf(level), bow, cls, table: 'setitems', rowIndex });
    }
  }

  // Whole-set bonuses (partial and full) draw from their own pool: they apply to the
  // character, not to one piece, so any line any set grants is fair game.
  {
    const t = tables.sets;
    const index = col(t, 'index');
    const cols = [...propCols(t, SET_PARTIAL_NAMES), ...propCols(t, SET_FULL_NAMES)];
    for (const [rowIndex, r] of t.rows.entries()) {
      if (!r[index] || !setLevels.has(r[index])) continue;
      targets.push({
        row: r, cols, slot: 'setbonus', band: bandOf(setLevels.get(r[index])!), bow: false,
        cls: playable(setClass(r[index])), table: 'sets', rowIndex,
      });
    }
  }

  // Runewords: the slot comes from the first allowed item type, the level from the
  // highest rune (misc.txt), which is when the runeword becomes makeable.
  {
    const t = tables.runes;
    const complete = col(t, 'complete');
    const itype1 = col(t, 'itype1');
    const itypes = range(6).map(i => col(t, `itype${i}`)).filter(c => c !== -1);
    const runeCols = range(6).map(i => col(t, `Rune${i}`)).filter(c => c !== -1);
    const miscCode = col(tables.misc, 'code');
    const miscLevel = col(tables.misc, 'level');
    const runeLevel = new Map(tables.misc.rows.map(r => [r[miscCode], Number(r[miscLevel]) || 0]));
    const cols = propCols(t, RUNEWORD_PROP_NAMES);
    for (const [rowIndex, r] of t.rows.entries()) {
      if (r[complete] !== '1' || !r[itype1]) continue;
      const types = typesOf(r[itype1]);
      const slot = slotOf(types);
      if (!slot) continue;
      const level = Math.max(0, ...runeCols.map(c => runeLevel.get(r[c]) ?? 0));
      // A class's runeword only if every base it goes in is that class's (Leaf, not Heart of the Oak).
      const bases = itypes.map(c => r[c]).filter(Boolean).map(ty => baseClassOf(typesOf(ty)));
      const baseClass = bases.includes(undefined) ? undefined : onlyClass(bases);
      targets.push({
        row: r, cols, slot, band: bandOf(level), bow: types.has('miss') && !types.has('thro'),
        cls: playable(baseClass ?? onlyClass(rowClasses(r, cols))), table: 'runes', rowIndex,
      });
    }
  }

  // Pools, built from the vanilla lines before anything is rewritten.
  const pools = new Map<string, PoolEntry[]>();
  const poolKey = (slot: Slot, band: number) => `${slot}:${band}`;
  for (const tg of targets) {
    for (const c of tg.cols) {
      const line = readLine(tg.row, c);
      if (!line.code || isFixed(line.code)) continue;
      const key = poolKey(tg.slot, tg.band);
      (pools.get(key) ?? pools.set(key, []).get(key)!).push({
        ...line, bowOnly: BOW_ONLY.has(line.code), band: tg.band, strength: strengthOf(line), key: lineKey(line),
      });
    }
  }

  // A thin pool borrows from the nearest bands of the same slot, nearest first.
  const resolved = new Map<string, PoolEntry[]>();
  const poolFor = (slot: Slot, band: number): PoolEntry[] => {
    const key = poolKey(slot, band);
    const hit = resolved.get(key);
    if (hit) return hit;
    const out = [...(pools.get(key) ?? [])];
    for (let d = 1; out.length < MIN_POOL && d <= MAX_BAND; d++) {
      for (const b of [band - d, band + d]) {
        if (b >= 0 && b <= MAX_BAND) out.push(...(pools.get(poolKey(slot, b)) ?? []));
      }
    }
    resolved.set(key, out);
    return out;
  };

  const slotPools = new Map<Slot, PoolEntry[]>();
  for (const [key, entries] of pools) {
    const slot = key.slice(0, key.indexOf(':')) as Slot;
    (slotPools.get(slot) ?? slotPools.set(slot, []).get(slot)!).push(...entries);
  }
  /**
   * The lines that may replace `line`: the same kind of item, a similar strength, from the
   * item's own level band if that offers enough different stats. If not, the search widens
   * to lower bands, then to weaker lines. It never goes above the strength cap, and only looks
   * a band up when the item's band and those below hold almost nothing. Drawbacks only become
   * drawbacks, no worse than the cap.
   */
  const matching = (line: PropLine, tg: Target): PoolEntry[] => {
    const old = strengthOf(line);
    const size = Math.abs(old);
    const enough = (list: PoolEntry[]) => new Set(list.map(e => e.code)).size >= MIN_CHOICES;
    const cap = strengthCap(size);
    const key = lineKey(line);
    const upTo = (band: number) => (slotPools.get(tg.slot) ?? []).filter(e =>
      e.band <= band && Math.abs(e.strength) <= cap && (old < 0) === (e.strength < 0)
      && (tg.bow || !e.bowOnly) && e.key !== key);
    let usable = upTo(tg.band);
    if (!enough(usable)) usable = upTo(tg.band + 1);
    for (const share of MIN_SHARES) {
      for (const reach of [0, 1, MAX_BAND]) {
        const list = usable.filter(e => Math.abs(e.strength) >= size * share && Math.abs(e.band - tg.band) <= reach);
        if (enough(list)) return list;
      }
    }
    // Hardly anything is this strong: the closest lines there are.
    const closest: PoolEntry[] = [];
    for (const e of [...usable].sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength))) {
      closest.push(e);
      if (enough(closest)) break;
    }
    return closest;
  };

  const keepChance = level === 1 ? 0.5 : 0;

  /** A random entry of a list, or undefined if it is empty. */
  const pickOne = <T>(list: T[]): T | undefined => (list.length ? list[rng.randInt(0, list.length - 1)] : undefined);
  /**
   * Turn a class bonus into one for `cls`, with the same value range: the class's skills, one
   * of its trees, or a skill of its shuffled trees (from the row the vanilla skill unlocks in,
   * while that row has one left). Undefined if the item already has them all.
   */
  const forClass = (l: PropLine, cls: ClassCode, taken: Set<string>): PropLine | undefined => {
    const free = (line: PropLine) => !taken.has(lineKey(line));
    if (CLASS_CODES.has(l.code)) {
      const own = { ...l, code: cls, par: '' };
      return free(own) ? own : undefined;
    }
    if (l.code === 'skilltab') {
      const first = TAB_CLASSES.indexOf(cls) * 3;
      return pickOne([0, 1, 2].map(i => ({ ...l, par: String(first + i) })).filter(free));
    }
    const all = (classSkills.get(cls) ?? []).map(p => ({ level: ROW_TO_LEVEL[p.row], line: { ...l, par: p.skill.skill } }))
      .filter(s => free(s.line));
    const reqlevel = skillOf(l.par)?.reqlevel;
    const sameRow = all.filter(s => s.level === reqlevel);
    return pickOne(sameRow.length ? sameRow : all)?.line;
  };

  for (const tg of targets) {
    const lines = tg.cols.map(c => readLine(tg.row, c));
    const rerollable = lines.map(l => !!l.code && !isFixed(l.code));
    if (!rerollable.some(Boolean)) continue;
    report.items++;

    const bandPool = matchStrength ? [] : poolFor(tg.slot, tg.band).filter(e => tg.bow || !e.bowOnly);
    // Decide which lines go first, so the lines an item keeps are known before any draw
    // and a draw never duplicates one of them.
    const { cls } = tg;
    const classLine = lines.map((l, i) => !!cls && rerollable[i] && isClassLine(l.code));
    const replace = lines.map((l, i) => rerollable[i] && rng.next() >= keepChance && !classLine[i]);
    const taken = new Set<string>();
    const takenCodes = new Set<string>();
    lines.forEach((l, i) => {
      if (l.code && !replace[i] && !classLine[i]) {
        taken.add(lineKey(l));
        takenCodes.add(l.code);
        if (rerollable[i]) report.kept++;
      }
    });

    const write = (i: number, line: PropLine) => {
      writeLine(tg.row, tg.cols[i], line);
      taken.add(lineKey(line));
      takenCodes.add(line.code);
      if (cls && line.code === 'skill') {
        report.classSkills.push({ table: tg.table, row: tg.rowIndex, parCol: tg.cols[i].par, skill: line.par });
      }
    };

    // A class item's own class bonuses stay, for its class and the seed's trees.
    lines.forEach((l, i) => {
      if (!classLine[i]) return;
      // A set can name its class twice (a partial and a full bonus): both stay.
      const own = forClass(l, cls!, taken) ?? (CLASS_CODES.has(l.code) ? { ...l, code: cls!, par: '' } : l);
      write(i, own);
      if (own.code === l.code && own.par === l.par) report.kept++;
      else report.rerolled++;
    });

    lines.forEach((line, i) => {
      if (!replace[i]) return;
      const pool = matchStrength ? matching(line, tg) : bandPool;
      // A line still waiting its turn may find no match and stay, so don't draw its stat.
      const waiting = new Set(matchStrength ? lines.filter((_, j) => j > i && replace[j]).map(lineKey) : []);
      // A few attempts at a line the item does not already have; otherwise leave the
      // vanilla line, which is always valid on this item.
      for (let attempt = 0; attempt < 8 && pool.length; attempt++) {
        const drawn = pool[rng.randInt(0, pool.length - 1)];
        const pick = cls && isClassLine(drawn.code) ? forClass(drawn, cls, taken) : drawn;
        if (!pick || taken.has(lineKey(pick)) || waiting.has(lineKey(pick))) continue;
        if (ONE_PER_ITEM.has(pick.code) && takenCodes.has(pick.code)) continue;
        write(i, pick);
        report.rerolled++;
        return;
      }
      taken.add(lineKey(lines[i]));
      takenCodes.add(lines[i].code);
      report.kept++;
    });
  }

  return report;
}

/**
 * Write the class items' skills back after the skill remap (item-skills-writer.ts), which
 * position-remaps `skill` lines of class-only bases. The lines name skills, which the game
 * resolves wherever the shuffle put their row.
 */
export function applyClassSkills(
  tables: Pick<ItemRandoTables, 'uniqueitems' | 'setitems' | 'sets' | 'runes'>,
  lines: readonly ClassSkillLine[],
): void {
  for (const l of lines) tables[l.table].rows[l.row][l.parCol] = l.skill;
}
