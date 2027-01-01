/** The Tree of Inifuss can be used whenever it matters: node --test scripts/verify-inifuss-tree.mjs */
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './lib/load-ts.mjs';

const { loadTxtFile } = load('src/lib/data-loader.ts');
const F = load('src/lib/randomizer/open-acts/fill.ts');
const { applyOpenActsShuffle, hostModes } = load('src/lib/randomizer/open-acts/apply.ts');
const { getWeekSeed } = load('src/lib/challenge/week.ts');
const copy = f => { const t = loadTxtFile(f); return { headers: [...t.headers], rows: t.rows.map(r => [...r]) }; };
const objects = loadTxtFile('objects.txt'), modes = hostModes(objects);
const tables = Object.fromEntries(['treasureclass:treasureclassex', 'monstats', 'superuniques'].map(x => x.split(':')).map(([k, f = k]) => [k, copy(`${f}.txt`)]));

/** The tree's InitFn and OperateFn in the finished table. */
function tree(shuffle) {
  const t = { objects: copy('objects.txt'), ...Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, { headers: v.headers, rows: v.rows.map(r => [...r]) }])) };
  applyOpenActsShuffle({ ...shuffle, bossDrops: [] }, t);
  const row = t.objects.rows.find(r => r[t.objects.headers.indexOf('Class')] === 'InifussTree');
  return [row[t.objects.headers.indexOf('InitFn')], row[t.objects.headers.indexOf('OperateFn')]];
}

test('an item in the tree can be reached by a starter character', () => {
  let held = 0, empty = 0;
  for (const pool of [1, 2, 3]) for (const openActs of [[2, 3], [2], []]) for (const bossLocations of [true, false]) {
    const opts = { startWithCube: false, bossLocations, openActs, pool, freeSpots: true };
    for (let seed = 1; seed <= 25; seed++) {
      const shuffle = F.shuffleOpenActs(seed * 7919, opts, modes);
      const item = shuffle.placements.get('inifuss-tree'), [init, operate] = tree(shuffle);
      // InitFn 9 shows a used tree once Cain is rescued. With the acts closed he isn't.
      if (!openActs.includes(2)) assert.equal(init, '9');
      else if (item) { held++; assert.equal(init, '0', `pool ${pool} seed ${seed} hides ${item}`); }
      // From pool 3 on an empty tree is clickable too, so looking at it gives nothing away.
      else assert.equal(init, pool >= 3 ? '0' : '9');
      // The Scroll's handler ignores the click once Cain is rescued, so nothing else may run it.
      // (Older pools can leave the Scroll there; Tristram is open without it.)
      if (openActs.includes(2) && init === '0' && item !== 'bks') assert.notEqual(operate, '12', `pool ${pool} seed ${seed}`);
      if (openActs.includes(2) && !item && pool >= 3) { empty++; assert.equal(operate, '19'); }
    }
  }
  assert.ok(held > 50 && empty > 20, `${held} seeds used the tree, ${empty} left it empty`);
});

test('challenge 18 is unchanged', () => {
  const shuffle = F.shuffleOpenActs(getWeekSeed(18), { startWithCube: false, bossLocations: true, openActs: [2, 3], pool: 1 }, modes);
  assert.ok(!shuffle.placements.has('inifuss-tree'));
  assert.equal(tree(shuffle)[0], '9');
});
