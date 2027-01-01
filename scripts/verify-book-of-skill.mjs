/**
 * The Book of Skill in the quest shuffle (open-acts/book.ts): exactly one monster carries
 * Radament's quest, its pack doesn't, and nothing else in the seed moves.
 *   node --test scripts/verify-book-of-skill.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import AdmZip from 'adm-zip';
import { load, root } from './lib/load-ts.mjs';

process.chdir(root);
const { loadTxtFile } = load('src/lib/data-loader.ts');
const { parseAnimData } = load('src/lib/anim/animdata-parser.ts');
const B = load('src/lib/randomizer/open-acts/book.ts');
const { shuffleOpenActs } = load('src/lib/randomizer/open-acts/fill.ts');
const { hostModes } = load('src/lib/randomizer/open-acts/apply.ts');
const { HINT_MAX_LENGTH } = load('src/lib/randomizer/open-acts/hints.ts');
const { normalizeOpenActs } = load('src/lib/randomizer/open-acts/options.ts');
const { NAMED_MONSTER_SLOTS, shuffleNamedMonsters } = load('src/lib/randomizer/named-monsters.ts');
const { SPOTS_CLOSED_BY_GUESTS } = load('src/lib/randomizer/dungeon-guests.ts');
const { LOCATIONS } = load('src/lib/randomizer/open-acts/pool.ts');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_EXPLORATION } = load('src/lib/exploration.ts');

const txt = f => { const t = loadTxtFile(f); return { headers: [...t.headers], rows: t.rows.map(r => [...r]) }; };
const records = t => new Map(t.rows.map(r => [r[0], Object.fromEntries(t.headers.map((h, i) => [h, r[i] ?? '']))]));
const TABLES = Object.fromEntries(['monstats', 'monstats2', 'superuniques', 'missiles', 'objects'].map(f => [f, txt(`${f}.txt`)]));
const fresh = f => ({ headers: TABLES[f].headers, rows: TABLES[f].rows.map(r => [...r]) });
const MODES = hostModes(TABLES.objects);
const OPTS = { pool: 3, bossLocations: true, openActs: [2, 3], startWithCube: false };

test('every family walks near its own pace as a carrier, and Radament keeps his', () => {
  const speed = new Map(parseAnimData(readFileSync('data/anim/animdata.d2')).map(r => [r.name, r.speed]));
  const mon = records(TABLES.monstats), look = records(TABLES.monstats2);
  // The game's walk: the base row's animation speed, scaled by Velocity over the base's.
  const walk = id => speed.get(`${mon.get(id).Code}WL${look.get(mon.get(id).MonStatsEx).BaseW || 'HTH'}`.toUpperCase()) / Number(mon.get(id).Velocity);
  const pace = family => walk('radament') / walk(family);
  assert.equal(pace(B.RADAMENT_STAND_IN), 1);
  for (const f of B.CARRIERS) assert.ok(pace(f) >= 0.9 && pace(f) <= 2.1, `${f} ${pace(f)}`);
  for (const f of B.SPARE_CARRIERS) assert.ok(pace(f) <= 3 && !B.CARRIERS.has(f), `${f} ${pace(f)}`);
});

// A test each, so they can run side by side with --test-name-pattern.
for (const named of [false, true]) for (const extra of [{}, { startWithCube: true }, { openActs: [] }]) {
  test(`one carrier, never a pack member, on a boss spot without a quest item: named ${named} ${JSON.stringify(extra)}`, () => {
    const opts = { ...OPTS, ...extra }, seen = new Map();
    let spare = 0;
    const seeds = 250;
    for (let seed = 1; seed <= seeds; seed++) {
      const t = { monstats: fresh('monstats'), superuniques: fresh('superuniques'), graphics: {} };
      if (named) shuffleNamedMonsters({ seed, ...t, monstats2: TABLES.monstats2, missiles: TABLES.missiles });
      const before = { mon: records(t.monstats), su: records(t.superuniques) };
      const shuffle = shuffleOpenActs(seed, opts, MODES), placed = new Map(shuffle.placements);
      const book = B.moveBook(seed, shuffle, opts, t);
      assert.ok(book, `seed ${seed}: the Book stayed with Radament`);
      assert.deepEqual(shuffle.placements, placed);
      assert.ok(!placed.has(book.location.id) && book.sphere >= 0);
      assert.ok(!SPOTS_CLOSED_BY_GUESTS.has(book.location.superunique));

      const mon = records(t.monstats), su = records(t.superuniques), row = mon.get(book.id), was = before.mon.get(book.source);
      assert.deepEqual([...mon.values()].filter(m => m.BaseId === 'radament').map(m => m.Id), [book.id]);
      assert.equal(mon.get('radament').BaseId, B.RADAMENT_STAND_IN);
      assert.equal(su.get(book.location.superunique).Class, book.id);
      assert.equal(row.minion1, was.minion1 || was.Id);
      assert.notEqual(mon.get(row.minion1).BaseId, 'radament');
      assert.equal(t.graphics[book.id], t.graphics[book.source] ?? book.source);
      // Nothing else changed, in either table.
      for (const [id, m] of before.mon) assert.deepEqual({ ...mon.get(id), BaseId: 0 }, { ...m, BaseId: 0 }, id);
      assert.equal(mon.size, before.mon.size + 1);
      for (const h of Object.keys(row)) if (!['Id', '*hcIdx', 'BaseId', 'NextInClass', 'minion1'].includes(h)) assert.equal(row[h], was[h], h);
      for (const [k, s] of before.su) assert.deepEqual({ ...su.get(k), Class: 0 }, { ...s, Class: 0 }, k);

      if (!B.CARRIERS.has(was.BaseId)) spare++;
      seen.set(book.location.id, (seen.get(book.location.id) ?? 0) + 1);
      for (const hints of [true, false]) {
        for (const line of Object.values(B.bookQuestLines(book, hints))) {
          assert.ok(line.length <= HINT_MAX_LENGTH);
          assert.equal(/Act I+\./.test(line), hints);
        }
        // Hints name an act, never the monster or the place.
        const text = Object.values({ ...B.bookQuestLines(book, hints), ...B.bookDialogue(book, hints) }).join(' ');
        assert.ok(!NAMED_MONSTER_SLOTS.some(s => text.includes(s.name) || text.includes(s.place)));
      }
    }
    console.log(`named ${named} ${JSON.stringify(extra)}: ${seen.size} spots, ${spare} of ${seeds} on a spare family, most used ${Math.max(...seen.values())}`);
    assert.ok(seen.size >= (named ? 12 : 6));
    assert.ok(spare <= seeds * 0.15, `${spare} spare`);
  });
}

const MOD = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true,
  playersEnabled: true, playersCount: 3, playersActs: [1, 2, 3], startingTeleportStaff: false,
  teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false,
  hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1.5,
  xpActs: [1, 2, 3, 4, 5], xpDifficulties: [1], raceMode: false, enemyShuffle: false,
  mutationIds: [], customMutations: [], extras: { seasonal: false, anyClassItems: false },
};
async function build(seed, openActs, extra = {}) {
  const { zip } = await generateMod(seed, { ...MOD, openActs, ...extra, exploration: { ...DEFAULT_EXPLORATION, playtest: true, ...extra.exploration } });
  const files = new Map(new AdmZip(zip).getEntries().map(e => [e.entryName, e.getData()]));
  const find = name => [...files].find(([k]) => `/${k}`.endsWith(`/${name}`))?.[1].toString('utf8').replace(/^\uFEFF/, '');
  const table = name => {
    const [headers, ...rows] = find(name).replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
    return records({ headers, rows });
  };
  return { find, table, json: name => JSON.parse(find(name)) };
}
const quests = (o, pool) => ({ ...normalizeOpenActs({ shuffle: true, acts: [2, 3], ...o }), ...(pool ? { pool } : {}) });
const holders = m => [...m.table('monstats.txt').values()].filter(r => r.BaseId === 'radament').map(r => r.Id);

test('finished mods: the carrier is scaled, drawn, listed and hinted at', async () => {
  for (const [seed, extra] of [[7, {}], [4242, { enemyShuffle: true, exploration: { ...DEFAULT_EXPLORATION, namedMonsters: true, entrances: true, crossActs: true, clues: true, playtest: true } }], [90210, { raceMode: true }]]) {
    const m = await build(seed, { ...quests({ spoiler: true }, 3) }, extra);
    const mon = m.table('monstats.txt'), su = m.table('superuniques.txt'), graphics = m.json('hd/character/monsters.json');
    const [id, ...more] = holders(m);
    assert.deepEqual(more, []);
    const row = mon.get(id), spot = [...su.values()].find(s => s.Class === id);
    assert.ok(spot && graphics[id], id);
    const pack = mon.get(row.minion1);
    assert.ok(pack && pack.BaseId !== 'radament');
    // Scaled once like the monster it was: in a pack of its own kind they match.
    if (pack.NameStr === row.NameStr && !pack.minion1) for (const c of ['Level', 'MinHP', 'MaxHP', 'Exp', 'MinHP(H)', 'Skill1']) assert.equal(row[c], pack[c], c);

    const entry = m.json('quest-shuffle.json').playthrough.filter(p => p.item === B.BOOK.name);
    assert.equal(entry.length, 1);
    const act = `Act ${'I'.repeat(entry[0].act)}`;
    assert.ok(NAMED_MONSTER_SLOTS.some(s => s.superunique === spot.Superunique && s.act === entry[0].act));
    const log = Object.fromEntries(m.json('quests.json').map(e => [e.Key, e]));
    for (const k of ['qstsa2q11', 'qstsa2q12']) for (const lang of ['enUS', 'deDE']) assert.ok(log[k][lang].includes(`somewhere in ${act}.`), k);
    assert.match(log.qstsa2q13.enUS, /Atma/);
    assert.ok(m.json('vo.json').find(e => e.Key === 'A2Q1InitAtma').enUS.match(new RegExp(`^50.*somewhere in ${act}\\.`, 's')));
  }
});

test('it stays with Radament where it must', async () => {
  // Frozen pools (challenges), and bosses that hold nothing.
  for (const o of [quests({}), quests({}, 2), quests({ bosses: false }, 3), { ...normalizeOpenActs({ acts: [2, 3] }) }]) {
    const m = await build(7, o);
    assert.deepEqual(holders(m), ['radament']);
    assert.equal(m.find('quests.json')?.includes('Book of Skill') ?? false, false);
  }
  // Only for playtesters, for now.
  const released = load('src/lib/playtest.ts').PLAYTEST_RELEASED;
  assert.equal(holders(await build(7, quests({}, 3), { exploration: { playtest: false } }))[0] === 'radament', !released);
  assert.ok(!LOCATIONS.some(l => l.vanilla === B.BOOK.code)); // no pool item: Archipelago's tables are as they were
});
