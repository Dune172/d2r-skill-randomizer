/**
 * Dungeon entrance shuffle: which dungeon a field's door opens onto, within each act.
 *
 * A door is a warp slot. levels.txt gives every level eight: Vis<i> is the level slot i
 * leads to, Warp<i> its door art. The game leaves through slot i to Vis<i> and arrives at
 * the slot of that level whose Vis names the level left (D2MOO DRLGROOM_InitNearRooms).
 * So rewriting Vis on both sides relinks a door both ways, and leaving Warp alone keeps
 * each door where its map expects it. Fields repeat a dungeon over four slots, one per
 * direction the entrance can face; the Kurast temples have two exits. All are rewritten.
 *
 * Dungeons move whole, deeper levels included, with everything inside: quest chests,
 * named monsters, waypoints and area level. Left alone: routes the game needs (Underground
 * Passage, sewers, palace, Tal Rasha's tombs, Durance, the main ice caves), and Act IV,
 * which has no side dungeons. Links across acts are impossible. Tristram has no door here.
 *
 * Seen in game 2026-12-29: the Blood Moor and Cold Plains caves, both ways, with the
 * hidden door text. Crypt, tower, tomb, temple and ice cave doors: not yet.
 */
import { createRNG } from './seed';

interface Table { headers: string[]; rows: string[][] }

export interface Entrance {
  act: 1 | 2 | 3 | 5;
  /** levels.txt Id of the field, and of the dungeon level its door opens onto in vanilla. */
  field: number;
  dungeon: number;
  fieldName: string;
  dungeonName: string;
}

const entrance = (act: Entrance['act'], field: number, dungeon: number, fieldName: string, dungeonName: string): Entrance =>
  ({ act, field, dungeon, fieldName, dungeonName });

export const ENTRANCES: readonly Entrance[] = [
  entrance(1, 2, 8, 'the Blood Moor', 'the Den of Evil'),
  entrance(1, 3, 9, 'the Cold Plains', 'the Cave'),
  entrance(1, 17, 18, 'the Burial Grounds', 'the Crypt'),
  entrance(1, 17, 19, 'the Burial Grounds', 'the Mausoleum'),
  entrance(1, 6, 11, 'the Black Marsh', 'the Hole'),
  entrance(1, 6, 20, 'the Black Marsh', 'the Forgotten Tower'),
  entrance(1, 7, 12, 'the Tamoe Highland', 'the Pit'),
  entrance(2, 41, 55, 'the Rocky Waste', 'the Stony Tomb'),
  entrance(2, 42, 56, 'the Dry Hills', 'the Halls of the Dead'),
  entrance(2, 43, 62, 'the Far Oasis', 'the Maggot Lair'),
  entrance(2, 44, 65, 'the Lost City', 'the Ancient Tunnels'),
  entrance(2, 45, 58, 'the Valley of Snakes', 'the Claw Viper Temple'),
  entrance(3, 76, 84, 'the Spider Forest', 'the Arachnid Lair'),
  entrance(3, 76, 85, 'the Spider Forest', 'the Spider Cavern'),
  entrance(3, 78, 86, 'the Flayer Jungle', 'the Swampy Pit'),
  entrance(3, 78, 88, 'the Flayer Jungle', 'the Flayer Dungeon'),
  entrance(3, 80, 94, 'the Kurast Bazaar', 'the Ruined Temple'),
  entrance(3, 80, 95, 'the Kurast Bazaar', 'the Disused Fane'),
  entrance(3, 81, 96, 'Upper Kurast', 'the Forgotten Reliquary'),
  entrance(3, 81, 97, 'Upper Kurast', 'the Forgotten Temple'),
  entrance(3, 82, 98, 'the Kurast Causeway', 'the Ruined Fane'),
  entrance(3, 82, 99, 'the Kurast Causeway', 'the Disused Reliquary'),
  entrance(5, 113, 114, 'the Crystalline Passage', 'the Frozen River'),
  entrance(5, 115, 116, 'the Glacial Trail', 'the Drifter Cavern'),
  entrance(5, 118, 119, "the Ancients' Way", 'the Icy Cellar'),
];

/** Hover text of a dungeon that moved. String IDs are global: Krampus has 42000–42003. */
export const UNKNOWN_DUNGEON = { id: 42010, key: 'D2RR_UnknownDungeon', text: 'To an unknown dungeon' } as const;

/**
 * Quest-log lines whose vanilla text says where a shuffled dungeon is (quests.json, D2R
 * 3.4.95032). They keep the dungeon's name, which still tells you where the goal is, and
 * drop its field. The quest-item shuffle writes its own text over the ones it needs.
 */
export const ENTRANCE_QUEST_LINES: Readonly<Record<string, string>> = {
  qstsa1q11: 'Look for the Den of Evil. Its entrance could be anywhere in Act I.',
  qstsa1q51: 'Look for the Forgotten Tower. Its entrance could be anywhere in Act I.',
  qstsa2q22: 'Search the Halls of the Dead for the Cube, the Maggot Lair for the Shaft and the Claw Viper Temple for the Headpiece. Their entrances could be anywhere in Act II.',
  qstsa2q32: 'Destroy the Serpent Altar in the Claw Viper Temple. Its entrance could be anywhere in Act II.',
  qstsa3q11: "Search the six temples of Kurast for Lam Esen's Tome. Their entrances could be anywhere in Act III.",
  qstsa3q21: "Find Khalim's relics. Search for his Eye in the Spider Cavern. Its entrance could be anywhere in Act III.",
  qstsa3q22: "Search for Khalim's Brain in the Flayer Dungeon. Its entrance could be anywhere in Act III.",
  qstsa5q31: "Look for Anya in the Frozen River. Its entrance could be behind any of Act V's side caves.",
};

/** Act I doors lead at most this many area levels above their own dungeon. */
export const ACT1_LEVEL_RISE = 3;
const SLOTS = [0, 1, 2, 3, 4, 5, 6, 7];

export interface EntranceLink {
  /** The door, by its vanilla dungeon: some fields have two. */
  entrance: Entrance;
  /** The dungeon it now opens onto, as that dungeon's vanilla entrance. */
  leadsTo: Entrance;
}

/**
 * Shuffles the doors, editing the Vis columns of `levels`. `hiddenNameKey`, when given,
 * becomes the hover text of every dungeon that moved. Returns all links, moved or not.
 */
export function shuffleEntrances(seed: number, levels: Table, hiddenNameKey?: string): EntranceLink[] {
  const col = (name: string) => {
    const i = levels.headers.indexOf(name);
    if (i === -1) throw new Error(`entrance shuffle: levels.txt has no ${name} column`);
    return i;
  };
  const idCol = col('Id'), levelCol = col('MonLvlEx'), nameCol = col('LevelWarp');
  const levelFallback = col('MonLvl');
  const vis = SLOTS.map(i => col(`Vis${i}`)), warp = SLOTS.map(i => col(`Warp${i}`));
  const byId = new Map(levels.rows.map(r => [Number(r[idCol]), r]));
  const row = (id: number) => {
    const r = byId.get(id);
    if (!r) throw new Error(`entrance shuffle: level ${id} not found`);
    return r;
  };
  /** Slots of `from` that lead to `to`, each of which must be a real door. */
  const doors = (from: number, to: number) => {
    const r = row(from);
    const found = SLOTS.filter(i => Number(r[vis[i]]) === to);
    if (!found.length || found.some(i => Number(r[warp[i]]) < 0)) throw new Error(`entrance shuffle: no door from level ${from} to ${to}`);
    return found;
  };
  // Read every slot before writing any: the vanilla ids are what identifies them.
  const sides = ENTRANCES.map(e => ({
    out: doors(e.field, e.dungeon), back: doors(e.dungeon, e.field),
    // The Forgotten Tower has no expansion level of its own.
    level: Number(row(e.dungeon)[levelCol]) || Number(row(e.dungeon)[levelFallback]) || 0,
  }));

  const fits = (dungeon: number, door: number) => ENTRANCES[dungeon].act === ENTRANCES[door].act
    && (ENTRANCES[door].act !== 1 || sides[dungeon].level <= sides[door].level + ACT1_LEVEL_RISE);
  /** Two dungeons behind the same field's two doors have only traded doors, not places. */
  const home = (dungeon: number, door: number) => ENTRANCES[dungeon].field === ENTRANCES[door].field;

  const rng = createRNG(seed ^ 0x444f4f52); // 'DOOR'
  let best: number[] = [];
  let bestHome = Infinity;
  for (let attempt = 0; attempt < 12 && bestHome > 0; attempt++) {
    const order = ENTRANCES.map((_, i) => i); // order[door] = the dungeon behind it
    for (let step = 0; step < ENTRANCES.length * 80; step++) {
      const a = rng.randInt(0, ENTRANCES.length - 1), b = rng.randInt(0, ENTRANCES.length - 1);
      if (a !== b && fits(order[a], b) && fits(order[b], a)) [order[a], order[b]] = [order[b], order[a]];
    }
    const stayed = order.filter((d, i) => home(d, i)).length;
    if (stayed < bestHome) { best = order; bestHome = stayed; }
  }

  best.forEach((d, i) => {
    for (const s of sides[i].out) row(ENTRANCES[i].field)[vis[s]] = String(ENTRANCES[d].dungeon);
    for (const s of sides[d].back) row(ENTRANCES[d].dungeon)[vis[s]] = String(ENTRANCES[i].field);
    if (hiddenNameKey && d !== i) row(ENTRANCES[d].dungeon)[nameCol] = hiddenNameKey;
  });
  return best.map((d, i) => ({ entrance: ENTRANCES[i], leadsTo: ENTRANCES[d] }));
}
