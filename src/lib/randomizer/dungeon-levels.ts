/**
 * Enemy levels follow the door: a dungeon the entrance shuffle moved takes on the levels of
 * the dungeon the base game had behind that door, floor by floor.
 *
 * Nightmare and Hell read ordinary monsters' levels from the area (levels.txt MonLvl*), so
 * those cells move over. Normal reads each monster's own monstats Level (D2MOO
 * Monster.cpp), and a monstats row is shared by many areas, so the dungeon's monsters are
 * copied and shifted by the difference between the two dungeons' average monster. Life,
 * damage, defense and experience follow the level (monlvl.txt); skills and loot stay.
 *
 * Copies keep their BaseId: the engine fills packs and raises the dead with the area's own
 * monster of the same base. An underling that isn't in the area's list keeps its row, and
 * the engine picks its variant by the area's level, which is why MonLvl moves in Normal too.
 *
 * Run after the enemy shuffle (it reads the final spawn lists) and before the named monster
 * shuffle (which takes a spot's level from the monster standing there).
 */
import { ENTRANCES, dungeonFloors, type EntranceLink } from './entrance-shuffle';
import { NAMED_MONSTER_SLOTS } from './named-slots';

interface Table { headers: string[]; rows: string[][] }

const LEVEL_COLS = ['MonLvl', 'MonLvl(N)', 'MonLvl(H)', 'MonLvlEx', 'MonLvlEx(N)', 'MonLvlEx(H)'];
/** Bosses inside movable dungeons that the named monster shuffle leaves alone. */
const FIXED_BOSSES: readonly { superunique: string; area: number }[] = [
  { superunique: 'The Countess', area: 25 },
];
/** The game spawns Coldworm by class, so she can't be a copy. Her row is used nowhere else. */
const COLDWORM = { monstats: 'maggotqueen1', area: 64 };

export interface DungeonLevels {
  /** New monstats ids → the act they are in. */
  destinationActs: Map<string, number>;
  copies: { id: string; source: string }[];
  /** Superunique → its monster's level before the shift, which its spells still have. */
  spellLevels: Map<string, number>;
  /** Dungeon level id → how many levels its Normal monsters moved. */
  shifts: Map<number, number>;
}

export function matchDungeonLevels(t: {
  links: readonly EntranceLink[]; levels: Table; monstats: Table; superuniques: Table; graphics: Record<string, string>;
}): DungeonLevels {
  const col = (tb: Table, name: string) => {
    const i = tb.headers.indexOf(name);
    if (i === -1) throw new Error(`dungeon levels: no ${name} column`);
    return i;
  };
  const idCol = col(t.levels, 'Id'), lvCols = LEVEL_COLS.map(c => col(t.levels, c));
  const spawnCols = t.levels.headers.flatMap((h, i) => (/^u?mon\d+$/.test(h) ? [i] : []));
  const normalCols = t.levels.headers.flatMap((h, i) => (/^mon\d+$/.test(h) ? [i] : []));
  const area = new Map(t.levels.rows.map(r => [Number(r[idCol]), r]));
  const mId = col(t.monstats, 'Id'), mLevel = col(t.monstats, 'Level'), mNext = col(t.monstats, 'NextInClass');
  const minionCols = ['minion1', 'minion2'].map(c => col(t.monstats, c));
  const mIndex = t.monstats.headers.indexOf('*hcIdx');
  const monsters = new Map(t.monstats.rows.map(r => [r[mId], r]));
  const suKey = col(t.superuniques, 'Superunique'), suClass = col(t.superuniques, 'Class');

  // Read every dungeon before writing any: they trade levels with each other.
  // The Forgotten Tower's ground floor has no monsters, so no expansion level either.
  const before = new Map(ENTRANCES.map(e => [e.dungeon, dungeonFloors(e, t.levels).filter(id => Number(area.get(id)![lvCols[3]])).map(id => {
    const row = area.get(id)!;
    const own = normalCols.map(c => row[c]).filter(Boolean).map(m => Number(monsters.get(m)?.[mLevel]) || 0).filter(Boolean);
    if (!own.length) throw new Error(`dungeon levels: level ${id} has no monsters`);
    return { id, cells: lvCols.map(c => row[c]), average: own.reduce((a, b) => a + b, 0) / own.length };
  })]));

  const destinationActs = new Map<string, number>();
  const copies: DungeonLevels['copies'] = [];
  const shifts = new Map<number, number>();
  const spellLevels = new Map<string, number>();
  let nextIndex = t.monstats.rows.filter(r => r[mId] !== 'Expansion').length;
  const append = (id: string, source: string, level: number, act: number): string[] => {
    if (monsters.has(id)) throw new Error(`dungeon levels: monstats id ${id} already exists`);
    const row = [...monsters.get(source)!];
    row[mId] = id;
    row[mLevel] = String(level);
    row[mNext] = '';
    if (mIndex !== -1) row[mIndex] = String(nextIndex);
    nextIndex++;
    t.monstats.rows.push(row);
    monsters.set(id, row);
    t.graphics[id] = t.graphics[source] ?? source;
    destinationActs.set(id, act);
    copies.push({ id, source });
    return row;
  };
  let nextCopy = 0, nextBoss = 0;

  for (const { entrance, leadsTo } of t.links) {
    if (entrance === leadsTo) continue;
    const theirs = before.get(entrance.dungeon)!, floors = before.get(leadsTo.dungeon)!;
    // Decided before copying: a pack's underling is copied with it if it also spawns here.
    const listed = new Set(floors.flatMap(f => spawnCols.map(c => area.get(f.id)![c])).filter(Boolean));
    const made = new Map<string, string>();
    const copyOf = (source: string, shift: number): string => {
      const from = monsters.get(source);
      const level = Math.max(1, (Number(from?.[mLevel]) || 1) + shift);
      if (!from || level === Number(from[mLevel])) return source;
      const key = `${source}|${level}`;
      const known = made.get(key);
      if (known) return known;
      const id = `d2rr_l${nextCopy++}`;
      made.set(key, id);
      const row = append(id, source, level, leadsTo.act);
      for (const c of minionCols) if (row[c] === source || listed.has(row[c])) row[c] = row[c] === source ? id : copyOf(row[c], shift);
      return id;
    };

    floors.forEach((floor, depth) => {
      const model = theirs[Math.min(depth, theirs.length - 1)];
      const row = area.get(floor.id)!;
      const shift = Math.round(model.average - floor.average);
      shifts.set(floor.id, shift);
      lvCols.forEach((c, i) => { row[c] = model.cells[i]; });
      if (!shift) return;
      for (const c of spawnCols) if (row[c]) row[c] = copyOf(row[c], shift);

      const bosses = [...NAMED_MONSTER_SLOTS.filter(s => s.areas.includes(floor.id)).map(s => s.superunique),
        ...FIXED_BOSSES.filter(b => b.area === floor.id).map(b => b.superunique)];
      for (const boss of bosses) {
        const su = t.superuniques.rows.find(r => r[suKey] === boss);
        const from = su && monsters.get(su[suClass]);
        if (!su || !from) throw new Error(`dungeon levels: superunique ${boss} not found`);
        const source = su[suClass], id = `d2rr_s${nextBoss++}`;
        const copy = append(id, source, Math.max(1, Number(from[mLevel]) + shift), leadsTo.act);
        for (const c of minionCols) if (copy[c] === source) copy[c] = id;
          else if (listed.has(copy[c])) copy[c] = copyOf(copy[c], shift);
        su[suClass] = id;
        spellLevels.set(boss, Number(from[mLevel]));
      }
      if (COLDWORM.area === floor.id) {
        const worm = monsters.get(COLDWORM.monstats)!;
        worm[mLevel] = String(Math.max(1, Number(worm[mLevel]) + shift));
      }
    });
  }
  return { destinationActs, copies, shifts, spellLevels };
}
