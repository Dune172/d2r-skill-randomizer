/**
 * The playtest switch (src/lib/playtest.ts): a tester's link carries it everywhere, and without
 * it a mod has none of what is in playtest: node --test scripts/verify-playtest.mjs
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import AdmZip from 'adm-zip';
import { load } from './lib/load-ts.mjs';

const { PLAYTEST_RELEASED, newRules, showsPlaytest } = load('src/lib/playtest.ts');
const ex = load('src/lib/exploration.ts');
const t = load('src/lib/tracker.ts');
const { buildPreview } = load('src/lib/randomizer/preview.ts');
const { loadSkillStrings } = load('src/lib/data-loader.ts');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { normalizeOpenActs } = load('src/lib/randomizer/open-acts/options.ts');
const ON = { ...ex.DEFAULT_EXPLORATION, playtest: true };
const openActs = { ...normalizeOpenActs({ shuffle: true, acts: [2, 3] }), pool: 3 };

test('the switch goes along in links, cache keys and options, and is off without them', () => {
  assert.equal(ex.DEFAULT_EXPLORATION.playtest, false);
  assert.deepEqual(ex.explorationParams(ON), ['playtest=1']);
  const back = ex.explorationFromParams(k => new URLSearchParams(ex.explorationParams(ON).join('&')).get(k));
  assert.deepEqual(back, ON);
  assert.deepEqual(ex.normalizeExploration({ playtest: true }), ON);
  assert.equal(ex.normalizeExploration({ playtest: '1' }).playtest, false);
  assert.notEqual(ex.explorationCacheSegment(ON), ex.explorationCacheSegment(ex.DEFAULT_EXPLORATION));
  assert.equal(ex.explorationCacheSegment(ex.DEFAULT_EXPLORATION), ''); // old links find the same mod
  assert.equal(showsPlaytest(true), true);
  assert.equal(showsPlaytest(false), PLAYTEST_RELEASED);
});

test('who gets the new rules', () => {
  assert.equal(newRules(0), PLAYTEST_RELEASED);
  assert.equal(newRules(0, false, true), true);
  assert.equal(newRules(0, true, true), false); // Archipelago
  for (const [week, on] of [[1, false], [19, false], [20, true], [21, true]]) assert.equal(newRules(week), on, `challenge ${week}`);
});

test('the tracker lists the Book of Skill for testers only', () => {
  const c = { ...ex.DEFAULT_EXPLORATION, seed: 1, openActs, startWithCube: false };
  const items = x => JSON.stringify(t.questTracked(x));
  assert.equal(items(c) !== items({ ...c, playtest: true }), !PLAYTEST_RELEASED);
  assert.equal(t.parseTracker(t.trackerHref({ ...c, playtest: true }).split('/tracker')[1]).playtest, true);
});

const OPTS = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true, playersEnabled: false,
  playersCount: 1, playersActs: [], startingTeleportStaff: false, teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire',
  teleportStaffSpeed: false, hirelingAura: false, disableChat: false, startingHoradricCube: false, xpMultiplier: 1, xpActs: [],
  xpDifficulties: [], raceMode: false, enemyShuffle: false, openActs, mutationIds: [], customMutations: [], extras: { seasonal: false, anyClassItems: false },
};
const names = new Map(loadSkillStrings().map(s => [s.Key, s.enUS])), trees = {};
for (const playtest of [false, true]) test(`seed 3 with playtest ${playtest}: the preview shows the mod's own trees`, async () => {
  const { zip, modName } = await generateMod(3, { ...OPTS, exploration: { ...ex.DEFAULT_EXPLORATION, playtest } });
  const table = f => {
    const [h, ...rows] = new AdmZip(zip).getEntry(`${modName}.mpq/data/global/excel/${f}`).getData().toString('utf8').split(/\r?\n/).filter(Boolean).map(l => l.split('\t'));
    return rows.map(r => Object.fromEntries(h.map((k, n) => [k, r[n]])));
  };
  const desc = new Map(table('skilldesc.txt').map(r => [r.skilldesc, r])), inMod = {};
  for (const r of table('skills.txt')) if (r.charclass) {
    const d = desc.get(r.skilldesc);
    (inMod[r.charclass] ??= []).push(`${d.SkillRow},${d.SkillColumn} ${names.get(d['str name'])}`);
  }
  const shown = Object.fromEntries(buildPreview({ seed: 3, playtest, mutationIds: [] }).classes.map(c =>
    [c.code, c.tabs.flatMap(tab => tab.skills.map(k => `${k.row},${k.col} ${k.name}`)).sort()]));
  for (const c of Object.keys(shown)) assert.deepEqual(shown[c], inMod[c].sort(), c);
  trees[playtest] = JSON.stringify(shown);
});

test('the two differ, so the switch does reach the trees', () => {
  if (!PLAYTEST_RELEASED) assert.notEqual(trees.false, trees.true);
});

test('the tester key is kept as a hash, and the page is private', () => {
  const src = fs.readFileSync('src/lib/challenge/early-access.ts', 'utf8');
  assert.match(src, /'[0-9a-f]{64}': 'playtest'/);
  const { earlyAccess } = load('src/lib/challenge/early-access.ts');
  assert.equal(earlyAccess('not-a-key').status, 'invalid');
  if (process.env.PLAYTEST_KEY) {
    assert.ok(src.includes(createHash('sha256').update(process.env.PLAYTEST_KEY).digest('hex')));
    assert.equal(earlyAccess(process.env.PLAYTEST_KEY).status, PLAYTEST_RELEASED ? 'released' : 'playtest');
  }
  assert.match(fs.readFileSync('src/app/early/[key]/page.tsx', 'utf8'), /index: false/);
});
