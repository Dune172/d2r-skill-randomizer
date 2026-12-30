/** Dungeons from other acts, against the bundled tables: node --test scripts/verify-dungeon-guests.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { load } from './lib/load-ts.mjs';

const { loadTxtFile } = load('src/lib/data-loader.ts');
const { ENTRANCES, shuffleEntrances } = load('src/lib/randomizer/entrance-shuffle.ts');
const { GUESTS, ACT5_HOSTS, planGuests, applyGuests, closedSpots } = load('src/lib/randomizer/dungeon-guests.ts');
const { LOCATIONS } = load('src/lib/randomizer/open-acts/pool.ts');
const SEEDS = 2000;
const S = [0, 1, 2, 3, 4, 5, 6, 7];
const clone = t => ({ headers: [...t.headers], rows: t.rows.map(r => [...r]) });
const tables = data => Object.fromEntries(['levels', 'lvlmaze', 'lvlprest'].map(f => [f, loadTxtFile(`${f}.txt`, data)]));
/** Levels the swap may touch: every place, its second floor, and the Swampy Pit's middle floor. */
const PLACES = new Set([...GUESTS.keys(), ...ACT5_HOSTS]);
const SECOND = new Map([[9, 13], [11, 15], [12, 16], [55, 59], [86, 90]]);
const TOUCHED = new Set([...PLACES, ...SECOND.values(), 87]);
const actOf = id => (id < 40 ? 0 : id < 75 ? 1 : id < 103 ? 2 : id < 109 ? 3 : 4);
const KEPT = ['Name', 'Id', 'Act', 'Layer', 'Depend', 'Waypoint', 'Quest', 'QuestFlag', 'QuestFlagEx', 'LevelGroup',
  'MonLvl', 'MonLvl(N)', 'MonLvl(H)', 'MonLvlEx', 'MonLvlEx(N)', 'MonLvlEx(H)'];

function view(t) {
  const c = Object.fromEntries(t.levels.headers.map((h, i) => [h, i]));
  const rows = new Map(t.levels.rows.filter(r => Number(r[c.Id])).map(r => [Number(r[c.Id]), r]));
  const get = (id, name) => rows.get(id)[c[name]];
  const num = (id, name) => Number(get(id, name));
  const slots = id => Object.fromEntries(S.filter(i => num(id, `Vis${i}`) > 0).map(i => [i, num(id, `Vis${i}`)]));
  const box = id => {
    const w = Math.max(...['SizeX', 'SizeX(N)', 'SizeX(H)'].map(n => num(id, n))), h = Math.max(...['SizeY', 'SizeY(N)', 'SizeY(H)'].map(n => num(id, n)));
    return [num(id, 'OffsetX'), num(id, 'OffsetY'), num(id, 'OffsetX') + w, num(id, 'OffsetY') + h];
  };
  return { rows, get, num, slots, box };
}
const levelRows = (t, name, id) => t.rows.filter(r => Number(r[t.headers.indexOf(name)]) === id);

for (const data of ['rotw', 'base']) test(`${data}: ${SEEDS} seeds stay playable`, () => {
  const base = tables(data), was = view(base);
  // Levels with a fixed place on the map; outdoor levels (-1) are laid out by the game, west of x 1500.
  const fixed = [...was.rows.keys()].filter(id => was.num(id, 'OffsetX') >= 1500);
  const extent = [0, 1, 2, 3, 4].map(a => fixed.filter(id => actOf(id) === a).map(was.box))
    .map(b => (b.length ? [Math.max(...b.map(x => x[2])), Math.max(...b.map(x => x[3]))] : null));
  const seen = new Map([...PLACES].map(p => [p, new Set()]));
  let abroad = 0, least = 99;
  // lvlprest is big and only its LevelId cells may change: share the rows that have none.
  const presetCol = base.lvlprest.headers.indexOf('LevelId');
  for (let n = 1; n <= SEEDS; n++) {
    const seed = n * 7919;
    const t = {
      levels: clone(base.levels), lvlmaze: clone(base.lvlmaze),
      lvlprest: { headers: base.lvlprest.headers, rows: base.lvlprest.rows.map(r => (Number(r[presetCol]) ? [...r] : r)) },
    };
    const doors = shuffleEntrances(seed, t.levels, 'D2RR_Unknown'), linked = view({ ...t, levels: clone(t.levels) });
    const plan = planGuests(seed);
    applyGuests(plan, t, 'D2RR_Unknown');
    const now = view(t);

    // Every guest once in Acts I-III; Act V gets two different copies.
    const home = plan.filter(g => GUESTS.has(g.host)), act5 = plan.filter(g => ACT5_HOSTS.includes(g.host));
    assert.equal(plan.length, PLACES.size);
    assert.equal(new Set(home.map(g => g.guest)).size, GUESTS.size);
    assert.equal(act5.length, 2);
    assert.notEqual(act5[0].guest, act5[1].guest);
    const away = home.filter(g => actOf(g.host) !== actOf(g.guest)).length;
    abroad += away; least = Math.min(least, away);

    for (const { host, guest } of plan) {
      seen.get(host).add(guest);
      if (host === guest) { assert.deepEqual(now.rows.get(host), linked.rows.get(host)); continue; }
      const { floors, exits } = GUESTS.get(guest), field = doors.find(d => d.leadsTo.dungeon === host).entrance.field;
      // Exactly the exits its rooms contain, each with its own art, and the field leads back in.
      const expected = Object.fromEntries(exits.up.map(s => [s, field]));
      if (floors.length > 1) expected[exits.down] = SECOND.get(host);
      assert.deepEqual(now.slots(host), expected, `level ${host} on seed ${seed}`);
      assert.ok(Object.values(now.slots(field)).includes(host));
      if (floors.length > 1) assert.deepEqual(now.slots(SECOND.get(host)), { [exits.up2]: host });
      else if (SECOND.has(host)) assert.deepEqual(now.slots(SECOND.get(host)), {});
      [host, ...(floors.length > 1 ? [SECOND.get(host)] : [])].forEach((level, i) => {
        for (const s of S) assert.equal(now.get(level, `Warp${s}`), now.slots(level)[s] ? was.get(floors[i], `Warp${s}`) : '-1');
        for (const h of ['LevelType', 'DrlgType', 'Pal', 'SizeX(H)', 'mon1', 'nmon1', 'SoundEnv', 'LevelName', 'ObjGrp0', 'NumMon']) assert.equal(now.get(level, h), was.get(floors[i], h));
      });
      assert.equal(now.get(host, 'LevelWarp'), 'D2RR_Unknown');
    }

    // Nothing else changes, and every level keeps what belongs to its Id.
    for (const [id, row] of now.rows) {
      if (!TOUCHED.has(id)) assert.deepEqual(row, linked.rows.get(id), `level ${id}`);
      else for (const h of KEPT) assert.equal(now.get(id, h), was.get(id, h), `${h} of level ${id}`);
      assert.ok(now.num(id, 'Layer') < 100);
      // A door works both ways, unless the base game's doesn't.
      for (const to of Object.values(now.slots(id))) {
        if (TOUCHED.has(id) || TOUCHED.has(to)) assert.ok(Object.values(now.slots(to)).includes(id), `${id} and ${to} on seed ${seed}`);
      }
    }

    // One map square each, inside the area the act already used.
    for (const id of TOUCHED) {
      const [x1, y1, x2, y2] = now.box(id), [right, bottom] = extent[actOf(id)];
      assert.ok(x1 >= 1500 && y1 >= 1000 && x2 <= right && y2 <= bottom, `level ${id} leaves the map on seed ${seed}`);
      for (const other of fixed) {
        if (other === id || actOf(other) !== actOf(id)) continue;
        const [a1, b1, a2, b2] = now.box(other);
        assert.ok(x2 <= a1 || a2 <= x1 || y2 <= b1 || b2 <= y1, `levels ${id} and ${other} overlap on seed ${seed}`);
      }
    }

    // One room row per fixed map, one maze row per maze; no row added, moved or otherwise edited.
    for (const id of TOUCHED) {
      if (now.num(id, 'DrlgType') === 2) assert.equal(levelRows(t.lvlprest, 'LevelId', id).length, 1, `room of level ${id}`);
      else assert.equal(levelRows(t.lvlprest, 'LevelId', id).length, 0, `room of level ${id}`);
      if (now.num(id, 'DrlgType') === 1) assert.equal(levelRows(t.lvlmaze, 'Level', id).length, 1, `maze of level ${id}`);
    }
    for (const { host, guest } of plan) {
      const cells = (tb, id) => levelRows(tb, 'Level', id)[0]?.slice(2);
      if (now.num(host, 'DrlgType') === 1) assert.deepEqual(cells(t.lvlmaze, host), cells(base.lvlmaze, guest));
    }
    assert.equal(t.lvlmaze.rows.length, base.lvlmaze.rows.length);
    assert.equal(t.lvlprest.rows.length, base.lvlprest.rows.length);
    t.lvlprest.rows.forEach((r, y) => { if (r !== base.lvlprest.rows[y]) r.forEach((v, x) => { if (x !== presetCol) assert.equal(v, base.lvlprest.rows[y][x]); }); });
  }
  for (const [host, inside] of seen) {
    const possible = ACT5_HOSTS.includes(host) ? 3 : [...GUESTS.values()].filter(g => g.floors.length === 1 || SECOND.has(host)).length;
    assert.ok(inside.size >= possible - 1, `level ${host} held only ${inside.size} of ${possible} dungeons`);
  }
  console.log(`  ${data}: ${(abroad / SEEDS).toFixed(1)} of ${GUESTS.size} dungeons leave their act on average, never fewer than ${least}`);
});

test('quest places, the route and the Ancient Tunnels take no part', () => {
  for (const id of [8, 10, 20, 56, 57, 58, 60, 61, 62, 63, 64, 65, 85, 88, 89, 91, 94, 114]) assert.ok(!TOUCHED.has(id), `level ${id}`);
  const names = new Set(ENTRANCES.filter(e => PLACES.has(e.dungeon)).map(e => e.dungeonName.replace(/^the /i, '')));
  assert.equal(names.size, PLACES.size);
  for (const l of LOCATIONS) for (const name of names) assert.ok(!new RegExp(`\\b${name}\\b`, 'i').test(l.name), `${l.name} is in ${name}`);
});

test('same seed, same plan; closed spots follow it', () => {
  assert.deepEqual(planGuests(42), planGuests(42));
  assert.deepEqual([...closedSpots([{ host: 9, guest: 84 }, { host: 18, guest: 18 }, { host: 119, guest: 55 }])], ['Coldcrow', 'Snapchip Shatter']);
});

// Needs the extracted game files; skipped elsewhere.
const TILES = process.env.D2R_TILES ?? 'D:/D2RModding/data/data/global/tiles';
test('exit slots match the room files', { skip: !fs.existsSync(TILES) }, () => {
  const t = loadTxtFile('lvlprest.txt'), c = Object.fromEntries(t.headers.map((h, i) => [h, i]));
  /** Act and exit slots of a .ds1 room: wall tiles of type 10 and 11 below slot 8. */
  const room = file => {
    const d = fs.readFileSync(path.join(TILES, file));
    let o = 0;
    const int = () => { o += 4; return d.readInt32LE(o - 4); };
    const version = int(), cells = (int() + 1) * (int() + 1), act = version >= 8 ? int() : 0;
    if (version >= 10) int();
    if (version >= 3) for (let n = int(); n > 0; n--) o = d.indexOf(0, o) + 1;
    if (version >= 9 && version <= 13) o += 8;
    const walls = version >= 4 ? int() : 1;
    if (version >= 16) int();
    const slots = new Set();
    for (let w = 0; w < walls; w++, o += cells * 8) for (let i = 0; i < cells; i++) {
      const wall = d.readUInt32LE(o + i * 4), type = d.readUInt32LE(o + (cells + i) * 4) & 0xff, slot = (wall >>> 20) & 0x3f;
      if (wall && (type === 10 || type === 11) && slot < 8) slots.add(slot);
    }
    return { act, slots: [...slots] };
  };
  const check = (name, act, allowed) => {
    const rows = t.rows.filter(r => name.test(r[c.Name]));
    assert.ok(rows.length, `${name} matches nothing`);
    const found = new Set();
    for (const r of rows) for (let f = 1; f <= 6; f++) {
      const file = r[c[`File${f}`]];
      if (!file || file === '0') continue;
      const { act: own, slots } = room(file);
      assert.equal(own, act, `${file} belongs to act ${own + 1}`);
      for (const s of slots) { assert.ok(allowed.includes(s), `${file} has exit ${s}`); found.add(s); }
    }
    return found.size;
  };
  assert.equal(check(/^Act 1 - Cave (Prev|Down)/, 0, [0, 4]), 2);
  assert.equal(check(/^Act 1 - Cave Treasure [2345]$/, 0, [1]), 1);
  assert.equal(check(/^Act 1 - Crypt Prev/, 0, [0]), 1);
  assert.equal(check(/^Act 2 - Tomb Prev/, 1, [0]), 1);
  assert.equal(check(/^Act 3 - Spider/, 2, [1]), 1);
  assert.equal(check(/^Act 3 - Dungeon (Prev|Next)/, 2, [0, 1]), 2);
  assert.equal(check(/^Act 3 - Dungeon Treasure 1$/, 2, [1]), 1);
  assert.equal(check(/^Act 3 - Temple [23456]$/, 2, [0, 1]), 2);
});
