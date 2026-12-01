// The Archipelago mod endpoint's settings (src/lib/archipelago/mod-options.ts): a room made
// by an older apworld keeps its mod and its cache key, and junk never reaches the generator.
// Run: node --test scripts/verify-ap-mod-options.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file).exports;
  const mod = { exports: {} };
  modules.set(file, mod);
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('require', 'module', 'exports', code)(spec => load(`src/${spec.slice(2)}.ts`), mod, mod.exports);
  return mod.exports;
}
const { parseApModOptions, apModCacheSegment, apSlotCacheFlags } = load('src/lib/archipelago/mod-options.ts');

const BEFORE_0_9 = {
  keyItems: false, pooledStats: false, enemyShuffle: false, enablePrereqs: true, disableChat: false, seasonal: false,
  xpMultiplier: 1, xpActs: [1, 2, 3, 4, 5], xpDifficulties: [1, 2, 3], shuffleAmount: 100, teleportStaffLevel: 0,
  teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false, startingCube: true, anyClassItems: false,
  itemRando: 0, hirelingAura: true, openActs: [], hardcore: false, starterName: '',
};

test('a room from an older apworld keeps its mod and cache key', () => {
  for (const none of [undefined, null, {}, [], 'x']) assert.deepEqual(parseApModOptions(none), BEFORE_0_9);
  const s = parseApModOptions({ keyItems: true, pooledStats: true, xpMultiplier: 3, monsterShuffle: true, openActs: true });
  assert.deepEqual(s, { ...BEFORE_0_9, keyItems: true, pooledStats: true, enemyShuffle: true, xpMultiplier: 3, openActs: [2, 3] });
  assert.equal(apSlotCacheFlags(s), 'kpo');
  assert.equal(apModCacheSegment(s), '');
});

test('the new apworld at its defaults asks for that same mod', () => {
  const s = parseApModOptions({
    keyItems: false, pooledStats: true, xpMultiplier: 3.0, xpActs: [1, 2, 3, 4, 5], xpDifficulties: [1, 2, 3],
    monsterShuffle: true, openActs: true, openActsThrough: 3, hardcoreStarter: false, starterName: '',
    noPrerequisites: false, shuffleAmount: 100, disableChat: false, seasonal: false, teleportStaff: false,
    teleportStaffSource: 'Corpsefire', teleportStaffLevel: 1, teleportStaffSpeed: true, startingCube: true,
    anyClassItems: false, itemStats: 0, mercenaryAuras: true,
  });
  assert.deepEqual(s, { ...BEFORE_0_9, pooledStats: true, enemyShuffle: true, xpMultiplier: 3, openActs: [2, 3] });
  assert.equal(apSlotCacheFlags(s), 'po');
  assert.equal(apModCacheSegment(s), '');
});

test('every setting changes the mod, and those outside makeCacheKey change the key', () => {
  assert.equal(parseApModOptions({ mercenaryAuras: false }).hirelingAura, false);
  assert.equal(parseApModOptions({ startingCube: false }).startingCube, false);
  assert.deepEqual(parseApModOptions({ openActs: true, openActsThrough: 4 }).openActs, [2, 3, 4]);
  const keys = [{}, { shuffleAmount: 50 }, { anyClassItems: true }, { itemStats: 1 }, { itemStats: 2 },
    ...[2, 3, 4].map(n => ({ openActs: true, openActsThrough: n })), { openActs: true, hardcoreStarter: true },
    { openActs: true, starterName: 'Swan-ny' }]
    .map(o => { const s = parseApModOptions(o); return `${apModCacheSegment(s)}|${apSlotCacheFlags(s)}`; });
  assert.equal(new Set(keys).size, keys.length);
});

test('junk falls back, and Act V never opens', () => {
  for (const n of [0, 1, 5, 9, 'x', null]) assert.deepEqual(parseApModOptions({ openActs: true, openActsThrough: n }).openActs, [2, 3]);
  assert.equal(parseApModOptions({ openActs: false, openActsThrough: 4, hardcoreStarter: true, starterName: 'Abc' }).hardcore, false);
  assert.equal(parseApModOptions({ openActs: true, starterName: '../x' }).starterName, '');
  assert.equal(parseApModOptions({ xpMultiplier: 99 }).xpMultiplier, 3);
  assert.equal(parseApModOptions({ xpMultiplier: 'x' }).xpMultiplier, 1);
  assert.equal(parseApModOptions({ xpMultiplier: 3, xpActs: [] }).xpMultiplier, 1);
  assert.deepEqual(parseApModOptions({ xpMultiplier: 2.5, xpActs: [5, 1, 9, 'x'] }).xpActs, [1, 5]);
  const staff = parseApModOptions({ teleportStaff: true, teleportStaffLevel: 7, teleportStaffSource: 'Diablo' });
  assert.deepEqual([staff.teleportStaffLevel, staff.teleportStaffDropSource, staff.teleportStaffSpeed], [1, 'Corpsefire', true]);
});
