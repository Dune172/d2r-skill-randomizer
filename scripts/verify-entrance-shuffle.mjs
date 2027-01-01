/** Dungeon entrance shuffle against the bundled levels.txt: node --test scripts/verify-entrance-shuffle.mjs */
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './lib/load-ts.mjs';

const { loadTxtFile } = load('src/lib/data-loader.ts');
const { ENTRANCES, PASSAGE, PASSAGE_EXIT, dungeonFloors, shuffleEntrances } = load('src/lib/randomizer/entrance-shuffle.ts');
const { LOCATIONS } = load('src/lib/randomizer/open-acts/pool.ts');
const SEEDS = 2000;
const base = loadTxtFile('levels.txt');
const clone = t => ({ headers: [...t.headers], rows: t.rows.map(r => [...r]) });
const c = name => base.headers.indexOf(name);
const S = [0, 1, 2, 3, 4, 5, 6, 7];
const get = (t, id, name) => t.rows.find(r => Number(r[c('Id')]) === id)[c(name)];
const links = (t, id) => S.filter(i => Number(get(t, id, `Vis${i}`)) > 0 && Number(get(t, id, `Warp${i}`)) >= 0).map(i => Number(get(t, id, `Vis${i}`)));
const real = base.rows.map(r => Number(r[c('Id')])).filter(id => id > 0 && id <= 132);

/** Fields with a walking route from the Rogue Encampment that skips the passage. */
const BEFORE = new Set([2, 3, 4, 17]);

/** Every level reachable through doors from a set of starts. */
function reach(t, starts) {
  const seen = new Set(starts), queue = [...starts];
  while (queue.length) for (const to of links(t, queue.pop())) if (!seen.has(to)) { seen.add(to); queue.push(to); }
  return seen;
}

test('the entrance list matches the game data', () => {
  assert.equal(new Set(ENTRANCES.map(e => e.dungeon)).size, ENTRANCES.length);
  for (const e of ENTRANCES) {
    assert.equal(Number(get(base, e.field, 'Act')), e.act - 1);
    assert.equal(Number(get(base, e.dungeon, 'Act')), e.act - 1);
  }
  // Tristram stays open: its portal is an object in the Stony Field, not a door.
  assert.ok(!ENTRANCES.some(e => e.field === 38 || e.dungeon === 38));
});

test(`doors and way back over ${SEEDS} seeds`, () => {
  const fields = [...new Set(ENTRANCES.map(e => e.field))];
  const vanillaReach = reach(base, fields);
  const seen = ENTRANCES.map(() => new Set());
  let stayed = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const t = clone(base);
    const result = shuffleEntrances(seed * 7919, t);
    assert.equal(new Set(result.map(l => l.leadsTo.dungeon)).size, ENTRANCES.length, 'every dungeon used once');
    result.forEach((l, i) => {
      assert.equal(l.entrance.act, l.leadsTo.act);
      assert.ok(links(t, l.entrance.field).includes(l.leadsTo.dungeon));
      // Both exits of a temple go back to the same, right field.
      const up = links(t, l.leadsTo.dungeon).filter(id => fields.includes(id));
      assert.ok(up.length && up.every(id => id === l.entrance.field));
      seen[i].add(l.leadsTo.dungeon);
      if (l.leadsTo.field === l.entrance.field) stayed++;
    });
    // Every link still works both ways, and nothing became unreachable.
    for (const id of real) for (const to of links(t, id)) {
      if (links(base, id).length && links(base, to).includes(id)) assert.ok(links(t, to).includes(id), `${id} and ${to} on seed ${seed}`);
    }
    for (const e of ENTRANCES) assert.ok(links(t, e.dungeon).includes(result.find(l => l.leadsTo === e).entrance.field));
    assert.deepEqual(new Set(reach(t, fields)), vanillaReach);
    // From the Rogue Encampment you can always walk to the Dark Wood and beyond, without
    // needing the far end of the passage to get to its near end.
    const near = result.find(l => l.leadsTo.dungeon === PASSAGE).entrance.field;
    assert.ok(BEFORE.has(near), `the passage is in level ${near} on seed ${seed}`);
    assert.ok(links(t, PASSAGE).includes(PASSAGE_EXIT) && links(t, PASSAGE_EXIT).includes(PASSAGE));
    for (const e of ENTRANCES) assert.deepEqual(dungeonFloors(e, t), dungeonFloors(e, base));
    // Only Vis cells change, and never whether a slot is in use.
    t.rows.forEach((r, y) => r.forEach((v, x) => {
      if (v === base.rows[y][x]) return;
      assert.match(base.headers[x], /^Vis\d$/);
      assert.ok(Number(v) > 0 && Number(base.rows[y][x]) > 0);
    }));
  }
  const possible = i => ENTRANCES.filter(e => e.act === ENTRANCES[i].act
    && (e.dungeon !== PASSAGE || BEFORE.has(ENTRANCES[i].field))).length;
  seen.forEach((s, i) => assert.equal(s.size, possible(i), `${ENTRANCES[i].dungeonName}'s door reaches every dungeon allowed`));
  console.log(`  dungeons left behind their own field: ${(100 * stayed / SEEDS / ENTRANCES.length).toFixed(1)}%`);
  console.log(`  Blood Moor: ${[...seen[0]].map(d => ENTRANCES.find(e => e.dungeon === d).dungeonName).join(', ')}`);
});

test('same seed, same doors; hidden names only where a dungeon moved', () => {
  const a = clone(base), b = clone(base), h = clone(base);
  assert.deepEqual(shuffleEntrances(42, a), shuffleEntrances(42, b));
  assert.deepEqual(a, b);
  for (const l of shuffleEntrances(42, h, 'D2RR_Unknown')) {
    const moved = l.entrance !== l.leadsTo;
    assert.equal(get(h, l.leadsTo.dungeon, 'LevelWarp') === 'D2RR_Unknown', moved);
  }
});

test('no field is behind a quest gate', () => {
  // Gated quest spots sit in Tristram, the palace and Duriel's tomb: none is shuffled.
  const names = new Set(ENTRANCES.flatMap(e => [e.fieldName, e.dungeonName]));
  for (const l of LOCATIONS.filter(x => x.gate !== 'none')) assert.ok(!names.has(l.name), l.name);
});
