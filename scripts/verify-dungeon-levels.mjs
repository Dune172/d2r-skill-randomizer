/** Enemy levels behind shuffled doors: node --test scripts/verify-dungeon-levels.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { load } from './lib/load-ts.mjs';

const { loadTxtFile } = load('src/lib/data-loader.ts');
const { ENTRANCES, dungeonFloors, shuffleEntrances } = load('src/lib/randomizer/entrance-shuffle.ts');
const { matchDungeonLevels } = load('src/lib/randomizer/dungeon-levels.ts');
const { randomizeEnemies, refreshEnemyManifest } = load('src/lib/randomizer/enemy-randomizer.ts');
const { shuffleNamedMonsters } = load('src/lib/randomizer/named-monsters.ts');
const { NAMED_MONSTER_SLOTS } = load('src/lib/randomizer/named-slots.ts');

const base = Object.fromEntries(['levels', 'monstats', 'monstats2', 'missiles', 'superuniques'].map(f => [f, loadTxtFile(`${f}.txt`)]));
const GRAPHICS = JSON.parse(fs.readFileSync('data/hd/character/monsters.json', 'utf8'));
const copy = t => ({ headers: [...t.headers], rows: t.rows.map(r => [...r]) });
const index = (t, key) => new Map(t.rows.map(r => [r[t.headers.indexOf(key)], r]));
const cell = (t, row, name) => row[t.headers.indexOf(name)];
const LEVELS = ['MonLvl', 'MonLvl(N)', 'MonLvl(H)', 'MonLvlEx', 'MonLvlEx(N)', 'MonLvlEx(H)'];
const SPAWNS = base.levels.headers.filter(h => /^u?mon\d+$/.test(h));
const NORMAL = SPAWNS.filter(h => h.startsWith('mon'));

function build(seed, withEnemies, named = false) {
  const levels = copy(base.levels), monstats = copy(base.monstats), superuniques = copy(base.superuniques);
  const enemies = withEnemies ? randomizeEnemies(seed, monstats, levels, copy(base.monstats2), copy(base.missiles), GRAPHICS) : null;
  const start = { levels: copy(levels), monstats: copy(monstats), superuniques: copy(superuniques) };
  const graphics = enemies?.graphics ?? { ...GRAPHICS };
  const links = shuffleEntrances(seed, levels);
  const doors = copy(levels);
  const result = matchDungeonLevels({ links, levels, monstats, superuniques, graphics });
  if (enemies) refreshEnemyManifest(enemies.manifest, monstats, levels);
  const moves = named ? shuffleNamedMonsters({ seed, monstats, monstats2: base.monstats2, missiles: base.missiles, superuniques, graphics }) : null;
  return { levels, monstats, superuniques, graphics, links, doors, result, start, enemies, moves };
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
/** Average Normal monster of an area, or null where none spawn. */
function average(levels, monstats, id) {
  const row = index(levels, 'Id').get(String(id)), m = index(monstats, 'Id');
  const own = NORMAL.map(c => cell(levels, row, c)).filter(Boolean).map(x => Number(cell(monstats, m.get(x), 'Level')));
  return own.length ? mean(own) : null;
}
const peopled = (e, levels) => dungeonFloors(e, levels).filter(id => Number(cell(levels, index(levels, 'Id').get(String(id)), 'MonLvlEx')));

test('floors of every dungeon', () => {
  const by = Object.fromEntries(ENTRANCES.map(e => [e.dungeon, dungeonFloors(e, base.levels)]));
  assert.deepEqual(by[8], [8]);
  assert.deepEqual(by[10], [10, 14]);
  assert.deepEqual(by[20], [20, 21, 22, 23, 24, 25]);
  assert.deepEqual([...by[56]].sort(), [56, 57, 60]);
  assert.deepEqual([...by[62]].sort(), [62, 63, 64]);
  assert.deepEqual([...by[86]].sort(), [86, 87, 90]);
  const all = Object.values(by).flat();
  assert.equal(new Set(all).size, all.length, 'no level belongs to two dungeons');
});

for (const withEnemies of [false, true]) test(`levels match the door ${withEnemies ? 'with' : 'without'} the monster shuffle`, () => {
  let worst = 0, most = 0, shifted = 0;
  for (let seed = 1; seed <= (withEnemies ? 25 : 60); seed++) {
    const b = build(seed * 7919, withEnemies);
    const ids = index(b.monstats, 'Id'), old = index(b.start.monstats, 'Id'), ex = index(base.monstats2, 'Id');
    const area = index(b.levels, 'Id'), area0 = index(b.start.levels, 'Id');
    const inside = new Set(ENTRANCES.flatMap(e => dungeonFloors(e, base.levels)));
    most = Math.max(most, b.result.copies.length);
    assert.equal(ids.size, b.monstats.rows.length, 'no two monsters share an id');
    for (const { entrance, leadsTo } of b.links) {
      const theirs = peopled(entrance, base.levels), floors = peopled(leadsTo, base.levels);
      floors.forEach((id, depth) => {
        const model = theirs[Math.min(depth, theirs.length - 1)];
        // Nightmare and Hell read the area.
        for (const c of LEVELS) assert.equal(cell(b.levels, area.get(String(id)), c), cell(b.start.levels, area0.get(String(model)), c), `${c} of ${id}`);
        // Normal reads the monsters.
        const off = Math.abs(average(b.levels, b.monstats, id) - average(b.start.levels, b.start.monstats, model));
        worst = Math.max(worst, off);
        assert.ok(off <= 1, `level ${id} behind ${entrance.dungeonName}'s door is ${off} levels off`);
        for (const c of SPAWNS) {
          const was = cell(b.start.levels, area0.get(String(id)), c), now = cell(b.levels, area.get(String(id)), c);
          if (was === now) continue;
          shifted++;
          // Only the level differs, plus links that would lead back out of the copy.
          b.monstats.headers.forEach((h, i) => {
            if (['Id', '*hcIdx', 'Level', 'NextInClass'].includes(h)) return;
            const x = old.get(was)[i], y = ids.get(now)[i];
            if (x === y) return;
            assert.match(h, /^minion[12]$/);
            assert.ok(x === was ? y === now : ids.get(y), `${now}.${h}`);
            assert.equal(cell(b.monstats, ids.get(y), 'BaseId'), cell(b.start.monstats, old.get(x), 'BaseId'));
          });
          assert.ok(ex.has(cell(b.monstats, ids.get(now), 'MonStatsEx')) && b.graphics[now] && b.result.destinationActs.get(now) === leadsTo.act);
        }
      });
    }
    // Nothing outside the moved dungeons changes, and no monster loses its own level but Coldworm.
    for (const [id, r] of area) if (!inside.has(Number(id))) assert.deepEqual(r, index(b.doors, 'Id').get(id));
    for (const [id, r] of old) if (id !== 'maggotqueen1') assert.deepEqual(ids.get(id), r);
    const rows = b.monstats.rows.filter(r => r[0] !== 'Expansion');
    rows.forEach((r, i) => { if (/^d2rr_/.test(r[0])) assert.equal(cell(b.monstats, r, '*hcIdx'), String(i)); });
    if (b.enemies) for (const r of b.enemies.manifest.replacements) {
      assert.equal(r.hellLevel, Number(cell(b.levels, area.get(String(r.areaId)), 'MonLvlEx(H)')));
    }
  }
  assert.ok(shifted > 500, `${shifted} spawns shifted`);
  console.log(`  worst average mismatch ${worst.toFixed(2)} levels; at most ${most} monster rows added`);
});

test('bosses follow their dungeon, home or moved', () => {
  for (let seed = 1; seed <= 40; seed++) for (const named of [false, true]) {
    const b = build(seed * 104729, seed % 2 === 0, named);
    const su = index(b.superuniques, 'Superunique'), su0 = index(b.start.superuniques, 'Superunique');
    const ids = index(b.monstats, 'Id'), old = index(b.start.monstats, 'Id');
    const spots = [...NAMED_MONSTER_SLOTS.filter(s => s.areas.length === 1).map(s => [s.superunique, s.areas[0]]), ['The Countess', 25], ['Coldworm the Burrower', 64]];
    for (const [key, area] of spots) {
      const was = Number(cell(b.start.monstats, old.get(cell(b.start.superuniques, su0.get(key), 'Class')), 'Level'));
      const now = Number(cell(b.monstats, ids.get(cell(b.superuniques, su.get(key), 'Class')), 'Level'));
      assert.equal(now, Math.max(1, was + (b.result.shifts.get(area) ?? 0)), `${key} on seed ${seed}`);
      for (const c of ['TC', 'TC(N)', 'TC(H)', 'hcIdx']) if (b.superuniques.headers.includes(c)) assert.equal(cell(b.superuniques, su.get(key), c), cell(b.start.superuniques, su0.get(key), c));
    }
    assert.equal(cell(b.superuniques, su.get('Coldworm the Burrower'), 'Class'), 'maggotqueen1');
    if (!named) assert.equal(cell(b.superuniques, su.get('The Countess'), 'Name'), cell(b.start.superuniques, su0.get('The Countess'), 'Name'));
  }
});

test('same seed, same tables', () => {
  const a = build(42, true, true), b = build(42, true, true);
  for (const f of ['levels', 'monstats', 'superuniques']) assert.deepEqual(a[f], b[f]);
});
