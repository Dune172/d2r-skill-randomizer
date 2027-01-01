/**
 * Player-picked mutations (Generate page): the shared rules in
 * src/lib/mutations/custom.ts, and every allowed combination applied to the real
 * data/txt tables through the shipped orchestrator.
 *
 * Run: node --test scripts/verify-custom-mutations.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const modules = new Map();
// In-memory TS loader running the actual implementation, with the '@/' alias.
function load(name) {
  const filename = path.resolve(root, name);
  if (modules.has(filename)) return modules.get(filename).exports;
  const module = { exports: {} };
  modules.set(filename, module);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const localRequire = spec => {
    if (!spec.startsWith('.') && !spec.startsWith('@/')) return require(spec);
    const target = spec.startsWith('@/') ? path.join(root, 'src', spec.slice(2)) : path.resolve(path.dirname(filename), spec);
    if (target.endsWith('.json')) return require(target);
    return load(fs.existsSync(`${target}.ts`) ? `${target}.ts` : path.join(target, 'index.ts'));
  };
  new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
  return module.exports;
}

const custom = load('src/lib/mutations/custom.ts');
const { MUTATIONS, EXCLUSIVE_MUTATION_PAIRS, WEEKLY_MUTATIONS, getMutationIds } = load('src/lib/mutations/registry.ts');
const orchestrator = load('src/lib/randomizer/mutations/index.ts');
const { loadTxtFile } = load('src/lib/data-loader.ts');
const { makeCacheKey } = load('src/lib/zip-cache.ts');

const {
  PICKABLE_MUTATION_IDS, normalizeMutationIds, findMutationConflict, findConflictingPair,
  encodeMutationParam, parseMutationParam, mutationCacheSegment, mutationSavepathSuffix,
  mutationOptionConflict, validateMutations, mutationFeatureKeys,
} = custom;

test('every registry mutation but the challenge-only ones is pickable', () => {
  const all = Object.keys(MUTATIONS).map(Number).sort((a, b) => a - b);
  // Forgotten Arts (19), Krampus Is Coming (20), Cold Snap (21), Holy Cow (22),
  // Hunting Season (23) and Soulmates (24) are challenge-only.
  assert.deepEqual(PICKABLE_MUTATION_IDS, all.filter(id => ![19, 20, 21, 22, 23, 24, 25, 26].includes(id)));
  for (const id of PICKABLE_MUTATION_IDS) {
    assert.ok(fs.existsSync(path.join(root, 'public/mutations', `${MUTATIONS[id].id}.webp`)), `image for ${id}`);
  }
});

test('normalize keeps pickable ids only, deduped and sorted', () => {
  assert.deepEqual(normalizeMutationIds([7, '5', 5, 19, 99, -1, 1.5, 'x', null, 1]), [1, 5, 7]);
  assert.deepEqual(normalizeMutationIds('1.5'), []);
  assert.deepEqual(normalizeMutationIds(undefined), []);
});

test('the share/download param round-trips', () => {
  assert.equal(encodeMutationParam([7, 1, 5, 5]), '1.5.7');
  assert.deepEqual(parseMutationParam('7.1.5.19.abc'), [1, 5, 7]);
  assert.deepEqual(parseMutationParam(null), []);
  assert.deepEqual(parseMutationParam(''), []);
  for (const ids of [[1], [2, 9, 13], PICKABLE_MUTATION_IDS]) {
    assert.deepEqual(parseMutationParam(encodeMutationParam(ids)), normalizeMutationIds(ids));
  }
});

test('no mutations leaves cache key, save folder and stats untouched', () => {
  assert.equal(mutationCacheSegment([]), '');
  assert.equal(mutationSavepathSuffix([]), '');
  assert.deepEqual(mutationFeatureKeys([]), []);
  assert.equal(mutationCacheSegment([1, 5, 7]), ':mut-v1:1.5.7');
  assert.equal(mutationSavepathSuffix([1, 5, 7]), '_m1-5-7');
  const KEY = /^[a-z0-9:-]{1,48}$/; // feature-stats key rule
  for (const k of mutationFeatureKeys(PICKABLE_MUTATION_IDS)) assert.match(k, KEY);
  // Different sets never share a key segment.
  assert.notEqual(mutationCacheSegment([1, 5]), mutationCacheSegment([1, 5, 7]));
  const base = makeCacheKey(42, 1, 0, [1, 2, 3, 4, 5], true, 'Corpsefire', false, false, true, 1, [1, 2, 3, 4, 5], [1, 2, 3], 0, false, false, true, false, false);
  assert.ok(!base.includes('mut-v1'));
});

test('conflict checks match EXCLUSIVE_MUTATION_PAIRS', () => {
  for (const [a, b] of EXCLUSIVE_MUTATION_PAIRS) {
    if (a === 19 || b === 19) continue;
    assert.equal(findMutationConflict(a, [b]), b);
    assert.equal(findMutationConflict(b, [a, 4]), a);
    assert.deepEqual(findConflictingPair([a, 4, b]), [a, b]);
    assert.match(validateMutations([a, b], {}), /can't be used together/);
  }
  assert.equal(findMutationConflict(4, [5, 7]), null);
  assert.equal(findConflictingPair([4, 5, 7]), null);
  assert.equal(validateMutations([4, 5, 7], {}), null);
});

test('option conflicts: House Always Wins vs quest shuffle, No Guard vs hand-placed defense skills', () => {
  assert.equal(mutationOptionConflict(9, {}), null);
  assert.match(mutationOptionConflict(9, { openActsShuffle: true }), /quest shuffle/);
  assert.equal(mutationOptionConflict(16, { buildSkills: ['Fire Bolt', 'Bone Armor'] }), null);
  assert.match(mutationOptionConflict(16, { buildSkills: ['Fire Bolt', 'Frozen Armor'] }), /Frozen Armor/);
  assert.equal(mutationOptionConflict(16, { openActsShuffle: true }), null);
  assert.match(validateMutations([4, 9], { openActsShuffle: true }), /House Always Wins/);
  assert.equal(mutationOptionConflict(6, { buildSkills: ['Might', 'Holy Freeze'] }), null);
  assert.match(mutationOptionConflict(6, { buildSkills: ['Might', 'Thorns'] }), /Thorns/);
});

test('Glass Cannon takes Thorns out of the shuffle: Generate picks and challenges from 18, not 3 or 17', () => {
  const thorns = (ids, week) => orchestrator.getMutationExcludedSkillsFor(ids, week).has('Thorns');
  assert.equal(thorns([6], 0), true, 'Generate page pick');
  assert.equal(thorns([2], 0), false, 'without Glass Cannon');
  for (let week = 1; week <= WEEKLY_MUTATIONS.length + 1; week++) {
    const ids = getMutationIds(week);
    assert.equal(thorns(ids, week), ids.includes(6) && week >= 18, `challenge ${week}`);
  }
  assert.equal(thorns(getMutationIds(17), 17), false, 'Shield Wall keeps its trees');
  assert.equal(thorns(getMutationIds(19), 19), true, 'Ruin');
  // Still a real skill name, so the placer actually drops it.
  assert.ok(loadTxtFile('skills.txt').rows.some(r => r[0] === 'Thorns'));
});

test('week-number wrappers match the id-based functions for every challenge', () => {
  const pre = () => ({ p: loadTxtFile('magicprefix.txt'), s: loadTxtFile('magicsuffix.txt') });
  for (let week = 0; week <= WEEKLY_MUTATIONS.length + 1; week++) {
    const ids = getMutationIds(week);
    assert.deepEqual([...orchestrator.getMutationExcludedSkills(week)], [...orchestrator.getMutationExcludedSkillsFor(ids, week)]);
    for (const slug of ['mystery-box', 'no-guard', 'forgotten-arts']) {
      assert.equal(orchestrator.isMutationActiveForWeek(week, slug), orchestrator.hasMutation(ids, slug));
    }
    if (ids.includes(2) || ids.includes(11)) {
      const a = pre(), b = pre();
      orchestrator.preApplyMagicAffixMutations(week, a.p, a.s);
      orchestrator.preApplyMagicAffixMutationsFor(ids, b.p, b.s);
      assert.deepEqual(a, b, `affix pre-hook, week ${week}`);
    }
  }
});

// ── Apply real combinations to data/txt ──────────────────────────────────────
const TABLES = {
  monstats: 'monstats', charstats: 'charstats', skills: 'skills', superuniques: 'superuniques',
  treasureclass: 'treasureclassex', experience: 'experience', armor: 'armor', weapons: 'weapons',
  misc: 'misc', uniqueitems: 'uniqueitems', magicprefix: 'magicprefix', magicsuffix: 'magicsuffix',
  levels: 'levels', hireling: 'hireling', monumod: 'monumod', monprop: 'monprop',
  cubemain: 'cubemain', itemtypes: 'itemtypes', itemstatcost: 'itemstatcost', properties: 'properties',
};
const base = Object.fromEntries(Object.entries(TABLES).map(([k, f]) => [k, loadTxtFile(`${f}.txt`)]));
const freshCtx = () => Object.fromEntries(Object.entries(base).map(([k, t]) => [k, { headers: [...t.headers], rows: t.rows.map(r => [...r]) }]));

/** Largest set with no exclusive pair (brute force over the pickable ids). */
function largestCompatibleSet() {
  const ids = PICKABLE_MUTATION_IDS;
  let best = [];
  for (let mask = 0; mask < 1 << ids.length; mask++) {
    const set = ids.filter((_, i) => mask & (1 << i));
    if (set.length > best.length && !findConflictingPair(set)) best = set;
  }
  return best;
}

test('the largest compatible set applies cleanly (no throw, no decimal cells)', () => {
  const set = largestCompatibleSet();
  assert.ok(set.length >= 12, `set size ${set.length}`);
  const ctx = freshCtx();
  orchestrator.applyMutations(set, ctx);
  // Spot checks that stacking really applied each mutation.
  const mh = ctx.monstats.headers;
  const changed = (table, col) => ctx[table].rows.some((r, i) => r[ctx[table].headers.indexOf(col)] !== base[table].rows[i][base[table].headers.indexOf(col)]);
  assert.ok(changed('monstats', 'Velocity') || changed('monstats', 'Run'), 'monster speed changed');
  assert.ok(mh.length === base.monstats.headers.length);
  assert.ok(changed('armor', 'durability') || changed('weapons', 'durability'), 'Entropy applied');
});

test('every allowed pair applies cleanly', () => {
  const ids = PICKABLE_MUTATION_IDS;
  let pairs = 0;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const set = [ids[i], ids[j]];
      if (findConflictingPair(set)) {
        assert.throws(() => orchestrator.applyMutations(set, freshCtx()), /Conflicting mutations/);
        continue;
      }
      assert.doesNotThrow(() => orchestrator.applyMutations(set, freshCtx()), `pair ${set}`);
      pairs++;
    }
  }
  assert.ok(pairs > 100, `${pairs} pairs`);
});

// ── December 2026 (Krampusnacht): challenge-only Krampus Is Coming + Cold Snap ──
const graphicsBase = JSON.parse(fs.readFileSync(path.join(root, 'data/hd/character/monsters.json'), 'utf8').replace(/^\uFEFF/, ''));
const cell = (t, row, col) => row[t.headers.indexOf(col)];
const findRow = (t, key, col = t.headers[0]) => t.rows.find(r => cell(t, r, col) === key);

test('December lineup applies cleanly to the real tables', () => {
  const ctx = { ...freshCtx(), monsterGraphics: { ...graphicsBase } };
  orchestrator.applyMutations(getMutationIds(18), ctx);
  const { monstats: ms, superuniques: su, monumod: mu, skills: sk, treasureclass: tc } = ctx;

  // Krampus: four superuniques, each a balanced goat-demon with a goat-man escort.
  const krampus = load('src/lib/randomizer/mutations/krampus.ts');
  const tcNames = new Set(tc.rows.map(r => r[0]));
  for (const spawn of krampus.KRAMPUS_SPAWNS) {
    const row = findRow(su, spawn.superunique, 'Superunique');
    const id = krampus.krampusId(spawn.act);
    assert.equal(cell(su, row, 'Class'), id, spawn.superunique);
    assert.equal(cell(su, row, 'Name'), krampus.KRAMPUS_NAME_KEY);
    assert.deepEqual(['Mod1', 'Mod2', 'Mod3'].map(c => cell(su, row, c)), ['18', '7', '5']);
    assert.deepEqual(['Utrans', 'Utrans(N)', 'Utrans(H)'].map(c => cell(su, row, c)), Array(3).fill(krampus.KRAMPUS_UTRANS), 'frost-white');
    for (const c of ['TC', 'TC(N)', 'TC(H)']) assert.ok(tcNames.has(cell(su, row, c)), `${spawn.superunique} ${c}`);
    for (const c of ['TC Desecrated', 'TC(N) Desecrated', 'TC(H) Desecrated']) {
      const v = cell(su, row, c);
      assert.ok(!v || tcNames.has(v), `${spawn.superunique} ${c} = ${v}`);
    }
    const m = findRow(ms, id);
    const vanillaClass = cell(base.superuniques, findRow(base.superuniques, spawn.superunique, 'Superunique'), 'Class');
    const dest = findRow(base.monstats, vanillaClass);
    assert.equal(cell(ms, m, 'BaseId'), 'goatman1');
    assert.equal(cell(ms, m, 'Level'), cell(base.monstats, dest, 'Level'), 'Normal level follows the spot');
    assert.equal(cell(ms, m, 'minion1'), krampus.krampusMinionId(spawn.act));
    assert.ok(findRow(ms, krampus.krampusMinionId(spawn.act)), 'minion row exists');
    assert.ok(ctx.monsterGraphics[id], 'HD token for Krampus');
    assert.ok(ctx.monsterGraphics[krampus.krampusMinionId(spawn.act)], 'HD token for his goat-men');
  }
  // His colour entry is his alone among superuniques, and in the shipped table only that
  // entry differs from the plain ones around it.
  assert.equal(su.rows.filter(r => cell(su, r, 'Utrans') === krampus.KRAMPUS_UTRANS).length, krampus.KRAMPUS_SPAWNS.length);
  assert.equal(cell(su, findRow(su, 'Nihlathak Boss', 'Superunique'), 'Utrans'), '27');
  const rand = JSON.parse(fs.readFileSync('data/krampus/randtransforms.json', 'utf8')).transforms;
  assert.equal(rand.length, 30);
  const colour = t => JSON.stringify({ ...t, name: '' });
  for (const i of [24, 25, 26, 29]) assert.equal(colour(rand[i]), colour(rand[27]), `entry ${i} plain`);
  assert.deepEqual([rand[28].colorAdjustment.y, rand[28].colorTint.w], [-1, 1], 'entry 28 frost-white');
  const hc = ms.rows.map(r => cell(ms, r, '*hcIdx')).filter(Boolean); // the Expansion divider is blank
  assert.equal(new Set(hc).size, hc.length, 'unique monstats hcIdx');

  // Tougher: 4x the life of his escort (both balanced from the same donor and spot),
  // a Holy Freeze aura and Fire Blast on attack, by this seed's skill ids.
  const skillIdOf = name => String(sk.rows.findIndex(r => r[0] === name));
  for (const spawn of krampus.KRAMPUS_SPAWNS) {
    const m = findRow(ms, krampus.krampusId(spawn.act)), goat = findRow(ms, krampus.krampusMinionId(spawn.act));
    for (const c of ['minHP', 'maxHP', 'MinHP(N)', 'MaxHP(H)']) {
      assert.equal(Number(cell(ms, m, c)), Math.round(Number(cell(ms, goat, c)) * 4), `${spawn.superunique} ${c} is 4x`);
    }
    assert.equal(cell(ms, goat, 'NameStr'), krampus.KRAMPUS_HELPER_KEY, "his escort are Krampus's Helpers");
    assert.equal(cell(ms, m, 'MonProp'), krampus.krampusMonprop(spawn.act));
    // The sack bursts: a 1-in-10 present, then the boss treasure class twice.
    const sack = findRow(tc, cell(su, findRow(su, spawn.superunique, 'Superunique'), 'TC'));
    assert.equal(sack[0], krampus.SACK_TC(spawn.tc[0]));
    assert.deepEqual(['Picks', 'Item1', 'Prob1', 'Item2', 'Prob2'].map(c => cell(tc, sack, c)),
      ['-3', krampus.presentChanceTc(10), '1', spawn.tc[0], '2']);
  }
  // One per act, every act; aura and bombs climb with act and difficulty.
  assert.deepEqual(krampus.KRAMPUS_SPAWNS.map(s => s.act), [1, 2, 3, 4, 5]);
  for (const spawn of krampus.KRAMPUS_SPAWNS) {
    const kp = findRow(ctx.monprop, krampus.krampusMonprop(spawn.act));
    ['', ' (N)', ' (H)'].forEach((d, k) => {
      const aura = String(krampus.AURA.level[k][spawn.act - 1]), bombs = String(krampus.BOMBS.level[k][spawn.act - 1]);
      assert.deepEqual(['prop1', 'par1', 'min1', 'max1'].map(c => cell(ctx.monprop, kp, c.replace(/\d$/, m => m + d))),
        ['aura', skillIdOf('Holy Freeze'), aura, aura], `act ${spawn.act} aura${d}`);
      assert.deepEqual(['prop2', 'par2', 'min2', 'max2'].map(c => cell(ctx.monprop, kp, c.replace(/\d$/, m => m + d))),
        ['att-skill', skillIdOf('Fire Trauma'), '20', bombs], `act ${spawn.act} fire bombs${d}`);
      // Cursed's fixed skill id is shuffled away, so the curse is a hit-skill with its odds.
      assert.deepEqual(['prop3', 'par3', 'min3', 'max3'].map(c => cell(ctx.monprop, kp, c.replace(/\d$/, m => m + d))),
        ['hit-skill', skillIdOf('Amplify Damage'), '75', String(krampus.CURSE.level[k][spawn.act - 1])], `act ${spawn.act} curse${d}`);
    });
  }
  const flat = a => a.flat();
  for (const table of [krampus.AURA.level, krampus.BOMBS.level]) {
    const seq = flat(table);
    assert.ok(seq.every((v, i) => i === 0 || v > seq[i - 1]), 'levels rise with every act and difficulty');
  }

  // The Wrapped Present: a lvl 1 unique small charm, the only cm1 unique a new character
  // can roll, in every class's starting items at unique quality.
  const ui = ctx.uniqueitems;
  const present = findRow(ui, krampus.PRESENT_NAME, 'index');
  assert.deepEqual(['code', 'lvl', 'spawnable'].map(c => cell(ui, present, c)), ['cm1', '1', '1']);
  assert.deepEqual([1, 2].map(i => [cell(ui, present, `prop${i}`), cell(ui, present, `min${i}`), cell(ui, present, `max${i}`)]), [['mag%', '10', '10'], [krampus.PRESENT_HINT_PROPERTY, '1', '1']], 'magic find, then the cube hint');
  // The hint: a text-only stat (descfunc 19, no value) with the string key, and its property.
  const isc = ctx.itemstatcost, hint = findRow(isc, krampus.PRESENT_HINT_STAT);
  assert.deepEqual(['descfunc', 'descval', 'descstrpos', 'Save Bits'].map(c => cell(isc, hint, c)), ['19', '0', krampus.PRESENT_HINT_KEY, '1']);
  const maxId = Math.max(...base.itemstatcost.rows.map(r => Number(cell(base.itemstatcost, r, '*ID')) || 0));
  assert.equal(cell(isc, hint, '*ID'), String(maxId + 1), 'next stat id');
  assert.ok(maxId + 1 < 511, 'within saved stat ids');
  const prop = findRow(ctx.properties, krampus.PRESENT_HINT_PROPERTY, 'code');
  assert.deepEqual(['func1', 'stat1'].map(c => cell(ctx.properties, prop, c)), ['1', krampus.PRESENT_HINT_STAT]);
  assert.deepEqual(ui.rows.filter(r => cell(ui, r, 'code') === 'cm1' && Number(cell(ui, r, 'lvl')) <= 1).map(r => r[0]), [krampus.PRESENT_NAME]);
  const cs = ctx.charstats;
  for (const r of cs.rows.filter(r => cell(cs, r, 'class') && cell(cs, r, 'class') !== 'Expansion')) {
    const slot = Array.from({ length: 10 }, (_, i) => i + 1).find(i => cell(cs, r, `item${i}`) === 'cm1');
    assert.ok(slot, `${cell(cs, r, 'class')} starts with the present`);
    assert.deepEqual([cell(cs, r, `item${slot}count`), cell(cs, r, `item${slot}quality`)], ['1', '7']);
  }
  // Cubed alone it unwraps into a random level-50 unique from the Gift Pool type
  // (weapons, armor, rings and amulets).
  const it = ctx.itemtypes, cm = ctx.cubemain;
  const gift = findRow(it, krampus.GIFT_TYPE, 'Code');
  assert.ok(gift, 'Gift Pool type');
  assert.equal(cell(it, gift, 'TreasureClass'), '0', 'no treasure classes of its own');
  for (const code of ['weap', 'armo', 'ring', 'amul']) {
    const row = findRow(it, code, 'Code');
    assert.ok([cell(it, row, 'Equiv1'), cell(it, row, 'Equiv2')].includes(krampus.GIFT_TYPE), `${code} is in the Gift Pool`);
    const vanilla = findRow(base.itemtypes, code, 'Code');
    assert.ok([cell(it, row, 'Equiv1'), cell(it, row, 'Equiv2')].includes(cell(base.itemtypes, vanilla, 'Equiv1') || krampus.GIFT_TYPE), `${code} keeps its own parent`);
  }
  assert.equal(it.rows.length, base.itemtypes.rows.length + 1, 'one new item type, appended');
  const unwrap = cm.rows.at(-1);
  assert.deepEqual(['enabled', 'numinputs', 'input 1', 'output', 'lvl'].map(c => cell(cm, unwrap, c)),
    ['1', '1', krampus.PRESENT_NAME, '"gift,uni"', String(krampus.GIFT_LEVEL)]);
  assert.equal(cm.rows.length, base.cubemain.rows.length + 1);

  // Presents drop: the always-a-present class (unique 1024, cm1) and its 1-in-N wrappers.
  const pt = findRow(tc, krampus.PRESENT_TC);
  assert.deepEqual(['Picks', 'Unique', 'Item1', 'Prob1'].map(c => cell(tc, pt, c)), ['1', '1024', 'cm1', '1']);
  for (const n of [10, 100, 10000]) {
    const w = findRow(tc, krampus.presentChanceTc(n));
    assert.deepEqual(['Picks', 'NoDrop', 'Item1', 'Prob1'].map(c => cell(tc, w, c)), ['1', String(n - 1), krampus.PRESENT_TC, '1']);
  }
  assert.equal(cell(ui, present, 'carry1'), '', 'presents stack: not carry-one');
  assert.equal(cell(ui, present, 'nolimit'), '1', 'can drop while another present is in the game');
  const slots = Array.from({ length: 10 }, (_, i) => i + 1);
  const entries = (t, r) => slots.map(i => [cell(t, r, `Item${i}`), Number(cell(t, r, `Prob${i}`)) || 0]).filter(([it]) => it);
  // Baseline: the tables as the lineup leaves them before Krampus (Dead Reckoning halves NoDrop).
  const pre = freshCtx();
  orchestrator.applyMutations(getMutationIds(18).filter(id => id < 20), pre);
  /** Per-kill chance of the present in a modified class, and a check that nothing else moved. */
  const check = (name) => {
    const now = findRow(tc, name), was = findRow(pre.treasureclass, name);
    const picks = Number(cell(tc, now, 'Picks')), before = Number(cell(pre.treasureclass, was, 'Picks'));
    const e = entries(tc, now), o = entries(pre.treasureclass, was);
    if (picks < 0) {
      // Inserted first, counted in Picks; the original entries follow unchanged.
      assert.equal(picks, before - 1, `${name} Picks`);
      assert.deepEqual(e.slice(1), o, `${name} keeps its entries`);
      const n = Number(/1 in (\d+)$/.exec(e[0][0])[1]);
      return 1 / n;
    }
    // Weighted: the original weights scaled by one factor, the present appended.
    assert.equal(picks, before, `${name} Picks`);
    assert.deepEqual(e.slice(0, -1).map(x => x[0]), o.map(x => x[0]), `${name} keeps its entries`);
    assert.equal(e.at(-1)[0], krampus.PRESENT_TC);
    const k = e[0][1] / o[0][1];
    assert.ok(Number.isInteger(k) && k >= 1, `${name} scale`);
    o.forEach(([, prob], i) => assert.equal(e[i][1], prob * k, `${name} ratio kept`));
    assert.equal(Number(cell(tc, now, 'NoDrop')) || 0, (Number(cell(pre.treasureclass, was, 'NoDrop')) || 0) * k, `${name} NoDrop ratio kept`);
    const total = (Number(cell(tc, now, 'NoDrop')) || 0) + e.reduce((t, [, w]) => t + w, 0);
    const one = e.at(-1)[1] / total;
    return 1 - (1 - one) ** Math.max(1, picks);
  };
  const near = (chance, n, what) => assert.ok(Math.abs(chance * n - 1) < 0.2, `${what}: 1 in ${(1 / chance).toFixed(0)}, want 1 in ${n}`);
  // Every class a monster names, by difficulty and boss status.
  const msCols = ms.headers.filter(h => /^TreasureClass/.test(h));
  let checked = 0;
  for (const r of base.monstats.rows) {
    if (!r[0] || r[0] === 'Expansion') continue;
    for (const c of msCols) {
      const name = cell(base.monstats, r, c);
      if (!name) continue;
      const boss = krampus.PRESENT_BOSSES.includes(r[0]) && /\((N|H)\)$/.test(c);
      const chance = check(name);
      // A class shared with a boss (or upgraded into one) gets the boss odds.
      if (boss) near(chance, 100, `${r[0]} ${c} ${name}`);
      else assert.ok(chance >= 1 / 10000 * 0.8, `${r[0]} ${c} ${name}: at least 1 in 10,000`);
      checked++;
    }
  }
  assert.ok(checked > 1000, 'monster classes checked');
  // Nightmare/Hell superuniques: 1 in 100 (Krampus's sacks carry their own 1 in 10).
  for (const r of base.superuniques.rows.filter(r => r[0])) {
    for (const c of ['TC(N)', 'TC(H)']) {
      const name = cell(su, findRow(su, r[0], 'Superunique'), c);
      if (!name || name.startsWith(krampus.SACK_TC(''))) continue;
      near(check(name), 100, `${r[0]} ${c}`);
    }
  }
  // An ordinary Normal monster: 1 in 10,000.
  near(check(cell(ms, findRow(ms, 'zombie1'), 'TreasureClass')), 10000, 'zombie1 Normal');

  // The game ignores an entry naming a treasure class defined further down the file.
  const tcRow = new Map(ctx.treasureclass.rows.map((r, i) => [r[0], i]));
  const itemCols = ctx.treasureclass.headers.map((h, i) => (/^Item\d+$/.test(h) ? i : -1)).filter(i => i >= 0);
  ctx.treasureclass.rows.forEach((r, i) => {
    for (const c of itemCols) if (tcRow.has(r[c])) assert.ok(tcRow.get(r[c]) < i, `${r[0]} names ${r[c]}, defined later`);
  });
  assert.ok(tcRow.get('D2RR Wrapped Present') > 0, 'row 0 cannot be named');

  // Cold Snap: Cold Enchanted wins unique picks (the game never rolls a champion row for a
  // unique, so champion stays empty); every superunique has it.
  const cold = findRow(mu, '18', 'id');
  assert.equal(cell(mu, cold, 'uniquemod'), 'cold');
  assert.equal(cell(mu, cold, 'champion'), '');
  for (const c of ['upick', 'upick (N)', 'upick (H)']) assert.equal(cell(mu, cold, c), '10000');
  for (const c of ['cpick', 'cpick (N)', 'cpick (H)']) assert.equal(cell(mu, cold, c), '');
  for (const row of su.rows.filter(r => cell(su, r, 'Class'))) {
    assert.ok(['Mod1', 'Mod2', 'Mod3'].some(c => cell(su, row, c) === '18'), `${row[0]} is Cold Enchanted`);
  }
  // Cold pierce 10: every hostile monster, in every difficulty; summons and mercenaries left out.
  // Only Fire Blast changes: its empty ItemEffect would keep Krampus's bombs from ever casting.
  const itemEffect = sk.headers.indexOf('ItemEffect');
  for (const n of ['Fire Trauma', 'Amplify Damage']) assert.equal(findRow(sk, n)[itemEffect], '1', `${n} can be cast by a stat`);
  assert.deepEqual(sk.rows.map(r => r.filter((_, i) => i !== itemEffect || r[0] !== 'Fire Trauma')),
    base.skills.rows.map(r => r.filter((_, i) => i !== itemEffect || r[0] !== 'Fire Trauma')), 'skills.txt otherwise untouched');
  const skillCols = t => t.rows.map(r => Array.from({ length: 10 }, (_, i) => cell(t, r, `Skill ${i + 1}`)));
  assert.deepEqual(skillCols(ctx.charstats), skillCols(base.charstats), 'starting skills untouched');
  const mp = ctx.monprop;
  const pierces = row => ['', ' (N)', ' (H)'].every(d => Array.from({ length: 6 }, (_, i) => i + 1)
    .some(i => cell(mp, row, `prop${i}${d}`) === 'pierce-cold' && cell(mp, row, `chance${i}${d}`) === '100'
      && cell(mp, row, `min${i}${d}`) === '10' && cell(mp, row, `max${i}${d}`) === '10'));
  const summons = new Set(base.skills.rows.map(r => cell(base.skills, r, 'summon')).filter(Boolean));
  const skip = new Set([...summons, 'roguehire', 'act2hire', 'act3hire', 'act5hire1', 'act5hire2']);
  for (const row of ms.rows.filter(r => r[0] && r[0] !== 'Expansion')) {
    const prop = cell(ms, row, 'MonProp');
    if (skip.has(row[0])) {
      assert.equal(prop, cell(base.monstats, findRow(base.monstats, row[0]) ?? [], 'MonProp') ?? '', `${row[0]} keeps its MonProp`);
      continue;
    }
    const target = findRow(mp, prop);
    assert.ok(target && pierces(target), `${row[0]} pierces cold (MonProp ${prop})`);
  }
  // Existing rows keep their own properties (Blood Raven's knockback, the Council's extra fire).
  const vanillaRaven = findRow(base.monprop, 'bloodraven').filter(Boolean);
  const raven = findRow(mp, 'bloodraven');
  assert.ok(vanillaRaven.includes('knock') && vanillaRaven.every(v => raven.includes(v)), 'Blood Raven keeps her knockback');
  assert.ok(pierces(findRow(mp, 'councilmember1')));
  assert.ok(!pierces(findRow(mp, 'irongolem')), 'the Iron Golem (a summon) is left alone');
});

test('Krampus and Cold Snap each apply alone, and Krampus refuses a second pass', () => {
  for (const id of [20, 21]) {
    assert.doesNotThrow(() => orchestrator.applyMutations([id], { ...freshCtx(), monsterGraphics: { ...graphicsBase } }), `mutation ${id}`);
  }
  const ctx = { ...freshCtx(), monsterGraphics: { ...graphicsBase } };
  orchestrator.applyMutations([20], ctx);
  assert.throws(() => orchestrator.applyMutations([20], ctx), /applied twice/);
  const cold = freshCtx();
  orchestrator.applyMutations([21], cold);
  assert.throws(() => orchestrator.applyMutations([21], cold), /applied twice/);
});

test('early-access testers can start with 10 presents, but only before a Krampus challenge starts', () => {
  const { resolveStartingPresents, startingPresentsCacheSegment } = load('src/lib/challenge/early-presents.ts');
  const before = new Date('2026-11-28T12:00:00Z'), after = new Date('2026-12-01T08:00:00Z');
  assert.equal(resolveStartingPresents(10, 18, before), 10, 'upcoming Krampusnacht');
  assert.equal(resolveStartingPresents(50, 18, before), 10, 'clamped');
  assert.equal(resolveStartingPresents(10, 18, after), 1, 'live challenge');
  assert.equal(resolveStartingPresents(10, 17, before), 1, 'no Krampus');
  assert.equal(resolveStartingPresents(undefined, 18, before), 1);
  assert.equal(resolveStartingPresents('abc', 18, before), 1);
  assert.equal(startingPresentsCacheSegment(1), '');
  assert.equal(startingPresentsCacheSegment(10), ':gifts10');
  const ctx = { ...freshCtx(), monsterGraphics: { ...graphicsBase }, presentCount: 10 };
  orchestrator.applyMutations(getMutationIds(18), ctx);
  const { headers: h, rows } = ctx.charstats;
  for (const row of rows) {
    if (!row[0] || row[0] === 'Expansion') continue;
    const slot = Array.from({ length: 10 }, (_, i) => i + 1).find(i => row[h.indexOf(`item${i}`)] === 'cm1');
    assert.ok(slot, `${row[0]} has the present`);
    assert.equal(row[h.indexOf(`item${slot}count`)], '10', `${row[0]} gets 10`);
  }
});

test('Krampusnacht plays Open Acts: Acts II–III and the quest shuffle; other challenges keep it off', () => {
  const { challengeOpenActs } = load('src/lib/challenge/rules.ts');
  const dec = challengeOpenActs(18);
  assert.deepEqual(dec.acts, [2, 3]);
  assert.equal(dec.shuffle, true);
  for (const n of [1, 16, 17, 19]) assert.deepEqual(challengeOpenActs(n), { shuffle: false, bosses: true, hints: true, spoiler: true, acts: [], hardcore: false, name: '' });
});

test('starter saves carry the Wrapped Presents: encoder matches the templates, saves stay valid', () => {
  const { encodeSaveItem } = load('src/lib/randomizer/open-acts/save-item.ts');
  const krampus = load('src/lib/randomizer/mutations/krampus.ts');
  const { patchStarterSave, d2sChecksum } = load('src/lib/randomizer/open-acts/starter-save.ts');
  const tpl = fs.readFileSync(path.join(root, 'data/starter-saves/amazon-cube.d2s'));
  // The template's own Horadric Cube, re-encoded bit for bit.
  const cube = encodeSaveItem({ code: 'box', fingerprint: 0x2491c210, level: 1, quality: 2, x: 8, y: 0 });
  assert.ok(tpl.includes(cube), 'Cube re-encodes exactly');

  const ctx = { ...freshCtx(), monsterGraphics: { ...graphicsBase } };
  orchestrator.applyMutations(getMutationIds(18), ctx);
  const present = krampus.presentSaveItem(ctx);
  const real = ctx.uniqueitems.rows.filter(r => r[0] && r[0] !== 'Expansion');
  assert.equal(real[present.uniqueId][0], krampus.PRESENT_NAME);
  const hintId = Number(cell(ctx.itemstatcost, findRow(ctx.itemstatcost, krampus.PRESENT_HINT_STAT), '*ID'));
  assert.deepEqual(present.stats, [{ id: 80, bits: 8, add: 100, value: 10 }, { id: hintId, bits: 1, add: 0, value: 1 }]);

  const items = Array.from({ length: 10 }, (_, i) => ({ ...present, x: i % 8, y: Math.floor(i / 8), fingerprint: 1000 + i }));
  const plain = patchStarterSave(tpl, { name: 'Amazon', startSkillSlot: null, openActs: [2, 3] });
  const save = patchStarterSave(tpl, { name: 'Amazon', startSkillSlot: null, openActs: [2, 3], items });
  const list = plain.indexOf('JM', 880, 'latin1');
  assert.equal(save.readUInt16LE(list + 2), plain.readUInt16LE(list + 2) + 10, 'item count');
  assert.equal(save.readUInt32LE(8), save.length, 'size field');
  assert.equal(save.readUInt32LE(12), d2sChecksum(save), 'checksum');
  const added = Buffer.concat(items.map(encodeSaveItem));
  assert.equal(save.length, plain.length + added.length);
  const corpse = plain.lastIndexOf(Buffer.from('JM\x00\x00jf', 'latin1'));
  assert.ok(save.subarray(corpse, corpse + added.length).equals(added), 'presents sit at the end of the character list');
  assert.ok(save.subarray(corpse + added.length).equals(plain.subarray(corpse)), 'corpse, mercenary and the rest unchanged');
});

test('Open Acts starters have Cain rescued in every difficulty; the install script ships with them', () => {
  const { patchStarterSave, SEARCH_FOR_CAIN_WORD, QUEST_COMPLETE } = load('src/lib/randomizer/open-acts/starter-save.ts');
  const tpl = fs.readFileSync(path.join(root, 'data/starter-saves/paladin.d2s'));
  const save = patchStarterSave(tpl, { name: 'Paladin', startSkillSlot: null, openActs: [2, 3], rescueCain: true });
  const ap = patchStarterSave(tpl, { name: 'Paladin', startSkillSlot: null, openActs: [2, 3] });
  for (let d = 0; d < 3; d++) {
    assert.equal(ap.readUInt16LE(403 + 10 + d * 96 + SEARCH_FOR_CAIN_WORD * 2), 0, "Archipelago keeps Cain's quest open");
    const quests = 403 + 10 + d * 96;
    assert.equal(tpl.readUInt16LE(quests + SEARCH_FOR_CAIN_WORD * 2), 0, 'template starts with Cain unrescued');
    assert.equal(save.readUInt16LE(quests + SEARCH_FOR_CAIN_WORD * 2), QUEST_COMPLETE, `difficulty ${d}`);
    for (const w of [1, 2, 3, 5, 6]) assert.equal(save.readUInt16LE(quests + w * 2), 0, `other Act I quests untouched (word ${w})`);
  }
  assert.equal(SEARCH_FOR_CAIN_WORD, 4);

  const { starterInstallScript, INSTALL_SCRIPT_NAME } = load('src/lib/randomizer/open-acts/install-script.ts');
  const script = starterInstallScript('seed24066');
  assert.equal(INSTALL_SCRIPT_NAME, 'Install starter characters.cmd');
  assert.ok(!/[^\r]\n/.test(script), 'CRLF line endings for cmd');
  assert.ok(script.includes(String.raw`Diablo II Resurrected\mods\seed24066"`), 'save folder');
  assert.ok(script.includes(String.raw`if exist "%DEST%\%%~nxF"`), 'never replaces an installed character');
  assert.equal(starterInstallScript('bad name!'), null);
});

test('Dead Reckoning raises quality to 950 from challenge 18 (never lowering a row); earlier challenges keep 1200', () => {
  const dr = load('src/lib/randomizer/mutations/dead-reckoning.ts');
  assert.equal(dr.deadReckoningQuality(0), 950);
  assert.equal(dr.deadReckoningQuality(17), 1200);
  assert.equal(dr.deadReckoningQuality(18), 950);
  const cols = ['Unique', 'Set', 'Rare'];
  const vanilla = base.treasureclass;
  const idx = cols.map(c => vanilla.headers.indexOf(c));
  for (const [week, expect] of [[18, v => Math.max(v, 950)], [0, v => Math.max(v, 950)], [13, () => 1200]]) {
    const ctx = freshCtx();
    orchestrator.applyMutations([13], { ...ctx, weekNumber: week });
    vanilla.rows.forEach((row, r) => idx.forEach(i => {
      const v = parseInt(row[i], 10);
      if (!(v > 0)) return;
      assert.equal(Number(ctx.treasureclass.rows[r][i]), expect(v), `week ${week} ${row[0]} ${vanilla.headers[i]}`);
    }));
  }
  // The weekly entry point carries the challenge number through.
  const ctx = { ...freshCtx(), monsterGraphics: { ...graphicsBase } };
  orchestrator.applyWeeklyMutations(18, ctx);
  const u = ctx.treasureclass.headers.indexOf('Unique');
  assert.ok(ctx.treasureclass.rows.every(r => !(parseInt(r[u], 10) > 0) || Number(r[u]) <= 1024), 'challenge 18 has no value past 1024');
});

test('Dead Reckoning gives regular monsters 683 from challenge 18 (Krampusnacht) and on Generate picks; earlier challenges keep base odds', () => {
  const dr = load('src/lib/randomizer/mutations/dead-reckoning.ts');
  assert.equal(dr.deadReckoningBoostsRegular(0), true);
  assert.equal(dr.deadReckoningBoostsRegular(17), false);
  assert.equal(dr.deadReckoningBoostsRegular(18), true);
  assert.equal(dr.deadReckoningBoostsRegular(19), true);
  const cols = ['Unique', 'Set', 'Rare'];
  const vanilla = base.treasureclass;
  const idx = cols.map(c => vanilla.headers.indexOf(c));
  const regular = dr.regularMonsterTcs(base.monstats, vanilla);
  // Plain monster classes are in; anything leading to a boss or unique-item row is out.
  for (const name of ['Act 1 H2H A', 'Act 3 (N) Cast B', 'Act 5 (H) H2H C', 'Act 2 (H) Miss C'])
    assert.ok(regular.has(name), `${name} is a regular class`);
  for (const name of ['Duriel', 'Duriel (H)', 'Smith', 'Griswold (N)', 'Act 1 Champ A', 'Andariel'])
    assert.ok(!regular.has(name), `${name} is not a regular class`);
  assert.ok(regular.size > 100, `found ${regular.size}`);

  for (const week of [0, 19, 18, 17, 13]) {
    const ctx = freshCtx();
    orchestrator.applyMutations([13], { ...ctx, weekNumber: week });
    const boosted = week === 0 || week >= 18;
    vanilla.rows.forEach((row, r) => idx.forEach(i => {
      const v = parseInt(row[i], 10);
      const got = ctx.treasureclass.rows[r][i];
      if (regular.has(row[0])) {
        assert.equal(got, boosted ? '683' : row[i], `week ${week} ${row[0]} ${vanilla.headers[i]}`);
      } else if (!(v > 0)) {
        assert.equal(got, row[i], `week ${week} ${row[0]} ${vanilla.headers[i]} stays blank`);
      } else if (week >= 18 || week === 0) {
        assert.equal(Number(got), Math.max(v, 950), `week ${week} ${row[0]} ${vanilla.headers[i]}`);
      }
    }));
  }
});
