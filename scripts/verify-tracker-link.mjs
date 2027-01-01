/**
 * The tracker's game link: a simulated playthrough of a real mod must fill the tracker with
 * exactly what the mod's spoiler files say, and nothing before the player gets there.
 *   node --test scripts/verify-tracker-link.mjs          (builds seed 7 into a temp folder)
 *   CROSS_ACTS=1 node --test scripts/verify-tracker-link.mjs   (the same, with dungeons from other acts)
 *   ENTRANCES=0 node --test scripts/verify-tracker-link.mjs    (entrances not shuffled, nor ordinary monsters)
 *   MOD_DIR=<mods/seedN> node --test scripts/verify-tracker-link.mjs   (an installed mod)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import AdmZip from 'adm-zip';
import { load, root } from './lib/load-ts.mjs';
import { NOTHING_AFTER_MS, factsFrom, readLog, readMod } from './lib/tracker-facts.mjs';

process.chdir(root);
const { ENTRANCES } = load('src/lib/randomizer/entrance-shuffle.ts');
const { NAMED_MONSTER_SLOTS } = load('src/lib/randomizer/named-slots.ts');
const { ITEMS, activeLocations } = load('src/lib/randomizer/open-acts/pool.ts');
const { normalizeOpenActs } = load('src/lib/randomizer/open-acts/options.ts');
const { BOOK } = load('src/lib/randomizer/open-acts/book.ts');
const t = load('src/lib/tracker.ts');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tracker-link-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
let dir = process.env.MOD_DIR;
const entrances = process.env.ENTRANCES !== '0';
if (!dir) {
  const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
  const { zip, modName } = await generateMod(7, {
    classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true, playersEnabled: false,
    playersCount: 1, playersActs: [], startingTeleportStaff: false, teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire',
    teleportStaffSpeed: false, hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1, xpActs: [],
    xpDifficulties: [], raceMode: false, enemyShuffle: entrances, mutationIds: [], customMutations: [],
    exploration: { namedMonsters: true, entrances, crossActs: process.env.CROSS_ACTS === '1', clues: true, goal: 'baal', playtest: true },
    openActs: { ...normalizeOpenActs({ shuffle: true, acts: [2, 3] }, false), pool: 3 }, extras: { seasonal: false, anyClassItems: false },
  });
  dir = path.join(tmp, modName);
  new AdmZip(zip).extractAllTo(dir);
}
const mod = readMod(dir);
const json = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const quest = json('quest-shuffle.json'), world = json('exploration.json');
/** The tracker's options for this mod. */
const config = {
  ...t.parseTracker(`#seed=7&shuffleQuests=1&questBosses=${Number(quest.bossesHoldItems)}&cube=${Number(quest.startWithCube)}&openActs=${quest.openActs}&pool=${quest.poolVersion}`),
  entrances: !!world.entrances, namedMonsters: !!world.namedMonsters,
  crossActs: !!world.entrances?.some(e => ENTRANCES.find(d => d.dungeonName === e.leadsTo).act !== e.act),
};
assert.equal(config.crossActs, process.env.MOD_DIR ? config.crossActs : process.env.CROSS_ACTS === '1');
const spots = activeLocations({ startWithCube: quest.startWithCube, bossLocations: quest.bossesHoldItems, openActs: quest.openActs, pool: quest.poolVersion });
const itemByName = new Map([...Object.values(ITEMS), BOOK].map(i => [i.name, i.code]));

const classId = code => {
  let n = 0;
  for (const f of ['weapons', 'armor', 'misc']) {
    const [h, ...rows] = fs.readFileSync(`data/txt/${f}.txt`, 'latin1').split(/\r?\n/).filter(Boolean).map(l => l.split('\t'));
    for (const r of rows) { if (r[h.indexOf('name')] === 'Expansion') continue; if (r[h.indexOf('code')] === code) return n; n++; }
  }
  throw new Error(code);
};

/** What the spoiler says each spot holds. */
const holds = new Map(quest.playthrough.map(p => {
  const spot = spots.find(l => {
    if (l.kind === 'boss' && NAMED_MONSTER_SLOTS.some(s => s.superunique === l.superunique)) {
      const slot = NAMED_MONSTER_SLOTS.find(s => s.superunique === l.superunique);
      const who = NAMED_MONSTER_SLOTS.find(s => s.superunique === mod.slots.find(m => m.slot === slot.superunique).monster).name;
      if (who !== slot.name) return p.location === `${who}, in ${slot.place}`;
    }
    return p.location === l.name;
  });
  assert.ok(spot, `spoiler spot not matched: ${process.env.MOD_DIR ? '(hidden)' : p.location}`);
  return [spot.id, itemByName.get(p.item)];
}));

function playthrough() {
  let ms = 1_000_000; const log = [];
  const say = (ev, f = {}, step = 1000) => log.push({ ev, ms: ms += step, ...f });
  say('char');
  for (const e of ENTRANCES) {
    say('area', { areaId: e.field });
    say('area', { areaId: Number([...mod.doors.keys()].find(k => k.startsWith(`${e.field}>`) && mod.doors.get(k).key === String(e.dungeon)).split('>')[1]) });
    say('area', { areaId: 1 });
  }
  for (const s of mod.slots) say('meet', { monster: s.row, areaId: s.areas[0], su: true });
  for (const l of spots) {
    const m = mod.spots.find(x => x.id === l.id), at = { x: 500, y: 500 };
    if (m.obj !== undefined) say('open', { obj: m.obj, areaId: 1, ...at }, 20_000);
    else say('kill', { monster: m.row, areaId: m.named?.areas[0] ?? 1, su: true, ...at }, 20_000);
    if (holds.has(l.id)) {
      say('drop', { classId: classId(holds.get(l.id)), x: 505, y: 497 });
      say('pickup', { classId: classId(holds.get(l.id)), where: 'inventory' }, 3000);
    }
  }
  say('left', {}, 20_000);
  return log;
}

test('a full playthrough fills in exactly what the spoiler files say', () => {
  const notes = t.applyFacts(t.NO_NOTES, t.relevantFacts(config, factsFrom(playthrough(), mod)));
  assert.equal(Object.keys(notes.doors).length, config.entrances ? ENTRANCES.length : 0);
  assert.deepEqual(notes.kills, []); // no bounty hunt, so a kill is nothing to note
  if (config.entrances) {
    const told = ENTRANCES.map(e => [e.fieldName, e.dungeonName, ENTRANCES.find(d => String(d.dungeon) === notes.doors[e.dungeon]).dungeonName].join('|'));
    assert.deepEqual(told.sort(), world.entrances.map(e => [e.field, e.normally, e.leadsTo].join('|')).sort());
  }
  const inPlay = t.monstersInPlay(config);
  assert.equal(Object.keys(notes.monsters).length, inPlay.length); // across acts, four have no home and no row on the page
  assert.deepEqual(inPlay.map(s => `${NAMED_MONSTER_SLOTS.find(m => m.superunique === notes.monsters[s.superunique]).name}|${s.place}`).sort(),
    // The spoiler lists only those that moved: anyone else is at home.
    [...world.namedMonsters.map(m => `${m.monster}|${m.place}`), ...inPlay
      .filter(s => !world.namedMonsters.some(m => m.monster === s.name)).map(s => `${s.name}|${s.place}`)].sort());
  for (const l of spots) assert.equal(notes.spots[l.id], holds.get(l.id) ?? t.EMPTY, l.id);
  // Only the items you need have a box to tick; the rest show on their quest spot.
  const { needed } = t.questTracked(config);
  assert.deepEqual([...notes.have].sort(), [...holds.values()].filter(i => needed.includes(i)).sort());
});

test('nothing is told before it happens', () => {
  const log = playthrough();
  assert.deepEqual(factsFrom([], mod), []);
  assert.deepEqual(factsFrom(log, mod, 0), []);
  for (let n = 1; n < log.length; n += 7) {
    const facts = factsFrom(log.slice(0, n), mod, log[n - 1].ms);
    const seen = new Set(log.slice(0, n).map(e => e.areaId));
    for (const f of facts) {
      assert.ok(f.at <= log[n - 1].ms);
      // The value names the dungeon inside; the area the player was in is the door's own level.
      if (f.kind === 'door') assert.ok([...mod.doors].some(([k, v]) => v.key === f.key && v.value === f.value && k.split('>').every(id => seen.has(Number(id)))));
    }
  }
  // Standing in the field, or arriving by portal, says nothing about its door.
  const e = ENTRANCES[0], to = Number([...mod.doors].find(([k, v]) => k.startsWith(`${e.field}>`) && v.key === String(e.dungeon))[0].split('>')[1]);
  assert.deepEqual(factsFrom([{ ev: 'char', ms: 1 }, { ev: 'area', areaId: e.field, ms: 2 }, { ev: 'area', areaId: 1, ms: 3 }, { ev: 'area', areaId: to, ms: 4 }], mod), []);
});

test('unsure cases stay quiet', () => {
  const at = (ev, ms, f) => ({ ev, ms, ...f });
  const chest = mod.spots.find(s => s.id === 'cube-chest').obj;
  const open = at('open', 1000, { obj: chest, x: 10, y: 10 });
  const start = at('char', 1);
  const spotsOf = (log, now) => factsFrom(log, mod, now).filter(f => f.kind === 'spot').map(f => f.value);
  assert.deepEqual(spotsOf([start, open], 1000 + NOTHING_AFTER_MS - 1), []);
  assert.deepEqual(spotsOf([start, open], 1000 + NOTHING_AFTER_MS), [t.EMPTY]);
  const box = classId('box');
  assert.deepEqual(spotsOf([start, open, at('drop', 3000, { classId: box, x: 12, y: 9 })], 60_000), ['box']);
  assert.deepEqual(spotsOf([start, open, at('drop', 3000, { classId: box, x: 200, y: 9 })], 3500), []); // too far away
  assert.deepEqual(spotsOf([start, open, at('pickup', 2000, { classId: box, where: 'inventory' })], 60_000), ['box']);
  assert.deepEqual(factsFrom([start, at('pickup', 2, { classId: box, where: 'vendor' })], mod), []);
  // Without the super-unique flag a pack member isn't the boss: who lives here is known, a kill or an empty floor isn't.
  const pack = mod.slots.find(s => s.moved && !s.alone);
  const kinds = factsFrom([start, at('kill', 5, { monster: pack.row, areaId: pack.areas[0], su: false, x: 1, y: 1 })], mod, 60_000).map(f => f.kind);
  assert.deepEqual(kinds, ['monster']);
  // The leader's item can land nearer a pack member killed just before (seen in play): one item, and no empty spot.
  const holder = mod.spots.find(s => s.named?.moved && !s.named.alone), area = holder.named.areas[0];
  const fight = [start, at('kill', 1000, { monster: holder.row, areaId: area, su: false, x: 12, y: 10 }), at('kill', 5000, { monster: holder.row, areaId: area, su: true, x: 10, y: 10 }),
    at('drop', 5000, { classId: box, x: 13, y: 10 })];
  assert.deepEqual(spotsOf(fight, 60_000), ['box']);
  const elsewhere = [start, at('meet', 5, { monster: pack.row, areaId: 1, su: true })];
  assert.deepEqual(factsFrom(elsewhere, mod), []);
});

test('the page fills in each thing once and keeps corrections', () => {
  const door = { at: 10, kind: 'door', key: '8', value: '9' };
  let n = t.applyFacts(t.NO_NOTES, [door]);
  assert.equal(n.doors[8], '9');
  n = { ...n, doors: { 8: '12' } };
  assert.equal(t.applyFacts(n, [door]), n);
  const item = { at: 20, kind: 'spot', key: 'malus', value: 'box' };
  n = t.applyFacts(n, [door, item, { at: 30, kind: 'spot', key: 'malus', value: t.EMPTY }]);
  assert.equal(n.spots.malus, 'box');
  assert.equal(n.doors[8], '12');
  assert.deepEqual(t.readNotes(JSON.stringify(n)), n);
  assert.equal(t.readNotes('{"doors":{"8":"9"}}').linked, 0); // notes saved before the link existed
  const plain = '#seed=5&entrances=1';
  assert.equal(t.wantsLink(plain), false);
  assert.equal(t.wantsLink(`${plain}&live=1`), true);
  assert.equal(t.notesKey(t.parseTracker(`${plain}&live=1`)), t.notesKey(t.parseTracker(plain)));
});

test('a half-written log line is skipped', () => {
  const f = path.join(tmp, 'log.jsonl');
  fs.writeFileSync(f, '{"ev":"char","ms":1}\n{"ev":"ar');
  assert.equal(readLog(f).length, 1);
  assert.deepEqual(readLog(path.join(tmp, 'none')), []);
});
