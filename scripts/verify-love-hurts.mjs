// Love Hurts (challenge 20, February 2027): Lovestruck's Promise Ring and Heartbreaker's
// Hearts, in whole generated mods. Soulmates has verify-soulmates.mjs.
// Run: node --test scripts/verify-love-hurts.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root); // the data loader reads data/ from the working directory
const require = createRequire(import.meta.url);
const RealZip = require('adm-zip');

// Keeps the entries in memory: nothing here reads the compressed file.
let lastZip;
class EntriesOnly {
  constructor(...args) { if (args.length) return new RealZip(...args); this.files = new Map(); }
  addFile(name, data) { this.files.set(name, data); }
  getEntry(name) { return this.files.has(name) ? { entryName: name, getData: () => this.files.get(name) } : null; }
  getEntries() { return [...this.files.keys()].map(name => this.getEntry(name)); }
  toBuffer() { lastZip = this.files; return Buffer.alloc(0); }
}
const modules = new Map();
function load(name) {
  const file = path.resolve(root, name);
  if (modules.has(file)) return modules.get(file).exports;
  if (file.endsWith('.json')) return require(file);
  const mod = { exports: {} };
  modules.set(file, mod);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, resolveJsonModule: true },
  }).outputText;
  const resolve = spec => {
    const base = spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : path.join(root, 'src', spec.slice(2));
    if (spec.endsWith('.json')) return base;
    return [`${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')].find(f => fs.existsSync(f));
  };
  new Function('require', 'module', 'exports', code)(spec =>
    spec.startsWith('.') || spec.startsWith('@/') ? load(resolve(spec)) : spec === 'adm-zip' ? EntriesOnly : require(spec), mod, mod.exports);
  return mod.exports;
}

const { RING_SKILL, RING_SKILL_SOURCE, RING_NAME } = load('src/lib/randomizer/mutations/lovestruck.ts');
const { HEART_CODE, BOX_CODE, HEART_ODDS, heartChanceTc } = load('src/lib/randomizer/mutations/heartbreaker.ts');
const { PARTNER_PREFIX } = load('src/lib/randomizer/mutations/soulmates.ts');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');
const { loadTxtFile } = load('src/lib/data-loader.ts');
const registry = load('src/lib/mutations/registry.ts');
const { getWeekSeed, FEBRUARY_2027_CHALLENGE } = load('src/lib/challenge/week.ts');
const rules = load('src/lib/challenge/rules.ts');
const { MAX_SPRITE_WIDTH } = load('src/lib/sprites/global-skill-icons.ts');

const wrap = t => ({ ...t, get: (row, name) => { const i = t.headers.indexOf(name); assert.notEqual(i, -1, name); return row?.[i] ?? ''; }, find: id => t.rows.find(r => r[0] === id) });
const vanilla = name => wrap(loadTxtFile(name));

async function build(week, seed, mutationIds, raceMode = false) {
  await generateMod(seed, {
    classBuild: null, weeklyEnabled: true, weekNumber: week, forgottenArts: false, enablePrereqs: true,
    playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: true, teleportStaffLevel: 18,
    teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false, hirelingAura: true, disableChat: false,
    startingHoradricCube: false, xpMultiplier: 1.5, xpActs: [1, 2], xpDifficulties: [1], raceMode,
    enemyShuffle: rules.challengeRandomizesMonsters(week), openActs: rules.challengeOpenActs(week) ?? DEFAULT_OPEN_ACTS,
    itemRando: rules.challengeItemRando(week), mutationIds, customMutations: [],
    extras: { seasonal: false, anyClassItems: false },
  });
  const files = lastZip;
  const text = suffix => { const k = [...files.keys()].find(n => n.endsWith(`/${suffix}`)); return k && files.get(k).toString('utf8').replace(/^\uFEFF/, ''); };
  const table = suffix => {
    const raw = text(suffix);
    if (!raw) return null;
    const [headers, ...rows] = raw.replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
    return wrap({ headers, rows });
  };
  return { text, table, files };
}


/** Chance that one kill drops at least one Heart, from the shipped treasure classes alone. */
function heartChance(tc, name, depth = 0) {
  if (name === HEART_CODE) return 1;
  const row = tc.index.get(name);
  if (!row || depth > 20) return 0;
  const items = Array.from({ length: 10 }, (_, i) => [tc.get(row, `Item${i + 1}`), +tc.get(row, `Prob${i + 1}`) || 0]).filter(([n]) => n);
  const picks = +tc.get(row, 'Picks') || 1;
  let miss = 1;
  if (picks < 0) {
    let left = -picks;
    for (const [n, prob] of items) { const k = Math.min(left, prob); miss *= (1 - heartChance(tc, n, depth + 1)) ** k; left -= k; }
  } else {
    const total = (+tc.get(row, 'NoDrop') || 0) + items.reduce((t, [, p]) => t + p, 0);
    miss = (1 - items.reduce((t, [n, p]) => t + (p / total) * heartChance(tc, n, depth + 1), 0)) ** picks;
  }
  return 1 - miss;
}

function checkRing(mod, label) {
  const skills = mod.table('skills.txt'), desc = mod.table('skilldesc.txt'), ui = mod.table('uniqueitems.txt'), cs = mod.table('charstats.txt');
  const was = vanilla('skills.txt'), source = was.find(RING_SKILL_SOURCE);
  const id = skills.rows.length - 1, copy = skills.rows[id];
  assert.equal(copy[0], RING_SKILL, `${label}: the ring's skill is the last row, so no skill id moved`);
  assert.ok(id < 1024, `${label}: a charged item stores skill ids below 1024`);
  // The game's own Attract in every column but these, whatever the shuffle did to Attract.
  const changed = { skill: RING_SKILL, '*Id': String(id), charclass: '', skilldesc: 'd2rr attract', reqskill1: '', reqlevel: '1', 'cost mult': '64', 'cost add': '5000' };
  for (const c of was.headers) assert.equal(skills.get(copy, c), changed[c] ?? was.get(source, c), `${label}: ${c}`);
  const d = desc.find(skills.get(copy, 'skilldesc'));
  assert.ok(d, `${label}: skilldesc row`);
  for (const c of ['SkillPage', 'SkillRow', 'SkillColumn']) assert.equal(desc.get(d, c), '0', `${label}: in no skill tree`);
  const names = JSON.parse(mod.text('strings/item-names.json'));
  const text = key => names.find(s => s.Key === key)?.enUS;
  const skillText = JSON.parse(mod.text('strings/skills.json'));
  const line = c => skillText.find(s => s.Key === desc.get(d, c))?.enUS;
  assert.equal(line('str name'), 'Attract', `${label}: name`);
  assert.match(line('str long'), /target of all nearby monsters/, `${label}: text`);

  const ring = ui.find(RING_NAME);
  assert.deepEqual(['code', 'prop1', 'par1', 'min1', 'max1', 'prop2', 'lvl', 'nolimit'].map(c => ui.get(ring, c)), ['rin', 'charged', String(id), '10', '1', '', '1', '1'], `${label}: ring`);
  assert.deepEqual(ui.rows.filter(r => ui.get(r, 'code') === 'rin' && +ui.get(r, 'lvl') <= 1).map(r => r[0]), [RING_NAME], `${label}: the only ring a level 1 roll can make`);
  assert.equal(text(RING_NAME), RING_NAME);
  let classes = 0;
  for (const r of cs.rows) {
    const slots = Array.from({ length: 10 }, (_, i) => i + 1).filter(i => cs.get(r, `item${i}`) === 'rin');
    if (!r[0] || r[0] === 'Expansion') { assert.equal(slots.length, 0); continue; }
    classes++;
    assert.equal(slots.length, 1, `${label}: ${r[0]}`);
    assert.deepEqual(['loc', 'count', 'quality'].map(c => cs.get(r, `item${slots[0]}${c}`)), ['rrin', '1', '7'], `${label}: ${r[0]} wears it`);
  }
  assert.equal(classes, 8);

  const cel = +desc.get(d, 'IconCel');
  for (const suffix of ['.sprite', '.lowend.sprite']) {
    const sheet = [...mod.files].find(([n]) => n.endsWith(`ui/spells/submenu/skillicon${suffix}`))[1];
    assert.ok(cel + 1 < sheet.readUInt32LE(20) && cel % 2 === 0, `${label}: icon ${cel} in ${suffix}`);
    assert.ok(sheet.readUInt32LE(8) <= MAX_SPRITE_WIDTH);
  }
  const pad = JSON.parse(mod.text('controllerskillsettings.json')).controllerskilldata;
  assert.ok(pad.some(e => e.id === id), `${label}: controller entry`);
  assert.equal(new Set(pad.map(e => e.id)).size, pad.length);
}

const love = await build(FEBRUARY_2027_CHALLENGE, getWeekSeed(20), [...registry.getMutationIds(20)]);

test('February 2027 is Love Hurts', () => {
  assert.equal(FEBRUARY_2027_CHALLENGE, 20);
  assert.equal(registry.getActiveMutations(20).map(m => m.name).join(', '), 'Soulmates, Lovestruck, Heartbreaker');
  for (const m of registry.getActiveMutations(20)) assert.ok(fs.existsSync(`public/mutations/${m.id}.webp`), m.id);
  assert.throws(() => registry.assertNoConflictingMutations([20, 26]), 'Krampus uses the same gift type');
});

test('the ring casts Attract', () => checkRing(love, 'challenge 20'));

test('the ring casts Attract on seeds that drop Attract too', async t => {
  let dropped = 0;
  // Race Mode gives every other class's skills to a filler, so it replaces Attract often.
  for (const [seed, race] of [[1, true], [2, true], [3, true], [4, false], [5, false]]) {
    const mod = await build(20, seed, [25], race);
    checkRing(mod, `seed ${seed}`);
    const skills = mod.table('skills.txt');
    if (skills.get(skills.find(RING_SKILL_SOURCE), 'srvdofunc') !== '59') dropped++;
  }
  t.diagnostic(`${dropped} of 5 mods replaced Attract itself`);
  assert.ok(dropped > 0);
});

test('Hearts drop, and nothing else is lost', t => {
  const tc = love.table('treasureclassex.txt'), was = vanilla('treasureclassex.txt');
  tc.index = new Map(tc.rows.map(r => [r[0], r]));
  assert.equal(tc.index.size, tc.rows.length, 'treasure classes unique');
  assert.equal(tc.rows[0][0], was.rows[0][0], 'the first row keeps id 0');
  // The game ignores an entry naming a class further down.
  const at = new Map(tc.rows.map((r, i) => [r[0], i]));
  for (const [i, r] of tc.rows.entries()) for (let n = 1; n <= 10; n++) {
    const item = tc.get(r, `Item${n}`);
    if (at.has(item)) assert.ok(at.get(item) < i, `${r[0]} names ${item}, which comes later`);
  }
  for (const n of Object.values(HEART_ODDS)) assert.ok(Math.abs(heartChance(tc, heartChanceTc(n)) - 1 / n) < 1e-9);

  const mon = love.table('monstats.txt'), su = love.table('superuniques.txt');
  const seen = { boss: [], monster: [] };
  let partners = 0;
  for (const r of mon.rows) for (const d of ['', '(N)', '(H)']) for (const [kind, c] of [['boss', 'TreasureClassUnique'], ['boss', 'TreasureClassChamp'], ['monster', 'TreasureClass']]) {
    const name = mon.get(r, c + d);
    if (!name || /^TC_AstralWayfarer/.test(name)) continue;
    const p = heartChance(tc, name);
    assert.ok(p >= 0.9 / HEART_ODDS[kind], `${r[0]} ${c}${d} ${name}: ${p}`);
    if (r[0].startsWith(PARTNER_PREFIX) && kind === 'monster') { partners++; assert.ok(p > 0.9 / HEART_ODDS.boss && p < 1.2 / HEART_ODDS.boss, `${r[0]}: ${p}`); }
    seen[kind].push(p);
  }
  assert.ok(partners > 500);
  const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  for (const k of Object.keys(seen)) { t.diagnostic(`${k}: median 1 in ${(1 / mid(seen[k])).toFixed(1)}`); assert.ok(Math.abs(mid(seen[k]) * HEART_ODDS[k] - 1) < 0.15, k); }
  for (const r of su.rows) for (const c of ['TC', 'TC(N)', 'TC(H)']) { const n = su.get(r, c); if (n && !/^TC_AstralWayfarer/.test(n)) assert.ok(heartChance(tc, n) >= 0.9 / HEART_ODDS.boss, `${r[0]} ${c}`); }

  // The Teleport staff stays guaranteed.
  const staff = tc.index.get('TC_AstralWayfarer');
  assert.deepEqual(['Picks', 'NoDrop', 'Item1', 'Prob1', 'Item2'].map(c => tc.get(staff, c)), ['1', '0', 'Astral Wayfarer', '1', '']);
  // Every vanilla entry is still listed, in the same proportions.
  for (const r of was.rows) {
    const now = tc.index.get(r[0]);
    const list = (t, row) => Array.from({ length: 10 }, (_, i) => [t.get(row, `Item${i + 1}`), +t.get(row, `Prob${i + 1}`) || 0]).filter(([n]) => n && n !== HEART_CODE && !n.startsWith('D2RR Heart'));
    const a = list(was, r), b = list(tc, now);
    assert.deepEqual(b.map(x => x[0]), a.map(x => x[0]), r[0]);
    const k = a.length && a[0][1] ? b[0][1] / a[0][1] : 1;
    assert.ok(a.every(([, p], i) => b[i][1] === p * k), `${r[0]} proportions`);
    if (+was.get(r, 'NoDrop')) assert.equal(+tc.get(now, 'NoDrop'), +was.get(r, 'NoDrop') * k, `${r[0]} NoDrop`);
  }
});

test('three Hearts make a box, and the box makes a unique', () => {
  const cube = love.table('cubemain.txt'), misc = love.table('misc.txt'), types = love.table('itemtypes.txt');
  const cells = ['enabled', 'version', 'numinputs', 'input 1', 'input 2', 'output', 'lvl', 'plvl'];
  const mine = cube.rows.slice(-2).map(r => cells.map(c => cube.get(r, c)));
  assert.deepEqual(mine, [['1', '100', '3', '"hrt,qty=3"', '', BOX_CODE, '', ''], ['1', '100', '1', BOX_CODE, '', '"gift,uni"', '', '120']]);
  assert.equal(cube.rows.filter(r => r.some(v => new RegExp(`\\b(${HEART_CODE}|${BOX_CODE})\\b`).test(v))).length, 2, 'no other recipe takes them');
  for (const f of ['armor.txt', 'weapons.txt', 'misc.txt']) { const t = love.table(f); assert.equal(t.rows.filter(r => t.get(r, 'code') === BOX_CODE).length, f === 'misc.txt' ? 1 : 0, f); }
  const names = JSON.parse(love.text('strings/item-names.json'));
  assert.equal(new Set(names.map(s => s.id)).size, names.length, 'string ids unique');
  const row = code => misc.rows.find(r => misc.get(r, 'code') === code);
  for (const code of [HEART_CODE, BOX_CODE]) for (const c of ['namestr', 'spelldescstr']) assert.ok(names.some(s => s.Key === misc.get(row(code), c) && s.enUS), `${code} ${c}`);
  for (const code of ['weap', 'armo', 'ring', 'amul']) { const r = types.rows.find(x => types.get(x, 'Code') === code); assert.ok(['Equiv1', 'Equiv2'].some(c => types.get(r, c) === 'gift'), code); }
  const asset = JSON.parse(love.text('hd/items/items.json')).find(e => e[BOX_CODE])[BOX_CODE].asset;
  for (const f of [`hd/global/ui/items/misc/${asset}.sprite`, `hd/global/ui/items/misc/${asset}.lowend.sprite`, `hd/items/misc/${asset}.json`]) assert.ok([...love.files.keys()].some(n => n.endsWith(f)), f);
});

test('other challenges carry none of it', async () => {
  const mod = await build(19, getWeekSeed(19), [...registry.getMutationIds(19)]);
  assert.ok(!mod.table('skills.txt').find(RING_SKILL) && !mod.table('uniqueitems.txt').find(RING_NAME));
  assert.ok(!mod.table('treasureclassex.txt').rows.some(r => r.includes(HEART_CODE)));
  assert.equal(mod.text('hd/items/items.json'), undefined);
});
