/**
 * Exploration options (src/lib/exploration.ts) end to end: links, cache keys, and the
 * finished mod with the named monster and entrance shuffles on.  node --test scripts/verify-exploration.mjs
 * The shuffles' own rules are covered over many seeds by verify-named-monsters.mjs and
 * verify-entrance-shuffle.mjs.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import AdmZip from 'adm-zip';
import { load, root } from './lib/load-ts.mjs';

process.chdir(root); // the data loader reads data/ from the working directory
const { loadTxtFile } = load('src/lib/data-loader.ts');
const ex = load('src/lib/exploration.ts');
const modOptions = load('src/lib/builder/mod-options.ts');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS, normalizeOpenActs } = load('src/lib/randomizer/open-acts/options.ts');
const { NAMED_MONSTER_SLOTS } = load('src/lib/randomizer/named-monsters.ts');
const { ENTRANCES, ENTRANCE_QUEST_LINES, UNKNOWN_DUNGEON } = load('src/lib/randomizer/entrance-shuffle.ts');
const { bountyTargets } = load('src/lib/bounties.ts');
const { LOCATIONS } = load('src/lib/randomizer/open-acts/pool.ts');
const { TOWNSPEOPLE } = load('src/lib/randomizer/gossip-lines.ts');

const ON = { ...ex.DEFAULT_EXPLORATION, namedMonsters: true };
const DOORS = { ...ex.DEFAULT_EXPLORATION, entrances: true };
const BOTH = { ...ON, entrances: true };
const CROSS = { ...DOORS, crossActs: true };
const CLUES = { ...ex.DEFAULT_EXPLORATION, clues: true };
const BOUNTY = { ...ex.DEFAULT_EXPLORATION, goal: 'bounty' };
const ALL = { ...BOTH, clues: true, goal: 'bounty' };
const ALL_CROSS = { ...ALL, crossActs: true };
const EACH = [ON, DOORS, CROSS, BOTH, CLUES, BOUNTY, ALL, ALL_CROSS];
const KRAMPUS = 20; // src/lib/mutations/registry.ts: its names share monsters.json with the door text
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
  // As a playtester makes them: that is the only way to these options for now.
  const { zip } = await generateMod(seed, { ...OPTS, ...extra, exploration: { ...ex.DEFAULT_EXPLORATION, ...extra.exploration, playtest: true } });
  const files = new Map(new AdmZip(zip).getEntries().map(e => [e.entryName, e.getData()]));
  const table = name => {
    const key = [...files.keys()].find(k => k.endsWith(`/data/global/excel/${name}`) || k.endsWith(`/data/global/excel/base/${name}`));
    assert.ok(key, `missing excel/${name}`);
    const [headers, ...rows] = files.get(key).toString('utf8').replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
    return new Map(rows.map(r => [r[0], Object.fromEntries(headers.map((h, i) => [h, r[i] ?? '']))]));
  };
  const json = name => files.has(name) ? JSON.parse(files.get(name).toString('utf8')) : undefined;
  /** A string file from data/local/lng/strings (UTF-8 with a BOM). */
  const text = name => JSON.parse([...files].find(([k]) => k.endsWith(`/strings/${name}`))[1].toString('utf8').replace(/^\uFEFF/, ''));
  return { files, table, json, text };
}
/** They say which act the Book of Skill is in, and who can carry it depends on who lives where. */
const BOOK_LINES = ['qstsa2q11', 'qstsa2q12', 'A2Q1InitAtma'];
const changed = (a, b) => [...new Set([...a.files.keys(), ...b.files.keys()])]
  .filter(k => !a.files.has(k) || !b.files.has(k) || !a.files.get(k).equals(b.files.get(k))).map(k => k.split('/').pop()).sort();

test('defaults add nothing; the option round-trips', () => {
  assert.deepEqual(ex.normalizeExploration(undefined), ex.DEFAULT_EXPLORATION);
  assert.deepEqual(ex.normalizeExploration({ namedMonsters: '1' }), ex.DEFAULT_EXPLORATION);
  assert.deepEqual(ex.explorationParams(ex.DEFAULT_EXPLORATION), []);
  assert.equal(ex.explorationCacheSegment(ex.DEFAULT_EXPLORATION), '');
  assert.deepEqual(ex.explorationFeatureKeys(ex.DEFAULT_EXPLORATION), []);
  assert.equal(ex.explorationParams(ON).join('&'), 'namedMonsters=1'); // Stage 1 links and keys stay as they were
  assert.equal(ex.explorationCacheSegment(ON), ':named');
  assert.equal(ex.explorationCacheSegment(DOORS), ':doors');
  assert.equal(ex.explorationCacheSegment({ ...ON, crossActs: true }), ':named'); // nothing without entrances
  for (const o of EACH) {
    const p = new URLSearchParams(ex.explorationParams(o).join('&'));
    assert.deepEqual(ex.explorationFromParams(k => p.get(k)), o);
  }
  assert.equal(new Set([ex.DEFAULT_EXPLORATION, ...EACH].map(ex.explorationCacheSegment)).size, EACH.length + 1);

  const d = modOptions.DEFAULT_MOD_OPTIONS;
  assert.doesNotMatch(modOptions.optionParams(d), /namedMonsters|entrances|crossActs|clues|goal/);
  for (const o of EACH) {
    const opts = { ...d, ...o };
    const back = modOptions.parseModOptions(new URLSearchParams(modOptions.optionParams(opts).slice(1)));
    assert.deepEqual(ex.pickExploration(back), o);
    assert.deepEqual(ex.normalizeExploration(JSON.parse(modOptions.buildRandomizeBody('x', opts))), o);
  }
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
    for (const f of ['skills.txt', 'charstats.txt', 'objects.txt', 'treasureclassex.txt', 'levels.txt'])
      assert.ok(!changed(plain, on).includes(f), `${f} changed`);
    for (const f of ['quests.json', 'vo.json']) {
      const [a, b] = [plain, on].map(m => m.text(f).filter(e => !BOOK_LINES.includes(e.Key)));
      assert.deepEqual(a, b, f);
    }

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

/** Checks a finished mod's doors against its own spoiler list; returns levels.txt by id. */
function checkDoors(mod) {
  const levels = new Map([...mod.table('levels.txt').values()].map(r => [Number(r.Id), r]));
  const report = mod.json('exploration.json').entrances;
  const vis = r => [0, 1, 2, 3, 4, 5, 6, 7].map(i => Number(r[`Vis${i}`]));
  assert.equal(report.length, ENTRANCES.length);
  ENTRANCES.forEach((e, i) => {
    const r = report[i], to = ENTRANCES.find(d => d.dungeonName === r.leadsTo);
    assert.deepEqual([r.act, r.field, r.normally], [e.act, e.fieldName, e.dungeonName]);
    assert.ok(vis(levels.get(e.field)).includes(to.dungeon), `${r.field} leads to ${r.leadsTo}`);
    assert.ok(vis(levels.get(to.dungeon)).includes(e.field), `${r.leadsTo} leads back to ${r.field}`);
    assert.equal(levels.get(to.dungeon).LevelWarp === UNKNOWN_DUNGEON.key, to !== e, `${r.leadsTo} door text`);
  });
  const names = mod.text('monsters.json');
  const mine = names.filter(s => s.Key === UNKNOWN_DUNGEON.key || s.id === UNKNOWN_DUNGEON.id);
  assert.equal(mine.length, 1);
  assert.ok(Object.entries(mine[0]).every(([k, v]) => k === 'id' || k === 'Key' || v === UNKNOWN_DUNGEON.text));
  return levels;
}

/** Every level copy in a finished mod has a model and is the same monster as the one it stands in for. */
function checkCopies(plain, on) {
  // A mod without any option that edits levels.txt doesn't ship one: the game's own applies.
  const { headers, rows } = loadTxtFile('levels.txt');
  const vanilla = new Map(rows.map(r => [r[0], Object.fromEntries(headers.map((h, i) => [h, r[i] ?? '']))]));
  const ships = [...plain.files.keys()].some(k => k.endsWith('/excel/levels.txt'));
  const [l0, l1, m0, m1] = [ships ? plain.table('levels.txt') : vanilla, on.table('levels.txt'), plain.table('monstats.txt'), on.table('monstats.txt')];
  const models = JSON.parse([...on.files].find(([k]) => k.endsWith('/hd/character/monsters.json'))[1].toString('utf8'));
  let copies = 0;
  for (const [name, row] of l0) for (const [h, was] of Object.entries(row)) {
    const now = l1.get(name)[h];
    if (!/^u?mon\d+$/.test(h) || now === was) continue;
    copies++;
    const [a, b] = [m0.get(was), m1.get(now)];
    assert.ok(a && b && models[now], `${now} for ${was}`);
    for (const c of ['BaseId', 'NameStr', 'MonStatsEx', 'AI', 'TreasureClass', 'Skill1', 'A1MinD', 'minHP']) assert.equal(b[c], a[c], `${now} ${c}`);
    assert.notEqual(b.Level, a.Level);
  }
  assert.ok(copies > 20, `${copies} copies`);
  for (const [id, row] of m0) if (!id.startsWith('d2rr_') && id !== 'maggotqueen1') assert.deepEqual(m1.get(id), row, id);
}

/** Quest-log lines that still pair a shuffled dungeon with the field its door used to be in. */
const staleLines = mod => {
  const bare = s => s.replace(/^the /, '');
  return mod.text('quests.json').filter(s => ENTRANCES.some(e => s.enUS.includes(bare(e.dungeonName)) && s.enUS.includes(bare(e.fieldName))))
    .map(s => `${s.Key}: ${s.enUS}`);
};

test('entrances change only doors, their enemies\' levels, door text and the quest lines about them', async () => {
  const plain = await build(4242), on = await build(4242, { exploration: DOORS });
  const allowed = ['exploration.json', 'levels.txt', 'monpet.txt', 'monprop.txt', 'monstats.txt', 'monsters.json', 'quests.json', 'superuniques.txt'];
  assert.deepEqual(changed(plain, on).filter(f => !allowed.includes(f)), []);
  checkDoors(on);
  checkCopies(plain, on);
  assert.equal(on.json('exploration.json').namedMonsters, undefined);
  assert.deepEqual(staleLines(on), []);
  const text = new Map(on.text('quests.json').map(s => [s.Key, s.enUS]));
  for (const [key, line] of Object.entries(ENTRANCE_QUEST_LINES)) assert.equal(text.get(key), line);
});

test('entrances compose with the monster shuffle, quest hunt, mutations and base game', async () => {
  const [plain, both, noHints, krampus, base] = [
    await build(7, EXPEDITION), await build(7, { ...EXPEDITION, exploration: BOTH }),
    await build(7, { ...EXPEDITION, openActs: { ...EXPEDITION.openActs, hints: false }, exploration: DOORS }),
    await build(7, { mutationIds: [KRAMPUS], customMutations: [KRAMPUS], exploration: DOORS }),
    await build(7, { baseGame: true, exploration: DOORS }),
  ];
  for (const m of [both, noHints, krampus, base]) { checkDoors(m); assert.deepEqual(staleLines(m), []); }
  // The same monsters live in a dungeon, at another level (verify-dungeon-levels.mjs has the numbers).
  checkCopies(plain, both);
  const [a, b] = [plain.table('levels.txt'), both.table('levels.txt')];
  for (const [name, row] of a) for (const [h, v] of Object.entries(row)) if (b.get(name)[h] !== v) assert.match(h, /^(Vis\d|LevelWarp|MonLvl(Ex)?(\([NH]\))?|u?mon\d+)$/);
  // Same quest items in the same places, and the hunt's own hints win.
  const spots = m => m.json('quest-shuffle.json').playthrough.map(p => p.item ?? p.items);
  assert.deepEqual(spots(both), spots(plain));
  const lines = m => new Map(m.text('quests.json').map(s => [s.Key, s.enUS]));
  const [p, q] = [lines(plain), lines(both)];
  for (const [key, text] of q) if (text !== p.get(key) && !BOOK_LINES.includes(key)) assert.equal(text, ENTRANCE_QUEST_LINES[key], key);
  // Krampus's names and the door text share one file.
  assert.ok(krampus.text('monsters.json').some(s => s.id === 42000));
});

test('dungeons from other acts: the finished mod, its spoilers and its races agree', async () => {
  const { headers, rows } = loadTxtFile('levels.txt');
  const nameOf = new Map(rows.map(r => [Number(r[headers.indexOf('Id')]), r[headers.indexOf('LevelName')]]));
  const { GUESTS, ACT5_HOSTS, SPOTS_CLOSED_BY_GUESTS } = load('src/lib/randomizer/dungeon-guests.ts');
  const [doors, cross, full, race, base, off] = [
    await build(4242, { exploration: DOORS }), await build(4242, { exploration: CROSS }), await build(4242, { ...EXPEDITION, exploration: ALL_CROSS }),
    await build(4242, { ...EXPEDITION, raceMode: true, openActs: { ...EXPEDITION.openActs, spoiler: false }, exploration: ALL_CROSS }),
    await build(5, { baseGame: true, exploration: CROSS }), await build(4242, { exploration: { ...ex.DEFAULT_EXPLORATION, crossActs: true } }),
  ];
  assert.ok(![...doors.files.keys(), ...off.files.keys()].some(k => /lvl(maze|prest)\.txt$/.test(k)));
  assert.equal(off.json('exploration.json'), undefined);
  const allowed = ['exploration.json', 'levels.txt', 'lvlmaze.txt', 'lvlprest.txt', 'monpet.txt', 'monprop.txt', 'monstats.txt', 'monsters.json', 'superuniques.txt'];
  assert.deepEqual(changed(doors, cross).filter(f => !allowed.includes(f)), []);
  for (const m of [cross, full, race, base]) for (const f of ['lvlmaze', 'lvlprest']) assert.ok([...m.files.keys()].some(k => k.endsWith(`/${f}.txt`)), f);
  for (const m of [cross, full, base]) {
    // Each door opens onto a level of that name, and it leads back to the door's field.
    const levels = new Map([...m.table('levels.txt').values()].map(r => [Number(r.Id), r]));
    const monsters = m.table('monstats.txt'), models = JSON.parse([...m.files].find(([k]) => k.endsWith('/hd/character/monsters.json'))[1].toString('utf8'));
    const vis = r => [0, 1, 2, 3, 4, 5, 6, 7].map(i => Number(r[`Vis${i}`])).filter(Boolean);
    let abroad = 0;
    m.json('exploration.json').entrances.forEach((r, i) => {
      const e = ENTRANCES[i], to = ENTRANCES.find(d => d.dungeonName === r.leadsTo);
      const behind = vis(levels.get(e.field)).filter(id => levels.get(id).LevelName === nameOf.get(to.dungeon));
      assert.ok(behind.length && behind.some(id => vis(levels.get(id)).includes(e.field)), `${r.field} leads to ${r.leadsTo}`);
      if (to.act !== e.act) { abroad++; assert.ok(GUESTS.has(to.dungeon) && behind.every(id => levels.get(id).LevelWarp === UNKNOWN_DUNGEON.key)); }
      assert.ok(!ACT5_HOSTS.includes(to.dungeon));
    });
    assert.ok(abroad >= 8, `${abroad} dungeons abroad`);
    for (const r of levels.values()) for (const [h, v] of Object.entries(r)) if (v && /^[nu]?mon\d+$/.test(h)) assert.ok(monsters.get(v) && models[v], `${v} in ${r.Name}`);
  }
  // The four named monsters without a home are neither moved nor hunted.
  const closed = NAMED_MONSTER_SLOTS.filter(s => SPOTS_CLOSED_BY_GUESTS.has(s.superunique));
  const { namedMonsters, bounty } = full.json('exploration.json');
  for (const s of closed) {
    assert.ok(!namedMonsters.some(m => m.monster === s.name || m.place === s.place), s.name);
    assert.ok(!bounty.targets.some(t => t.monster === s.name), s.name);
  }
  // A race gets the same world and no answers.
  for (const f of ['levels.txt', 'lvlmaze.txt', 'lvlprest.txt', 'superuniques.txt']) assert.deepEqual([...race.table(f)], [...full.table(f)], f);
  assert.equal(race.json('exploration.json'), undefined);
  assert.equal(race.json('enemy-shuffle.json'), undefined);
});

test('clues and the bounty hunt change only what the townspeople say', async () => {
  const targets = bountyTargets(4242).map(t => t.name);
  const [plain, bounty, quest, clues, all] = [
    await build(4242), await build(4242, { exploration: BOUNTY }), await build(4242, EXPEDITION),
    await build(4242, { ...EXPEDITION, exploration: CLUES }), await build(4242, { ...EXPEDITION, exploration: ALL }),
  ];
  const cain = m => new Map(m.text('vo.json').map(s => [s.Key, s.enUS]));
  assert.deepEqual(changed(plain, bounty), ['exploration.json', 'vo.json']);
  assert.deepEqual(bounty.json('exploration.json').bounty.targets.map(t => t.monster), targets);
  assert.deepEqual(changed(quest, clues), ['vo.json']);
  const [q, c, a] = [cain(quest), cain(clues), cain(all)];
  const CAIN = /^Cain(Act[23])?Gossip\d$/, ROAD = / I would begin in [^.]+\.$/;
  const town = new Set(TOWNSPEOPLE.flatMap(p => [...p.keys, ...Object.values(p.untilDone).flat()]));
  for (const [key, line] of c) if (line !== q.get(key)) assert.ok(CAIN.test(key) || town.has(key), key);
  for (const key of town) assert.notEqual(c.get(key), q.get(key), key);
  // The bounty list alone is Cain's business.
  const hunt = cain(bounty), was = new Map(JSON.parse(readFileSync('data/local/strings/vo.json', 'utf8').replace(/^\uFEFF/, '')).map(s => [s.Key, s.enUS]));
  for (const [key, line] of hunt) if (line !== was.get(key)) assert.match(key, CAIN);
  // Every line of his ends with the same advice; the hints without it are checked below.
  const roads = new Set();
  for (const [key, line] of a) if (CAIN.test(key)) { roads.add(ROAD.exec(line)?.[0]); a.set(key, line.replace(ROAD, '')); }
  assert.ok(roads.size === 1 && !roads.has(undefined));
  // The count of items per act is still the first thing he can say in each act.
  for (const key of ['CainGossip1', 'CainAct2Gossip1', 'CainAct3Gossip1']) assert.equal(a.get(key), q.get(key));
  for (const key of ['CainGossip2', 'CainAct2Gossip2', 'CainAct3Gossip2']) for (const n of targets) assert.ok(a.get(key).includes(n), `${key} ${n}`);
  // His clues agree with the finished mod's own spoiler files.
  const { entrances, bounty: b, namedMonsters } = all.json('exploration.json');
  const said = [...a].filter(([k, v]) => /^Cain(Act[23])?Gossip/.test(k) && v !== q.get(k)).map(([, v]) => v);
  const paths = said.map(s => /(?:A|The dungeon) door in (.+) now leads to (.+)\.$/.exec(s)).filter(Boolean);
  const sightings = said.map(s => /speak of (.+)\. The fiend now haunts (.+)\.$/.exec(s)).filter(Boolean);
  assert.ok(paths.length >= 3 && sightings.length >= 1, said.join('\n'));
  for (const [, field, to] of paths) assert.ok(entrances.some(e => e.field === field && e.leadsTo === to && e.normally !== to), `${field} ${to}`);
  for (const [, name, place] of sightings) {
    assert.ok(b.targets.some(t => t.monster === name && t.place === place));
    assert.ok(namedMonsters.some(t => t.monster === name && t.place === place));
  }
});

/** Files outside the game data: spoilers, readme, shortcut, starter characters. */
test('clues without shuffled entrances: Cain tells where named monsters went', async () => {
  const QUIET = { ...ON, clues: true }, EXPED = { ...EXPEDITION, exploration: ON };
  const [named, told, questNamed, questTold, race] = await Promise.all([
    build(77, { exploration: ON }), build(77, { exploration: QUIET }),
    build(77, EXPED), build(77, { ...EXPED, exploration: QUIET }), build(77, { ...EXPED, exploration: QUIET, raceMode: true }),
  ]);
  const cain = m => new Map(m.text('vo.json').filter(s => /^Cain(Act[23])?Gossip\d$/.test(s.Key)).map(s => [s.Key, s.enUS.replace(/^\d+/, '')]));
  assert.deepEqual(changed(named, told), ['vo.json']);
  assert.deepEqual(changed(questNamed, questTold), ['vo.json']);
  for (const [mod, firstIsCount] of [[told, false], [questTold, true]]) {
    const { namedMonsters, entrances } = mod.json('exploration.json');
    assert.equal(entrances, undefined);
    let sightings = 0;
    for (const [key, line] of cain(mod)) {
      const m = /^Travelers speak of (.+?)\. The fiend now haunts (.+?)\.( I would begin in [^.]+\.)?$/.exec(line);
      if (m) { sightings++; assert.ok(namedMonsters.some(n => n.monster === m[1] && n.place === m[2]), line); }
      // The count of items comes once per act, not on every line he has left.
      else assert.match(line, firstIsCount && /Gossip1$/.test(key) ? /quest items you/ : /nothing you need in/, key);
    }
    assert.ok(firstIsCount ? sightings >= 3 : sightings === cain(mod).size, String(sightings));
  }
  // Racers hear the same.
  assert.deepEqual([...cain(race)], [...cain(questTold)]);
});

const loose = mod => [...mod.files.keys()].filter(k => !/\.mpq\//.test(k)).sort();

test('Race Mode: same world as the casual seed, and nothing in the zip gives it away', async () => {
  const RACE = { ...EXPEDITION, raceMode: true, openActs: { ...EXPEDITION.openActs, spoiler: false } };
  for (const seed of [4242, 31337]) {
    const [casual, plain, race, open] = [
      await build(seed, { ...EXPEDITION, exploration: ALL }), await build(seed, RACE), await build(seed, { ...RACE, exploration: ALL }),
      await build(seed, { ...RACE, openActs: EXPEDITION.openActs, exploration: ALL }),
    ];
    // Doors, monsters' places and Cain's lines come from the seed, not the mode.
    for (const f of ['levels.txt', 'superuniques.txt']) assert.deepEqual([...race.table(f)], [...casual.table(f)], f);
    assert.deepEqual(race.text('vo.json'), casual.text('vo.json'));
    assert.deepEqual(loose(race), loose(plain));
    assert.equal(race.json('exploration.json'), undefined);
    // The list of ordinary shuffled monsters never ships in a race, whatever the spoiler setting.
    assert.ok(casual.json('enemy-shuffle.json'));
    for (const m of [plain, race, open]) assert.equal(m.json('enemy-shuffle.json'), undefined);
    assert.deepEqual(open.json('exploration.json'), casual.json('exploration.json')); // asked for by hand
    assert.deepEqual(changed(race, open), ['exploration.json', 'quest-shuffle.json']);

    // Seven classes are Prayer filler: no monster, moved or not, may cast one of those rows.
    const skills = race.table('skills.txt'), prayer = skills.get('Prayer');
    const names = [...skills.keys()];
    const filler = new Set(names.filter(n => n !== 'Prayer' && prayer.aurastate && skills.get(n).aurastate === prayer.aurastate));
    assert.ok(filler.size > 100, `${filler.size} filler skills`);
    const cast = v => (/^\d+$/.test(v) ? names[Number(v)] : v);
    let copies = 0, casts = 0;
    for (const [id, row] of race.table('monstats.txt')) {
      if (/^d2rr_n\d/.test(id)) copies++;
      for (let i = 1; i <= 8; i++) if (row[`Skill${i}`]) { casts++; assert.ok(!filler.has(cast(row[`Skill${i}`])), `${id} casts ${cast(row[`Skill${i}`])}`); }
    }
    assert.ok(copies >= 20 && casts > 100, `${copies} copies, ${casts} casts`);
  }
});

test('Race Mode without shuffled quest items never lists the answers', async () => {
  // DEFAULT_OPEN_ACTS says spoiler: true, which only ever meant the quest items.
  for (const exploration of [BOTH, BOUNTY]) assert.equal((await build(5, { raceMode: true, exploration })).json('exploration.json'), undefined);
  const base = await build(5, { raceMode: true, baseGame: true, exploration: BOTH });
  assert.equal(base.json('exploration.json'), undefined);
});

test('spoiler setting, base game and refused combinations', async () => {
  const secret = await build(5, { ...EXPEDITION, openActs: { ...EXPEDITION.openActs, spoiler: false }, exploration: ON });
  assert.equal(secret.json('exploration.json'), undefined);
  assert.equal(secret.json('quest-shuffle.json'), undefined);
  const base = await build(5, { baseGame: true, exploration: ON });
  assert.ok(base.table('superuniques.txt').get('Bishibosh') && base.json('exploration.json').namedMonsters.length >= 20);
  for (const o of [ON, DOORS, CLUES, BOUNTY]) await assert.rejects(build(5, { weeklyEnabled: true, weekNumber: 1, exploration: o }), /challenges/);
});
