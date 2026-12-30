/** Named monster shuffle against the bundled tables: node --test scripts/verify-named-monsters.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { load, root } from './lib/load-ts.mjs';

const { loadTxtFile } = load('src/lib/data-loader.ts');
const { NAMED_MONSTER_SLOTS, CASTER_LEVEL_DROP, shuffleNamedMonsters, isCaster } = load('src/lib/randomizer/named-monsters.ts');
const { LOCATIONS } = load('src/lib/randomizer/open-acts/pool.ts');
const { KRAMPUS_SPAWNS } = load('src/lib/randomizer/mutations/krampus.ts');
const SEEDS = 500;
const t0 = Object.fromEntries(['monstats', 'monstats2', 'missiles', 'superuniques', 'monpreset', 'levels'].map(f => [f, loadTxtFile(`${f}.txt`)]));
const graphics0 = JSON.parse(fs.readFileSync(path.join(root, 'data/hd/character/monsters.json'), 'utf8'));
const strings = new Set(JSON.parse(fs.readFileSync(path.join(root, 'data/local/strings/monsters.json'), 'utf8').replace(/^\uFEFF/, '')).map(e => e.Key));
const clone = t => ({ headers: [...t.headers], rows: t.rows.map(r => [...r]) });
const obj = (t, r) => Object.fromEntries(t.headers.map((h, i) => [h, r[i] ?? '']));
const byKey = (t, key) => new Map(t.rows.map(r => obj(t, r)).map(o => [o[key], o]));
const mon0 = byKey(t0.monstats, 'Id'), shape = byKey(t0.monstats2, 'Id'), missiles = byKey(t0.missiles, 'Missile'), su0 = byKey(t0.superuniques, 'Superunique');
const run = (seed, reserved) => {
  const monstats = clone(t0.monstats), superuniques = clone(t0.superuniques), graphics = { ...graphics0 };
  const result = shuffleNamedMonsters({ seed, monstats, superuniques, graphics, reserved, monstats2: t0.monstats2, missiles: t0.missiles });
  return { ...result, monstats, superuniques, graphics };
};
const FIXED = ['The Countess', 'Radament', 'Griswold', 'The Smith', 'Coldworm the Burrower', 'The Summoner', 'Ismail Vilehand', 'Geleb Flamefinger',
  'Bremm Sparkfist', 'Toorc Icefist', 'Wyand Voidfinger', 'Maffer Dragonhand', 'Infector of Souls', 'Lord De Seis', 'Grand Vizier of Chaos', 'The Cow King',
  'The Feature Creep', 'Siege Boss', 'Nihlathak Boss', 'Icehawk Riftwing', ...[1, 2, 3].map(i => `Ancient Barbarian ${i}`), ...[1, 2, 3, 4, 5].map(i => `Baal Subject ${i}`)];

const asText = rows => rows.map(r => r.join('\t')).join('\n');
const vanillaText = asText(t0.monstats.rows);
const firstNew = t0.monstats.rows.filter(x => x[0] !== 'Expansion').length;

test('the slots match the game data', () => {
  const placed = new Map(t0.monpreset.rows.map(r => [r[1], Number(r[0])]));
  const acts = byKey(t0.levels, 'Id');
  for (const s of NAMED_MONSTER_SLOTS) {
    assert.equal(placed.get(s.superunique), s.act, s.superunique);
    for (const a of s.areas) assert.equal(Number(acts.get(String(a)).Act), s.act - 1, s.superunique);
    assert.ok(!FIXED.includes(s.superunique));
  }
  for (const f of FIXED) assert.ok(su0.has(f), f);
  // Quest items may sit on named monsters: those spots must keep their superuniques row.
  for (const l of LOCATIONS.filter(x => x.superunique)) assert.ok(su0.has(l.superunique));
});

test(`moves, levels and packs over ${SEEDS} seeds`, () => {
  const seen = new Map(NAMED_MONSTER_SLOTS.map(s => [s.superunique, new Set()]));
  let moved = 0, abroad = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = run(seed * 104729);
    // Vanilla rows are compared as text and only the new ones parsed: a full parse per seed is slow.
    assert.equal(asText(r.monstats.rows.slice(0, t0.monstats.rows.length)), vanillaText, 'original monsters unchanged');
    const added = r.monstats.rows.slice(t0.monstats.rows.length).map(x => obj(r.monstats, x));
    const mon = new Map([...mon0, ...added.map(o => [o.Id, o])]), su = byKey(r.superuniques, 'Superunique');
    assert.equal(added.length, r.copies.length);
    assert.equal(mon.size, r.monstats.rows.length, 'unique ids');
    added.forEach((o, i) => assert.equal(Number(o['*hcIdx']), firstNew + i));
    for (const f of FIXED) assert.deepEqual(su.get(f), su0.get(f), f);
    // The same monsters, each once.
    assert.deepEqual(NAMED_MONSTER_SLOTS.map(s => su.get(s.superunique).Name).sort(), NAMED_MONSTER_SLOTS.map(s => su0.get(s.superunique).Name).sort());
    for (const [key, row] of su0) for (const col of ['Superunique', 'hcIdx', 'AutoPos', 'Stacks', 'Replaceable', ...t0.superuniques.headers.filter(h => h.startsWith('TC'))]) {
      assert.equal(su.get(key)[col], row[col], `${key} ${col}`);
    }
    const byMove = new Map(r.moves.map(m => [m.slot.superunique, m]));
    for (const s of NAMED_MONSTER_SLOTS) {
      const m = byMove.get(s.superunique);
      if (!m) { assert.deepEqual(su.get(s.superunique), su0.get(s.superunique)); continue; }
      const now = mon.get(su.get(s.superunique).Class), there = mon0.get(su0.get(s.superunique).Class), from = mon0.get(su0.get(m.monster).Class);
      assert.equal(now.Id, m.id);
      assert.equal(now.Level, there.Level);
      assert.equal(now.MonStatsEx, from.MonStatsEx);
      assert.equal(now.BaseId, from.BaseId);
      assert.equal(shape.get(now.MonStatsEx).SizeX, shape.get(there.MonStatsEx).SizeX);
      if (isCaster(from, missiles)) assert.ok(Number(there.Level) >= Number(from.Level) - CASTER_LEVEL_DROP, `${m.monster} at ${s.superunique}`);
      assert.equal(r.graphics[now.Id], graphics0[from.Id]);
      assert.ok(r.graphics[now.Id]);
      assert.equal(r.destinationActs.get(now.Id), s.act);
      assert.ok(strings.has(m.nameKey), m.nameKey);
      // The pack is what the monster had at home, at the new spot's level.
      if (from.minion1 && from.minion1 !== from.Id) {
        const pack = mon.get(now.minion1), home = mon0.get(from.minion1);
        assert.equal(pack.BaseId, home.BaseId);
        assert.equal(pack.Level, there.Level);
        assert.ok(r.graphics[pack.Id]);
      } else assert.equal(now.minion1, '');
      if (Number(there.Level) < 6) assert.ok(Number(su.get(s.superunique).MaxGrp) <= Math.max(5, Number(su0.get(s.superunique).MaxGrp)));
      seen.get(s.superunique).add(m.monster);
      moved++;
      if (NAMED_MONSTER_SLOTS.find(x => x.superunique === m.monster).act !== s.act) abroad++;
    }
  }
  const total = SEEDS * NAMED_MONSTER_SLOTS.length;
  assert.ok(moved / total > 0.85);
  console.log(`  moved: ${(100 * moved / total).toFixed(1)}%, to another act: ${(100 * abroad / total).toFixed(1)}%`);
  console.log(`  choices per spot: ${[...seen].map(([k, v]) => `${k} ${v.size}`).join(', ')}`);
  console.log(`  casters: ${NAMED_MONSTER_SLOTS.filter(s => isCaster(mon0.get(su0.get(s.superunique).Class), missiles)).map(s => s.superunique).join(', ')}`);
});

test('same seed, same result; Krampus keeps his slots', () => {
  assert.deepEqual(run(42), run(42));
  const reserved = new Set(KRAMPUS_SPAWNS.map(s => s.superunique));
  const su = byKey(run(42, reserved).superuniques, 'Superunique');
  for (const s of reserved) assert.deepEqual(su.get(s), su0.get(s));
});
