/**
 * Dungeons from other acts: which dungeon a player finds inside a dungeon level.
 *
 * The game works out a level's act from its Id (D2MOO DRLG_GetActNoFromLevelId), so a level
 * can't change acts: giving one another Act and Offset crashed D2R three times out of three.
 * Here every level keeps its Id and act, and the contents trade places instead: tiles, maze,
 * monsters, light, sound and name. To the player, a dungeon from another act is behind the door.
 *
 * Rooms are drawn with their exits built in, and the maze code adds some rooms only for
 * certain Ids (DrlgMaze.cpp), so only dungeons whose stairs come out right anywhere take part:
 * - Den of Evil, Underground Passage, Forgotten Tower, Halls of the Dead, Maggot Lair, Claw
 *   Viper Temple, Spider Cavern, Flayer Dungeon, Ruined Temple and Frozen River hold a quest or
 *   a route, and stay. So do the Ancient Tunnels: elsewhere their maze has no way out.
 * - The Stony Tomb away from home has one floor (only Ids 55-58 get stairs down), and the
 *   Swampy Pit has two (its middle floor is left out).
 * - Drifter Cavern and Icy Cellar can't leave Act V for the same reason, but can be replaced.
 *
 * Rooms name their own act in the .ds1 file, so chests and fixed monsters come along. The few
 * named monsters placed by level Id (`SPOTS_CLOSED_BY_GUESTS`) do not.
 *
 * Run after shuffleEntrances: it moves doors between fields, this changes what is behind them.
 */
import { ENTRANCES, type EntranceLink } from './entrance-shuffle';
import { createRNG } from './seed';

interface Table { headers: string[]; rows: string[][] }

/** Exit slots a dungeon's rooms contain. Each must lead somewhere: level 0 crashes the game. */
interface Exits { up: readonly number[]; down?: number; up2?: number }

export interface GuestDungeon {
  act: 1 | 2 | 3;
  /** Vanilla levels, entrance first: [entrance] or [entrance, treasure floor]. */
  floors: readonly number[];
  exits: Exits;
}

const CAVE: Exits = { up: [0], down: 4, up2: 1 };
const TEMPLE: Exits = { up: [0, 1] };

/** Dungeons that can be anywhere, by vanilla entrance level. Each is also a place for another. */
export const GUESTS: ReadonlyMap<number, GuestDungeon> = new Map<number, GuestDungeon>([
  [9, { act: 1, floors: [9, 13], exits: CAVE }],
  [11, { act: 1, floors: [11, 15], exits: CAVE }],
  [12, { act: 1, floors: [12, 16], exits: CAVE }],
  [18, { act: 1, floors: [18], exits: { up: [0] } }],
  [19, { act: 1, floors: [19], exits: { up: [0] } }],
  [55, { act: 2, floors: [55], exits: { up: [0] } }],
  [84, { act: 3, floors: [84], exits: { up: [1] } }],
  [86, { act: 3, floors: [86, 90], exits: { up: [1], down: 0, up2: 1 } }],
  [95, { act: 3, floors: [95], exits: TEMPLE }],
  [96, { act: 3, floors: [96], exits: TEMPLE }],
  [97, { act: 3, floors: [97], exits: TEMPLE }],
  [98, { act: 3, floors: [98], exits: TEMPLE }],
  [99, { act: 3, floors: [99], exits: TEMPLE }],
]);

/** Second floor of the places that have one. Tomb 59 is only ever a place, never a guest's floor. */
const SECOND_FLOOR: ReadonlyMap<number, number> = new Map([[9, 13], [11, 15], [12, 16], [55, 59], [86, 90]]);
const TOMB_2 = 59, SWAMPY = 86, SWAMPY_MIDDLE = 87;

/** Act V places, which receive a copy of a guest that needs no room of its own in lvlprest.txt. */
export const ACT5_HOSTS: readonly number[] = [116, 119];
export const ACT5_GUESTS: readonly number[] = [18, 55, 84];

/**
 * Free squares on each act's map, for a dungeon bigger than the one its place held.
 * They stay inside the area the act's own levels span. Overlapping levels corrupt each other.
 */
const FREE_SPOTS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[2000, 1700], [2000, 2000]],
  2: [],
  3: [[1500, 1600], [1500, 1900], [2500, 1400], [2500, 1700], [2500, 2000]],
  5: [[3000, 1300], [3000, 1600]],
};
const actOf = (id: number): number => (id < 40 ? 1 : id < 75 ? 2 : id < 103 ? 3 : id < 109 ? 4 : 5);

/** `host`: the place, by its vanilla entrance level. `guest`: the dungeon inside it now. */
export interface GuestLink { host: number; guest: number }

/**
 * Named monsters (superuniques.txt keys) the maze code places by level Id: Coldcrow in 9,
 * Bonebreaker in 18, Creeping Feature in 59 and Snapchip in 119. They are gone once that place
 * holds another dungeon, so with this option on they sit out the named monster shuffle and the
 * bounty hunt, whatever the seed: leaving out only the lost ones would give the plan away.
 */
export const SPOTS_CLOSED_BY_GUESTS: ReadonlySet<string> = new Set(['Coldcrow', 'Bonebreak', 'Leatherarm', 'Snapchip Shatter']);

/**
 * Picks what is inside each place: every guest exactly once in Acts I-III, as many as possible
 * outside their own act, plus a copy for each Act V place. Depends on the seed only.
 */
export function planGuests(seed: number): GuestLink[] {
  const ids = [...GUESTS.keys()];
  const fits = (guest: number, host: number) => GUESTS.get(guest)!.floors.length === 1 || SECOND_FLOOR.has(host);
  const rng = createRNG(seed ^ 0x47554553); // 'GUES'
  let best: number[] = [];
  let bestHome = Infinity;
  for (let attempt = 0; attempt < 12; attempt++) {
    const inside = [...ids]; // inside[i] = the guest in place ids[i]
    for (let step = 0; step < ids.length * 40; step++) {
      const a = rng.randInt(0, ids.length - 1), b = rng.randInt(0, ids.length - 1);
      if (a !== b && fits(inside[a], ids[b]) && fits(inside[b], ids[a])) [inside[a], inside[b]] = [inside[b], inside[a]];
    }
    const home = inside.filter((g, i) => actOf(g) === actOf(ids[i])).length;
    if (home < bestHome) { best = inside; bestHome = home; }
  }
  const first = rng.randInt(0, ACT5_GUESTS.length - 1);
  const second = (first + rng.randInt(1, ACT5_GUESTS.length - 1)) % ACT5_GUESTS.length;
  return [
    ...ids.map((host, i) => ({ host, guest: best[i] })),
    { host: ACT5_HOSTS[0], guest: ACT5_GUESTS[first] },
    { host: ACT5_HOSTS[1], guest: ACT5_GUESTS[second] },
  ];
}

/** levels.txt cells that belong to the place, not to the dungeon inside. */
const PLACE_COLUMNS = new Set([
  'Name', 'Id', 'Act', 'Layer', 'OffsetX', 'OffsetY', 'Depend', 'Waypoint', 'Quest', 'QuestFlag', 'QuestFlagEx', 'LevelGroup',
  'MonLvl', 'MonLvl(N)', 'MonLvl(H)', 'MonLvlEx', 'MonLvlEx(N)', 'MonLvlEx(H)',
]);
const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * Edits the three tables to match the plan. `hiddenNameKey`, when given, becomes the hover
 * text of every place that holds another dungeon. Returns which level's contents each changed
 * level has now (vanilla Ids).
 */
export function applyGuests(plan: readonly GuestLink[], t: { levels: Table; lvlmaze: Table; lvlprest: Table }, hiddenNameKey?: string): Map<number, number> {
  const col = (tb: Table, name: string) => {
    const i = tb.headers.indexOf(name);
    if (i === -1) throw new Error(`dungeon guests: no ${name} column`);
    return i;
  };
  const idCol = col(t.levels, 'Id'), typeCol = col(t.levels, 'DrlgType'), nameCol = col(t.levels, 'LevelWarp');
  const x = col(t.levels, 'OffsetX'), y = col(t.levels, 'OffsetY'), sizeX = col(t.levels, 'SizeX');
  const vis = SLOTS.map(i => col(t.levels, `Vis${i}`)), warp = SLOTS.map(i => col(t.levels, `Warp${i}`));
  const rows = new Map(t.levels.rows.map(r => [Number(r[idCol]), r]));
  const place = (id: number) => {
    const r = rows.get(id);
    if (!r) throw new Error(`dungeon guests: level ${id} not found`);
    return r;
  };
  const isMaze = (row: string[]) => row[typeCol] === '1';

  // Read everything before writing: the dungeons trade with each other.
  const moved = plan.filter(g => g.host !== g.guest);
  const contents = new Map([...GUESTS.keys(), ...SECOND_FLOOR.values()].map(id => [id, [...place(id)]]));
  const fields = new Map(moved.map(({ host }) => {
    // The slots that lead out in vanilla; shuffleEntrances keeps them and changes the field.
    const field = Number(place(host)[vis[(GUESTS.get(host)?.exits ?? { up: [0] }).up[0]]]);
    if (!field) throw new Error(`dungeon guests: level ${host} has no way out`);
    return [host, field];
  }));
  const mazeLevel = col(t.lvlmaze, 'Level');
  const mazes = new Map(t.lvlmaze.rows.filter(r => Number(r[mazeLevel])).map(r => [Number(r[mazeLevel]), r]));
  const mazeCells = new Map([...mazes].map(([id, r]) => [id, [...r]]));
  const presetLevel = col(t.lvlprest, 'LevelId');
  const presets = new Map(t.lvlprest.rows.filter(r => Number(r[presetLevel])).map(r => [Number(r[presetLevel]), r]));

  // Which contents each level gets. The one second floor no guest uses takes the Stony Tomb's
  // second maze and no links: there is always exactly one, unless the tomb is at home.
  const fill = new Map<number, number>();
  for (const { host, guest } of moved) {
    const floors = GUESTS.get(guest)!.floors;
    fill.set(host, floors[0]);
    const below = SECOND_FLOOR.get(host);
    if (below) fill.set(below, floors[1] ?? TOMB_2);
    else if (floors[1]) throw new Error(`dungeon guests: dungeon ${guest} doesn't fit in level ${host}`);
  }

  const spots = Object.fromEntries(Object.entries(FREE_SPOTS).map(([act, list]) => [act, [...list]]));
  const newMazes: number[] = [];
  for (const [level, from] of fill) {
    const row = place(level), content = contents.get(from)!, tooBig = Number(content[sizeX]) > Number(row[sizeX]);
    t.levels.headers.forEach((h, i) => { if (!PLACE_COLUMNS.has(h)) row[i] = content[i]; });
    SLOTS.forEach(i => { row[vis[i]] = '0'; row[warp[i]] = '-1'; });
    if (tooBig) {
      const spot = spots[actOf(level)].shift();
      if (!spot) throw new Error(`dungeon guests: no free map spot for level ${level}`);
      [row[x], row[y]] = spot.map(String);
    }
    if (isMaze(row)) newMazes.push(level);
    else presets.get(from)![presetLevel] = String(level);
  }

  // Links, with the door art of the guest's own rooms.
  const link = (level: number, slot: number, to: number) => {
    place(level)[vis[slot]] = String(to);
    place(level)[warp[slot]] = contents.get(fill.get(level)!)![warp[slot]];
  };
  for (const { host, guest } of moved) {
    const { floors, exits } = GUESTS.get(guest)!, below = SECOND_FLOOR.get(host);
    for (const slot of exits.up) link(host, slot, fields.get(host)!);
    if (floors.length > 1) { link(host, exits.down!, below!); link(below!, exits.up2!, host); }
    if (hiddenNameKey) place(host)[nameCol] = hiddenNameKey;
  }
  if (fill.has(SWAMPY)) SLOTS.forEach(i => { place(SWAMPY_MIDDLE)[vis[i]] = '0'; place(SWAMPY_MIDDLE)[warp[i]] = '-1'; });

  // Maze sizes. A place that had one room reuses the row of a place that no longer needs its own.
  const spare = [...fill.keys()].filter(id => !newMazes.includes(id) && mazes.has(id));
  for (const level of newMazes) {
    let row = mazes.get(level);
    if (!row) {
      const from = spare.shift();
      if (from === undefined) throw new Error(`dungeon guests: no maze row for level ${level}`);
      row = mazes.get(from)!;
    }
    const cells = mazeCells.get(fill.get(level)!)!;
    row.forEach((_, i) => { row![i] = cells[i]; });
    row[mazeLevel] = String(level);
  }
  return fill;
}

/** The entrance shuffle's links, with the dungeon a player finds behind each door. */
export function withGuests(links: readonly EntranceLink[], plan: readonly GuestLink[]): EntranceLink[] {
  return links.map(l => ({ ...l, inside: ENTRANCES.find(e => e.dungeon === dungeonInside(plan, l.leadsTo.dungeon))! }));
}

/** The level that has a level's vanilla contents now (the first, when copied), or null when none does. */
export function contentsLevel(contents: ReadonlyMap<number, number>, id: number): number | null {
  const now = [...contents].find(([, from]) => from === id)?.[0];
  if (now !== undefined) return now;
  return contents.has(id) || (id === SWAMPY_MIDDLE && contents.has(SWAMPY)) ? null : id;
}

/** The guest dungeon inside a place, or the place's own when it takes no part. */
export function dungeonInside(plan: readonly GuestLink[], host: number): number {
  return plan.find(g => g.host === host)?.guest ?? host;
}

