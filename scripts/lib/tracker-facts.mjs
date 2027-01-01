/**
 * Turns a play session's event log (scripts/open-acts-spike/observe -watch) into what the
 * tracker page can fill in. It reads the mod's own tables to put names on things, so it could
 * know every answer: a fact comes out only once the log shows the player got there.
 *
 *  door     walked through it, either way
 *  monster  stood within a screen of it (or killed it)
 *  kill     a named monster died
 *  spot     a quest item appeared beside a chest, altar or boss, or nothing did
 *  have     a quest item is in the inventory, Cube or stash
 */
import fs from 'node:fs';
import path from 'node:path';
import { load, root } from './load-ts.mjs';

const { ENTRANCES } = load('src/lib/randomizer/entrance-shuffle.ts');
const { NAMED_MONSTER_SLOTS } = load('src/lib/randomizer/named-slots.ts');
const { ITEMS, LOCATIONS } = load('src/lib/randomizer/open-acts/pool.ts');
const { BOOK } = load('src/lib/randomizer/open-acts/book.ts');
const { EMPTY } = load('src/lib/tracker.ts');

/** How far from its chest or boss an item may land, and how long after. */
const DROP_RANGE = 25, DROP_WAIT_MS = 15_000;
/** Opened or killed this long ago with no quest item beside it: it held nothing. */
export const NOTHING_AFTER_MS = 8_000;

function table(file) {
  const [headers, ...rows] = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean).map(l => l.split('\t'));
  return rows.map(r => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));
}
/** The engine counts rows without the "Expansion" divider. */
const rowIds = (rows, key) => new Map(rows.filter(r => r[key] !== 'Expansion').map((r, i) => [r[key], i]));

const itemCodes = ['weapons', 'armor', 'misc'].flatMap(f =>
  table(path.join(root, 'data', 'txt', `${f}.txt`)).filter(r => r.name !== 'Expansion').map(r => r.code));

/** What the log's numbers mean in this mod. `modDir` is mods/<name>. */
export function readMod(modDir) {
  const name = path.basename(modDir);
  const excel = path.join(modDir, `${name}.mpq`, 'data', 'global', 'excel');
  const read = f => table([path.join(excel, f), path.join(root, 'data', 'txt', f)].find(p => fs.existsSync(p)));
  const seedIn = ['exploration.json', 'quest-shuffle.json'].map(f => path.join(modDir, f)).find(p => fs.existsSync(p));
  const seed = seedIn ? JSON.parse(fs.readFileSync(seedIn, 'utf8')).seed : Number(/^seed(\d+)/.exec(name)?.[1] ?? NaN);

  // Some fields have two doors that look the same. The door's own slot tells them apart.
  const vis = rows => new Map(rows.map(r => [Number(r.Id), [0, 1, 2, 3, 4, 5, 6, 7].map(i => Number(r[`Vis${i}`]))]));
  const levelRows = read('levels.txt'), vanillaRows = table(path.join(root, 'data', 'txt', 'levels.txt'));
  const now = vis(levelRows), vanilla = vis(vanillaRows);
  // Dungeons from other acts: the level keeps its Id, and its name says which dungeon is inside.
  const levelName = (rows, id) => rows.find(r => Number(r.Id) === id).LevelName;
  const inside = id => ENTRANCES.find(e => levelName(vanillaRows, e.dungeon) === levelName(levelRows, id)).dungeon;
  const doors = new Map();
  for (const e of ENTRANCES) {
    const to = now.get(e.field)[vanilla.get(e.field).indexOf(e.dungeon)];
    const door = { key: String(e.dungeon), value: String(inside(to)) };
    doors.set(`${e.field}>${to}`, door);
    doors.set(`${to}>${e.field}`, door);
  }

  const monsters = read('monstats.txt'), uniques = read('superuniques.txt');
  const ids = rowIds(monsters, 'Id');
  const classOf = key => uniques.find(r => r.Superunique === key)?.Class;
  const nameOf = new Map(table(path.join(root, 'data', 'txt', 'superuniques.txt')).map(r => [r.Name, r.Superunique]));
  const slots = NAMED_MONSTER_SLOTS.map(s => {
    const id = classOf(s.superunique);
    return {
      slot: s.superunique, areas: s.areas, row: ids.get(id),
      monster: nameOf.get(uniques.find(r => r.Superunique === s.superunique).Name),
      moved: /^d2rr_[bns]\d+$/.test(id), // a row of its own: nothing else in the game uses it
      // and its pack has another, so the row is the leader (d2rr_b: the Book of Skill's carrier)
      alone: ids.has(`${id}m`) || /^d2rr_b/.test(id),
    };
  });
  const objectIds = new Map(read('objects.txt').map(r => [r.Class, Number(r['*ID'])]));
  const spots = LOCATIONS.map(l => ({
    id: l.id,
    obj: l.kind === 'object' ? objectIds.get(l.objectClass) : undefined,
    row: l.kind === 'boss' ? ids.get(l.superunique ? classOf(l.superunique) : l.monstats) : undefined,
    named: slots.find(s => l.kind === 'boss' && s.slot === l.superunique),
    boss: l.kind === 'boss' && !!l.monstats, // the only one of its class
  }));
  return { name, seed, doors, slots, spots };
}

const timeOf = e => e.ms ?? Date.parse(`1970-01-01T${e.t}Z`);
const carried = where => !['vendor', 'mercenary', 'ground'].includes(where);

/** Facts in the order they happened: { at, kind, key, value }. Each comes once per game. */
export function factsFrom(events, mod, now = Infinity) {
  const facts = [];
  let told = new Set(), area = null, sources = [], placed = new Set();
  const tell = (at, kind, key, value = '') => {
    const id = `${kind}:${key}:${value}`;
    if (at > now || told.has(id)) return;
    told.add(id);
    facts.push({ at, kind, key, value });
  };
  const endGame = at => {
    for (const s of sources) if (!s.item && at >= s.at + NOTHING_AFTER_MS) tell(s.at + NOTHING_AFTER_MS, 'spot', s.id, EMPTY);
    sources = [];
  };
  const place = (at, code, near) => {
    const best = sources.filter(s => at >= s.at && at - s.at <= DROP_WAIT_MS).map(s => ({ s, d: near ? Math.hypot(s.x - near.x, s.y - near.y) : at - s.at }))
      .filter(({ d }) => !near || d <= DROP_RANGE).sort((a, b) => a.d - b.d)[0]?.s;
    if (!best) return;
    // A pack can share its leader's row: an item beside one of them is the whole spot's.
    for (const s of sources) if (s === best || (s.id === best.id && !s.item)) s.item = code;
    placed.add(code);
    tell(at, 'spot', best.id, code);
  };

  let last = 0;
  for (const e of events) {
    const at = last = timeOf(e);
    if (e.ev === 'char' || e.ev === 'left' || e.ev === 'exit') { endGame(at); told = new Set(); area = null; placed = new Set(); continue; }
    if (e.ev === 'area') {
      const door = area !== null && mod.doors.get(`${area}>${e.areaId}`);
      if (door) tell(at, 'door', door.key, door.value);
      area = e.areaId;
    } else if (e.ev === 'open') {
      const spot = mod.spots.find(s => s.obj === e.obj);
      if (spot) sources.push({ id: spot.id, at, x: e.x, y: e.y });
    } else if (e.ev === 'meet' || e.ev === 'kill') {
      const s = mod.slots.find(m => m.row === e.monster && m.areas.includes(e.areaId) && (m.moved || e.su));
      const leader = !!s && (e.su || s.alone);
      if (s) tell(at, 'monster', s.slot, s.monster);
      if (e.ev === 'meet') continue;
      if (leader) tell(at, 'kill', s.monster);
      const spot = mod.spots.find(p => p.row === e.monster && (!p.named || p.named === s));
      // Unsure it was the boss itself: an item beside it still counts, an empty floor doesn't.
      if (spot) sources.push({ id: spot.id, at, x: e.x, y: e.y, item: leader || spot.boss || e.su ? undefined : 'unsure' });
    } else if (e.ev === 'drop' || e.ev === 'pickup' || e.ev === 'carry') {
      const code = itemCodes[e.classId];
      if (!Object.hasOwn(ITEMS, code) && code !== BOOK.code) continue;
      if (e.ev === 'drop') place(at, code, e);
      else if (carried(e.where)) {
        if (e.ev === 'pickup' && !placed.has(code)) place(at, code); // handed straight over
        tell(at, 'have', code);
      }
    }
  }
  endGame(now === Infinity ? last : now);
  return facts.sort((a, b) => a.at - b.at);
}

export const readLog = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : [])
  .flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } }); // the last line may be half written
