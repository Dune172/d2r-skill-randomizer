/**
 * Exploration options (src/lib/exploration.ts) end to end: links, cache keys, and the
 * finished mod with the named monster shuffle on.  node --test scripts/verify-exploration.mjs
 * The shuffle's own rules are covered over many seeds by verify-named-monsters.mjs.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import AdmZip from 'adm-zip';
import { load, root } from './lib/load-ts.mjs';

process.chdir(root); // the data loader reads data/ from the working directory
const ex = load('src/lib/exploration.ts');
const modOptions = load('src/lib/builder/mod-options.ts');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS, normalizeOpenActs } = load('src/lib/randomizer/open-acts/options.ts');
const { NAMED_MONSTER_SLOTS } = load('src/lib/randomizer/named-monsters.ts');
const { LOCATIONS } = load('src/lib/randomizer/open-acts/pool.ts');

const ON = { namedMonsters: true };
const OPTS = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true,
  playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: false,
  teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false,
  hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1,
  xpActs: [], xpDifficulties: [], raceMode: false, enemyShuffle: false,
  openActs: DEFAULT_OPEN_ACTS, mutationIds: [], customMutations: [],
  extras: { seasonal: false, anyClassItems: false },
};
const EXPEDITION = {
  enemyShuffle: true, xpMultiplier: 1.5, xpActs: [1, 2, 3, 4, 5], xpDifficulties: [1],
  openActs: { ...normalizeOpenActs({ shuffle: true, acts: [2, 3] }), pool: 3 },
};

async function build(seed, extra = {}) {
  const { zip } = await generateMod(seed, { ...OPTS, ...extra });
  const files = new Map(new AdmZip(zip).getEntries().map(e => [e.entryName, e.getData()]));
  const table = name => {
    const key = [...files.keys()].find(k => k.endsWith(`/data/global/excel/${name}`) || k.endsWith(`/data/global/excel/base/${name}`));
    assert.ok(key, `missing excel/${name}`);
    const [headers, ...rows] = files.get(key).toString('utf8').replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
    return new Map(rows.map(r => [r[0], Object.fromEntries(headers.map((h, i) => [h, r[i] ?? '']))]));
  };
  const json = name => files.has(name) ? JSON.parse(files.get(name).toString('utf8')) : undefined;
  return { files, table, json };
}
const changed = (a, b) => [...new Set([...a.files.keys(), ...b.files.keys()])]
  .filter(k => !a.files.has(k) || !b.files.has(k) || !a.files.get(k).equals(b.files.get(k))).map(k => k.split('/').pop()).sort();

test('defaults add nothing; the option round-trips; Race Mode turns it off', () => {
  assert.deepEqual(ex.normalizeExploration(undefined, false), ex.DEFAULT_EXPLORATION);
  assert.deepEqual(ex.normalizeExploration({ namedMonsters: '1' }, false), ex.DEFAULT_EXPLORATION);
  assert.deepEqual(ex.explorationParams(ex.DEFAULT_EXPLORATION), []);
  assert.equal(ex.explorationCacheSegment(ex.DEFAULT_EXPLORATION), '');
  assert.deepEqual(ex.explorationFeatureKeys(ex.DEFAULT_EXPLORATION), []);
  assert.deepEqual(ex.normalizeExploration(ON, true), ex.DEFAULT_EXPLORATION);
  const p = new URLSearchParams(ex.explorationParams(ON).join('&'));
  assert.deepEqual(ex.explorationFromParams(k => p.get(k), false), ON);
  assert.deepEqual(ex.explorationFromParams(k => p.get(k), true), ex.DEFAULT_EXPLORATION);
  assert.notEqual(ex.explorationCacheSegment(ON), '');

  const d = modOptions.DEFAULT_MOD_OPTIONS;
  assert.doesNotMatch(modOptions.optionParams(d), /namedMonsters/);
  const opts = { ...d, ...ON };
  assert.equal(modOptions.parseModOptions(new URLSearchParams(modOptions.optionParams(opts).slice(1))).namedMonsters, true);
  assert.deepEqual(ex.normalizeExploration(JSON.parse(modOptions.buildRandomizeBody('x', opts)), false), ON);
});

test('named monsters change only the monster tables', async () => {
  const plain = await build(4242), off = await build(4242, { exploration: ex.DEFAULT_EXPLORATION });
  assert.deepEqual(changed(plain, off), []);
  const on = await build(4242, { exploration: ON });
  const allowed = ['exploration.json', 'monpet.txt', 'monprop.txt', 'monsters.json', 'monstats.txt', 'superuniques.txt'];
  assert.deepEqual(changed(plain, on).filter(f => !allowed.includes(f)), []);
  // monprop holds the superunique auras: an aura monster in a new place gets a new level.
  const [m0, m1] = [plain.table('monstats.txt'), on.table('monstats.txt')];
  for (const [id, row] of m0) if (!id.startsWith('d2rr_')) assert.deepEqual(m1.get(id), row, id);
});

test('Expedition: every copy is scaled, playable and named in the spoilers', async () => {
  let onQuestSpot = 0;
  for (const seed of [7, 4242, 90210]) {
    const plain = await build(seed, EXPEDITION), on = await build(seed, { ...EXPEDITION, exploration: ON });
    const mon = on.table('monstats.txt'), before = plain.table('monstats.txt');
    const su = on.table('superuniques.txt'), su0 = plain.table('superuniques.txt');
    const graphics = JSON.parse([...on.files].find(([k]) => k.endsWith('/hd/character/monsters.json'))[1].toString('utf8'));
    const report = on.json('exploration.json').namedMonsters;
    assert.ok(report.length >= 20, `${report.length} moved`);
    // Same trees and quest items: only monsters differ.
    for (const f of ['skills.txt', 'charstats.txt', 'objects.txt', 'treasureclassex.txt', 'levels.txt', 'quests.json', 'vo.json'])
      assert.ok(!changed(plain, on).includes(f), `${f} changed`);

    for (const s of NAMED_MONSTER_SLOTS) {
      const row = su.get(s.superunique), was = su0.get(s.superunique), m = mon.get(row.Class);
      assert.ok(m && graphics[row.Class], `${row.Class} has a row and a model`);
      for (const c of Object.keys(row).filter(h => /^(TC|hcIdx|Superunique)/.test(h))) assert.equal(row[c], was[c], `${s.superunique} ${c}`);
      if (row.Class === was.Class) continue;
      // The place sets the level and, with the act's XP boost, the experience in Normal.
      const home = before.get(was.Class);
      assert.equal(m.Level, home.Level, `${s.superunique} level`);
      if (m.minion1) assert.ok(mon.has(m.minion1) && graphics[m.minion1], `${row.Class}'s pack`);
    }
    // The strip ran on the copies: none casts a skill its original doesn't in this same mod.
    for (const [id, row] of mon) {
      if (!/^d2rr_n\d/.test(id)) continue;
      const twins = [...mon.values()].filter(r => r.BaseId === row.BaseId && !r.Id.startsWith('d2rr_'));
      for (let i = 1; i <= 8; i++) if (row[`Skill${i}`]) assert.ok(twins.some(t => t[`Skill${i}`] === row[`Skill${i}`]), `${id} ${row[`Skill${i}`]}`);
    }
    // The quest spoiler names who stands there now.
    const by = new Map(report.map(r => [`${r.act}|${r.place}`, r]));
    for (const p of on.json('quest-shuffle.json').playthrough) {
      const old = LOCATIONS.find(l => l.name === p.location);
      if (old) {
        const slot = NAMED_MONSTER_SLOTS.find(s => s.superunique === old.superunique);
        assert.ok(!slot || su.get(slot.superunique).Class === su0.get(slot.superunique).Class, `${p.location} moved but the spoiler kept the old name`);
      } else {
        onQuestSpot++;
        const [name, place] = p.location.split(', in ');
        assert.ok([...by.values()].some(r => r.monster === name && r.place === place), p.location);
      }
    }
  }
  assert.ok(onQuestSpot > 0, 'no seed put a quest item on a moved monster');
});

test('spoiler setting, base game and refused combinations', async () => {
  const secret = await build(5, { ...EXPEDITION, openActs: { ...EXPEDITION.openActs, spoiler: false }, exploration: ON });
  assert.equal(secret.json('exploration.json'), undefined);
  assert.equal(secret.json('quest-shuffle.json'), undefined);
  const base = await build(5, { baseGame: true, exploration: ON });
  assert.ok(base.table('superuniques.txt').get('Bishibosh') && base.json('exploration.json').namedMonsters.length >= 20);
  await assert.rejects(build(5, { raceMode: true, exploration: ON }), /Race Mode/);
  await assert.rejects(build(5, { weeklyEnabled: true, weekNumber: 1, exploration: ON }), /challenges/);
});
