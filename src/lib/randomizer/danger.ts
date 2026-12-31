/**
 * How dangerous each place of Acts I to III is in the finished seed, for the townspeople's
 * hints (clues.ts). Read from the final tables, so it already counts every shuffle: which
 * door a dungeon is behind, another act's dungeon inside, and who lives there.
 *
 * Normal takes each monster's own level (monstats Level), Nightmare and Hell the area's
 * (levels.txt MonLvlEx) except for act bosses, as the game does (dungeon-levels.ts). A place
 * counts as its strongest floor, and as its quest boss when that is stronger.
 */
import { ENTRANCES, dungeonFloors, type Entrance, type EntranceLink } from './entrance-shuffle';
import { NAMED_MONSTER_SLOTS } from './named-slots';
import type { PoolLocation } from './open-acts/pool';

interface Table { headers: string[]; rows: string[][] }
export interface DangerTables { levels: Table; monstats: Table; superuniques: Table }
/** Enemy level in Normal, Nightmare and Hell. */
export type Danger = readonly [number, number, number];

/** levels.txt Ids of the places that are neither a side dungeon nor a named monster's spot. */
const OTHER_PLACES: Readonly<Record<string, readonly number[]>> = {
  'the Barracks': [28], 'the Burial Grounds': [17], 'the Catacombs': [37], Tristram: [38], "Radament's Lair": [49],
  'the Arcane Sanctuary': [74], "Duriel's Lair": [73], 'the Kurast Sewers': [92, 93], 'the Flayer Jungle': [78],
};

const stronger = (a: Danger, b: Danger): Danger => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])];

export interface DangerMap {
  /** A place by the name the clues use; throws for one it doesn't know. */
  place(name: string): Danger;
  /** A quest spot: its place, or its boss when that is stronger. */
  spot(loc: PoolLocation, place: string): Danger;
}

export function dangerMap(t: DangerTables, doors: readonly EntranceLink[] | null): DangerMap {
  const col = (tb: Table, name: string) => {
    const i = tb.headers.indexOf(name);
    if (i === -1) throw new Error(`danger: no ${name} column`);
    return i;
  };
  const id = col(t.levels, 'Id'), ex = ['MonLvlEx(N)', 'MonLvlEx(H)'].map(c => col(t.levels, c));
  const spawn = t.levels.headers.flatMap((h, i) => (/^mon\d+$/.test(h) ? [i] : []));
  const area = new Map(t.levels.rows.map(r => [Number(r[id]), r]));
  const mId = col(t.monstats, 'Id'), mBoss = col(t.monstats, 'boss');
  const mLevels = ['Level', 'Level(N)', 'Level(H)'].map(c => col(t.monstats, c));
  const monsters = new Map(t.monstats.rows.map(r => [r[mId], r]));
  const suKey = col(t.superuniques, 'Superunique'), suClass = col(t.superuniques, 'Class');

  const areaDanger = (level: number): Danger => {
    const row = area.get(level);
    if (!row) throw new Error(`danger: level ${level} not found`);
    const own = spawn.map(c => Number(monsters.get(row[c])?.[mLevels[0]]) || 0).filter(Boolean);
    return [own.length ? own.reduce((a, b) => a + b, 0) / own.length : 0, Number(row[ex[0]]) || 0, Number(row[ex[1]]) || 0];
  };
  const strongest = (levels: readonly number[]) => levels.map(areaDanger).reduce(stronger);

  const known = new Map<string, readonly number[]>(Object.entries(OTHER_PLACES));
  // Fields, then dungeons where they are now. Act V's copies come from an act that keeps its own.
  for (const s of NAMED_MONSTER_SLOTS) known.set(s.place, s.areas);
  const links: readonly { inside: Entrance; leadsTo: Entrance; entrance: Entrance }[] = doors
    ?? ENTRANCES.map(e => ({ entrance: e, leadsTo: e, inside: e }));
  for (const l of links) if (l.entrance.act !== 5) known.set(l.inside.dungeonName, dungeonFloors(l.leadsTo, t.levels));

  const place = (name: string): Danger => {
    const levels = known.get(name);
    if (!levels) throw new Error(`danger: no levels for ${name}`);
    return strongest(levels);
  };
  return {
    place,
    spot(loc, name) {
      const here = place(name);
      if (loc.kind !== 'boss') return here;
      const su = loc.superunique && t.superuniques.rows.find(r => r[suKey] === loc.superunique);
      const row = monsters.get(su ? su[suClass] : loc.monstats ?? '');
      if (!row) throw new Error(`danger: no monster for ${loc.id}`);
      const [normal, nightmare, hell] = mLevels.map(c => Number(row[c]) || 0);
      return stronger(here, row[mBoss] === '1' ? [normal, nightmare, hell] : [normal, 0, 0]);
    },
  };
}
