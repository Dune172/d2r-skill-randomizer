/**
 * Named monster shuffle: ordinary superuniques trade places across all five acts.
 *
 * Superuniques are placed by level presets through their row (hcIdx), so nothing is
 * placed anew. Each row keeps its key, hcIdx, placement and treasure classes and takes
 * another row's monster (class, name, modifiers, pack, colours): the reward belongs to the
 * place. Krampus Is Coming takes over slots the same way.
 *
 * Normal difficulty takes a superunique's level from its own monstats row, so a moved
 * monster is a copy balanced to the monster it replaces (balanceEnemy). Its pack is
 * whatever the row's minion1 names, or its own class when that is empty, so a shaman's
 * fallen are copied and relinked too.
 *
 * What stays put, and why:
 *  - quest monsters and fixed encounters: the game tells them apart by hcIdx or class
 *    (D2MOO D2GAME_SpawnSuperUnique), e.g. the Countess, the Council, the seal bosses;
 *  - Icehawk Riftwing, the only flier: fliers use another collision;
 *  - rows the game never places (Flamespike, Darkwing, Axe Dweller, ...).
 *
 * Run before the monstats passes (skill remap, substitute strip, players, experience), so
 * the copies go through all of them. Seen in game 2026-12-29: Pindleskin in the
 * Cold Plains (name, model, level). Large monsters, relinked packs and Hell: not yet.
 */
import { balanceEnemy } from './enemy-balance';
import { NAMED_MONSTER_SLOTS, type NamedMonsterSlot } from './named-slots';
import { createRNG } from './seed';

export { NAMED_MONSTER_SLOTS, type NamedMonsterSlot };

interface Table { headers: string[]; rows: string[][] }
type Row = Record<string, string>;

/** The columns that make up the monster. Everything else in the row belongs to the spot. */
const MONSTER_COLS = ['Name', 'Class', 'MonSound', 'Mod1', 'Mod2', 'Mod3', 'MinGrp', 'MaxGrp', 'Utrans', 'Utrans(N)', 'Utrans(H)'];

/** Skills that add no damage of their own, so monster level alone scales the monster. */
const LEVEL_SCALED_SKILLS = new Set([
  'SkeletonRaise', 'SerpentCharge', 'Jab', 'MonFrenzy', 'Self-resurrect', 'Charge', 'SpiderLay',
]);
const MISSILE_COLS = ['MissA1', 'MissA2', 'MissS1', 'MissS2', 'MissS3', 'MissS4', 'MissC', 'MissSQ'];
/** A caster may guard a spot at most this many levels below its own. */
export const CASTER_LEVEL_DROP = 3;
/** Largest pack before the Dark Wood's level, unless the spot already had more. */
const EARLY_LEVEL = 6;
const EARLY_PACK = 5;

const n = (v: string | undefined) => Number(v) || 0;

export interface NamedMonsterMove {
  slot: NamedMonsterSlot;
  /** The superuniques.txt key of the monster now there. */
  monster: string;
  /** Its name's string key (monsters.json). */
  nameKey: string;
  /** Its new monstats row, the row copied, and the row of the monster it replaced. */
  id: string;
  source: string;
  replaced: string;
  level: number;
}

export interface NamedMonsterShuffle {
  /** Every slot whose monster changed, in NAMED_MONSTER_SLOTS order. */
  moves: NamedMonsterMove[];
  /** New monstats ids (minions included) → the act they are now in. */
  destinationActs: Map<string, number>;
  /** New monstats ids → the row each was copied from. */
  copies: { id: string; source: string }[];
}

/** True when a monster deals damage its level doesn't scale (spells, corpse blasts). */
export function isCaster(monster: Row, missiles: ReadonlyMap<string, Row>): boolean {
  if (n(monster.deathDmg)) return true;
  for (let i = 1; i <= 8; i++) if (monster[`Skill${i}`] && !LEVEL_SCALED_SKILLS.has(monster[`Skill${i}`])) return true;
  return MISSILE_COLS.some(c => {
    if (!monster[c]) return false;
    const m = missiles.get(monster[c]);
    // Elemental type without an amount carries the monster's own attack damage.
    return !m || ['MinDamage', 'MaxDamage', 'EMin', 'EMax'].some(k => n(m[k]) > 0);
  });
}

/**
 * Shuffles the named monsters, editing `superuniques`, appending to `monstats` and adding
 * the new rows to `graphics` (monster id → HD token). `reserved` slots neither give up nor
 * take a monster (Krampus's, while that mutation is on).
 */
export function shuffleNamedMonsters(t: {
  seed: number;
  monstats: Table;
  monstats2: Table;
  missiles: Table;
  superuniques: Table;
  graphics: Record<string, string>;
  reserved?: ReadonlySet<string>;
  /** Casters' own levels where the entrance shuffle changed their row's (dungeon-levels.ts). */
  spellLevels?: ReadonlyMap<string, number>;
}): NamedMonsterShuffle {
  const records = (tb: Table) => tb.rows.map(r => Object.fromEntries(tb.headers.map((h, i) => [h, r[i] ?? ''])) as Row);
  const monsters = new Map(records(t.monstats).map(m => [m.Id, m]));
  const shapes = new Map(records(t.monstats2).map(m => [m.Id, m]));
  const missiles = new Map(records(t.missiles).map(m => [m.Missile, m]));
  const { headers: sh, rows: sr } = t.superuniques;
  const cols = MONSTER_COLS.map(c => {
    const i = sh.indexOf(c);
    if (i === -1) throw new Error(`named monsters: superuniques.txt has no ${c} column`);
    return i;
  });
  const keyCol = sh.indexOf('Superunique');

  const slots = NAMED_MONSTER_SLOTS.filter(s => !t.reserved?.has(s.superunique)).map(s => {
    const row = sr.find(r => r[keyCol] === s.superunique);
    if (!row) throw new Error(`named monsters: superunique ${s.superunique} not found`);
    const cells = cols.map(c => row[c]);
    const monster = monsters.get(cells[MONSTER_COLS.indexOf('Class')]);
    const shape = monster && shapes.get(monster.MonStatsEx);
    if (!monster || !shape) throw new Error(`named monsters: ${s.superunique}'s class not found`);
    return { slot: s, row, cells, monster, size: `${shape.SizeX}x${shape.SizeY}`, level: n(monster.Level), spellLevel: t.spellLevels?.get(s.superunique) ?? n(monster.Level), caster: isCaster(monster, missiles) };
  });
  const fits = (from: number, to: number) => slots[from].size === slots[to].size
    && (!slots[from].caster || slots[to].level >= slots[from].spellLevel - CASTER_LEVEL_DROP);

  // Random legal swaps from the vanilla order: every step is a valid shuffle, so no
  // backtracking. The best of a few walks leaves the fewest monsters at home.
  const rng = createRNG(t.seed ^ 0x4e414d45); // 'NAME'
  let best: number[] = [];
  let bestHome = Infinity;
  for (let attempt = 0; attempt < 12 && bestHome > 0; attempt++) {
    const order = slots.map((_, i) => i); // order[slot] = the monster there
    for (let step = 0; step < slots.length * 60; step++) {
      const a = rng.randInt(0, slots.length - 1), b = rng.randInt(0, slots.length - 1);
      if (a !== b && fits(order[a], b) && fits(order[b], a)) [order[a], order[b]] = [order[b], order[a]];
    }
    const home = order.filter((m, i) => m === i).length;
    if (home < bestHome) { best = order; bestHome = home; }
  }

  const { headers: mh, rows: mr } = t.monstats;
  // *hcIdx is a comment; the engine uses row position (excluding the Expansion marker).
  let nextIndex = mr.filter(r => r[0] !== 'Expansion').length;
  const destinationActs = new Map<string, number>();
  const copies: NamedMonsterShuffle['copies'] = [];
  const append = (id: string, source: Row, replaced: Row, act: number, minion1: string) => {
    if (monsters.has(id)) throw new Error(`named monsters: monstats id ${id} already exists`);
    const copy = balanceEnemy(source, replaced);
    copy.Id = id;
    copy['*hcIdx'] = String(nextIndex++);
    copy.NextInClass = '';
    copy.minion1 = minion1;
    mr.push(mh.map(h => copy[h] ?? ''));
    t.graphics[id] = t.graphics[source.Id] ?? source.Id;
    destinationActs.set(id, act);
    copies.push({ id, source: source.Id });
  };

  const moves: NamedMonsterMove[] = [];
  best.forEach((m, i) => {
    if (m === i) return;
    const to = slots[i], from = slots[m];
    const id = `d2rr_n${NAMED_MONSTER_SLOTS.indexOf(to.slot)}`;
    const minion = from.monster.minion1 && from.monster.minion1 !== from.monster.Id ? monsters.get(from.monster.minion1) : undefined;
    if (minion) append(`${id}m`, minion, to.monster, to.slot.act, '');
    // An empty minion1 makes the pack from the copy itself, as a self-party does.
    append(id, from.monster, to.monster, to.slot.act, minion ? `${id}m` : '');

    cols.forEach((c, k) => { to.row[c] = from.cells[k]; });
    to.row[sh.indexOf('Class')] = id;
    if (to.level < EARLY_LEVEL) {
      const cap = Math.max(EARLY_PACK, n(to.cells[MONSTER_COLS.indexOf('MaxGrp')]));
      for (const c of ['MinGrp', 'MaxGrp']) to.row[sh.indexOf(c)] = String(Math.min(cap, n(to.row[sh.indexOf(c)])));
    }
    moves.push({
      slot: to.slot, monster: from.slot.superunique, nameKey: from.cells[MONSTER_COLS.indexOf('Name')],
      id, source: from.monster.Id, replaced: to.monster.Id, level: to.level,
    });
  });
  return { moves, destinationActs, copies };
}
