// Challenge 21, The Stampede: Holy Cow, Hunting Season and The Horde. Checks the two
// mutations on the real tables, then the whole mod the challenge generates.
// Run: node --test scripts/verify-stampede.mjs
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

const { applyHolyCow, COW_BOSSES, QUEST_SUPERUNIQUES, COW_CLONE_PREFIX } = load('src/lib/randomizer/mutations/holy-cow.ts');
const { applyHuntingSeason, BEAST_TYPES } = load('src/lib/randomizer/mutations/hunting-season.ts');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');
const { loadTxtFile } = load('src/lib/data-loader.ts');
const registry = load('src/lib/mutations/registry.ts');
const { MARCH_2027_CHALLENGE, getWeekSeed } = load('src/lib/challenge/week.ts');
const rules = load('src/lib/challenge/rules.ts');

const COW_FRAMES = { A1: 19, A2: 19, WL: 8, NU: 10, GH: 5, DT: 14, DD: 1, KB: 1 };
const N8 = [1, 2, 3, 4, 5, 6, 7, 8];
const wrap = t => ({ ...t, get: (row, name) => row?.[t.headers.indexOf(name)] ?? '', find: id => t.rows.find(r => r[0] === id) });
const vanilla = name => wrap(loadTxtFile(name));
const graphics = () => JSON.parse(fs.readFileSync('data/hd/character/monsters.json', 'utf8').replace(/^\uFEFF/, ''));

/** Cow bodies, cast modes and sequences; `was` is the same monstats without the mutation's skills removed. */
function checkCows(mon, monseq, su, gfx, label) {
  const sequences = new Set();
  for (const id of COW_BOSSES) {
    const row = mon.find(id);
    assert.equal(mon.get(row, 'Code'), 'EC', `${label}: ${id} body`);
    assert.equal(mon.get(row, 'MonStatsEx'), 'hellbovine', `${label}: ${id} body`);
    assert.equal(mon.get(row, 'SplGetModeChart'), '', `${label}: ${id} mode chart`);
    assert.equal(gfx[id], 'cowking', `${label}: ${id} model`);
    for (const n of N8) {
      const mode = mon.get(row, `Sk${n}mode`);
      if (!mode) continue;
      if (mode.startsWith('seq_')) sequences.add(mode);
      else assert.ok(mode in COW_FRAMES, `${label}: ${id} casts in ${mode}, which the cow lacks`);
    }
  }
  const used = new Set();
  for (const r of monseq.rows) {
    if (!sequences.has(monseq.get(r, 'sequence'))) continue;
    used.add(monseq.get(r, 'sequence'));
    const mode = monseq.get(r, 'mode');
    assert.ok(mode in COW_FRAMES && +monseq.get(r, 'frame') < COW_FRAMES[mode], `${label}: ${r.join(' ')}`);
  }
  assert.deepEqual([...used].sort(), [...sequences].sort(), `${label}: every sequence exists`);
  for (const r of su.rows) {
    const cls = su.get(r, 'Class');
    if (!cls) continue;
    assert.ok(mon.find(cls), `${label}: ${r[0]} names ${cls}, which has no monstats row`);
    if (QUEST_SUPERUNIQUES.has(r[0])) assert.ok(!cls.startsWith(COW_CLONE_PREFIX), `${label}: ${r[0]} is a quest monster`);
  }
  assert.equal(new Set(mon.rows.map(r => r[0]).filter(Boolean)).size, mon.rows.filter(r => r[0]).length, `${label}: monster ids unique`);
  const ids = mon.rows.map(r => r[1]).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, `${label}: hcIdx unique`);
  assert.ok(mon.rows.every(r => r.length === mon.headers.length), `${label}: row widths`);
}

test('the lineup', () => {
  assert.equal(MARCH_2027_CHALLENGE, 21);
  assert.equal(registry.getWeekName(21), 'The Stampede');
  assert.deepEqual([...registry.getMutationIds(21)], [22, 23, 5]);
  registry.assertNoConflictingMutations(registry.getMutationIds(21));
  assert.throws(() => registry.assertNoConflictingMutations([11, 23]));
});

test('every quest superunique named here exists', () => {
  const su = vanilla('superuniques.txt');
  for (const name of QUEST_SUPERUNIQUES) assert.ok(su.find(name), name);
});

const ctx = { monstats: vanilla('monstats.txt'), superuniques: vanilla('superuniques.txt'), monseq: vanilla('monseq.txt'), weapons: vanilla('weapons.txt'), monsterGraphics: graphics() };

test('Holy Cow: bodies change, and the fights, levels, life and loot stay', () => {
  const was = vanilla('monstats.txt'), suWas = vanilla('superuniques.txt');
  applyHolyCow(ctx);
  const { monstats: mon, superuniques: su } = ctx;
  checkCows(mon, ctx.monseq, su, ctx.monsterGraphics, 'tables');
  const body = new Set(['Code', 'MonStatsEx', 'SplGetModeChart', 'SplEndDeath', 'SplEndGeneric', 'SplClientEnd', ...N8.map(n => `Sk${n}mode`)]);
  for (const id of COW_BOSSES) {
    for (const c of mon.headers) if (!body.has(c)) assert.equal(mon.get(mon.find(id), c), was.get(was.find(id), c), `${id} ${c}`);
  }
  let cows = 0;
  for (const [i, r] of su.rows.entries()) {
    const from = suWas.get(suWas.rows[i], 'Class'), to = su.get(r, 'Class');
    if (from === to) { assert.ok(!from || QUEST_SUPERUNIQUES.has(r[0]), r[0]); continue; }
    cows++;
    assert.equal(to, COW_CLONE_PREFIX + from);
    const clone = mon.find(to);
    for (const c of ['Level', 'Level(N)', 'Level(H)', 'minHP', 'MaxHP(H)', 'A1MaxD', 'TreasureClass', 'Exp']) assert.equal(mon.get(clone, c), was.get(was.find(from), c), `${r[0]} ${c}`);
    assert.equal(mon.get(clone, 'MonType'), 'bovine');
    assert.equal(mon.get(clone, 'AI'), was.get(was.find('hellbovine'), 'AI'));
    assert.equal(ctx.monsterGraphics[to], 'hellbovine');
    for (const n of N8) if (mon.get(clone, `Skill${n}`)) assert.equal(mon.get(clone, `Sk${n}mode`), 'NU', `${to} keeps only auras`);
  }
  assert.ok(cows >= 35, `${cows} cow superuniques`);
});

test('Hunting Season: ranged weapons, beasts and the cow herds', () => {
  const { monstats: mon, weapons: w } = ctx;
  const wasMon = wrap({ headers: mon.headers, rows: mon.rows.map(r => [...r]) }), wasW = vanilla('weapons.txt');
  applyHuntingSeason(ctx);
  for (const [name, col, mult] of [['Short Bow', '2handmaxdam', 1.5], ['Light Crossbow', '2handmaxdam', 1.5], ['Javelin', 'maxmisdam', 1.5], ['Short Sword', 'maxdam', 1]])
    assert.equal(+w.get(w.find(name), col), Math.round(+wasW.get(wasW.find(name), col) * mult), name);
  const beast = id => {
    assert.equal(+mon.get(mon.find(id), 'maxHP'), Math.round(+wasMon.get(wasMon.find(id), 'maxHP') * 1.5), `${id} life`);
    assert.equal(+mon.get(mon.find(id), 'Exp'), +wasMon.get(wasMon.find(id), 'Exp') * 2, `${id} experience`);
  };
  beast('quillrat1');
  for (const r of mon.rows) if (r[0].startsWith(COW_CLONE_PREFIX)) beast(r[0]);
  assert.equal(mon.get(mon.find('zombie1'), 'maxHP'), wasMon.get(wasMon.find('zombie1'), 'maxHP'));
  assert.equal(mon.get(mon.find('andariel'), 'TreasureClass'), wasMon.get(wasMon.find('andariel'), 'TreasureClass'));
  for (const t of BEAST_TYPES) assert.ok(wasMon.rows.some(r => wasMon.get(r, 'MonType') === t), `no monster has type ${t}`);
});

async function build(week, seed) {
  await generateMod(seed, {
    classBuild: null, weeklyEnabled: true, weekNumber: week, forgottenArts: false, enablePrereqs: true,
    playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: true, teleportStaffLevel: 18,
    teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false, hirelingAura: true, disableChat: false,
    startingHoradricCube: false, xpMultiplier: 1.5, xpActs: [1, 2], xpDifficulties: [1], raceMode: false,
    enemyShuffle: rules.challengeRandomizesMonsters(week), openActs: rules.challengeOpenActs(week) ?? DEFAULT_OPEN_ACTS,
    itemRando: rules.challengeItemRando(week), mutationIds: registry.getMutationIds(week), customMutations: [],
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
  return { text, table };
}

test('the generated challenge 21 mod', async () => {
  const mod = await build(21, getWeekSeed(21));
  const mon = mod.table('monstats.txt'), seq = mod.table('monseq.txt'), su = mod.table('superuniques.txt');
  const gfx = JSON.parse(mod.text('hd/character/monsters.json'));
  assert.ok(seq, 'monseq.txt ships');
  assert.equal(seq.rows.length, vanilla('monseq.txt').rows.length);
  checkCows(mon, seq, su, gfx, 'challenge 21');
  const skills = new Set(mod.table('skills.txt').rows.map(r => r[0]));
  for (const id of COW_BOSSES) {
    const row = mon.find(id);
    const kit = N8.map(n => mon.get(row, `Skill${n}`)).filter(Boolean);
    assert.ok(kit.length > 0, `${id} keeps spells`);
    for (const s of kit) assert.ok(skills.has(s), `${id} casts ${s}, which skills.txt lacks`);
  }
  // Every monster the mod adds, the monster shuffle's and aura copies included, has an HD model.
  for (const r of mon.rows) if (r[0].startsWith('d2rr_')) assert.ok(gfx[r[0]], `${r[0]} has no HD model`);
  assert.ok(mon.rows.some(r => r[0].startsWith('d2rr_e')), 'the monster shuffle ran');
  const bow = mod.table('weapons.txt');
  assert.equal(bow.get(bow.find('Short Bow'), '2handmaxdam'), String(Math.round(+vanilla('weapons.txt').get(vanilla('weapons.txt').find('Short Bow'), '2handmaxdam') * 1.5)));
});

test('monseq.txt ships only with Holy Cow', async () => {
  for (const week of [18, 19, 20]) assert.equal((await build(week, getWeekSeed(week))).table('monseq.txt'), null, `challenge ${week}`);
});
