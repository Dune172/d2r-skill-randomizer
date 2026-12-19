// Quality-of-life options (src/lib/qol.ts): stat points per level, skills usable in town,
// any skill on left click.
// Run: node --test scripts/verify-qol-options.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import AdmZip from 'adm-zip';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root); // the data loader reads data/ from the working directory
const require = createRequire(import.meta.url);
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
    return fs.existsSync(`${base}.ts`) ? `${base}.ts` : fs.existsSync(`${base}.tsx`) ? `${base}.tsx` : path.join(base, 'index.ts');
  };
  new Function('require', 'module', 'exports', code)(spec =>
    spec.startsWith('.') || spec.startsWith('@/') ? load(resolve(spec)) : require(spec), mod, mod.exports);
  return mod.exports;
}

const qol = load('src/lib/qol.ts');
const modOptions = load('src/lib/builder/mod-options.ts');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');

const OPTS = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true,
  playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: false,
  teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false,
  hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1,
  xpActs: [], xpDifficulties: [], raceMode: false, enemyShuffle: false,
  openActs: DEFAULT_OPEN_ACTS, mutationIds: [], customMutations: [],
  extras: { seasonal: false, anyClassItems: false },
  // Own-class skills leave some skills on their own class, where vanilla left click is off.
  ownClassCount: 10,
};
const SEED = 4242;

const readTable = text => {
  const lines = text.replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
  return { headers: lines[0], rows: lines.slice(1) };
};

async function build(extra = {}) {
  const { zip } = await generateMod(SEED, { ...OPTS, ...extra });
  const files = new Map(new AdmZip(zip).getEntries().map(e => [e.entryName, e.getData()]));
  const table = name => {
    const key = [...files.keys()].find(k => k.endsWith(`/data/global/excel/${name}`));
    assert.ok(key, `missing excel/${name}`);
    return readTable(files.get(key).toString('utf8'));
  };
  return { files, table };
}

/** Entry names whose bytes differ between two mods (both must have the same entries). */
function changedEntries(a, b) {
  assert.deepEqual([...a.files.keys()].sort(), [...b.files.keys()].sort(), 'the mods ship different files');
  return [...a.files.keys()].filter(k => !a.files.get(k).equals(b.files.get(k))).map(k => k.split('/').pop()).sort();
}

test('helpers: defaults add nothing; values round-trip', () => {
  assert.deepEqual(qol.normalizeQol(undefined), qol.DEFAULT_QOL);
  assert.deepEqual(qol.normalizeQol({ statPoints: '6', townSkills: 'yes', leftClick: 1 }), qol.DEFAULT_QOL);
  assert.deepEqual(qol.qolParams(qol.DEFAULT_QOL), []);
  assert.equal(qol.qolCacheSegment(qol.DEFAULT_QOL), '');
  assert.deepEqual(qol.qolFeatureKeys(qol.DEFAULT_QOL), []);
  const on = { statPoints: 10, townSkills: true, leftClick: true };
  assert.deepEqual(qol.normalizeQol(on), on);
  assert.deepEqual(qol.qolParams(on), ['statPoints=10', 'townSkills=1', 'leftClick=1']);
  assert.equal(qol.qolCacheSegment(on), ':stat10:town:lclick');
  const params = new URLSearchParams(qol.qolParams(on).join('&'));
  assert.deepEqual(qol.qolFromParams(n => params.get(n)), on);
  assert.deepEqual(qol.qolFromParams(() => null), qol.DEFAULT_QOL);
  for (const n of [5, 7, 10]) assert.equal(qol.normalizeStatPoints(String(n)), n);
  for (const n of [0, 6, 11, 'x', null]) assert.equal(qol.normalizeStatPoints(n), 5);
});

test('Class Builder options carry the QoL settings in the link and the body', () => {
  const d = modOptions.DEFAULT_MOD_OPTIONS;
  assert.doesNotMatch(modOptions.optionParams(d), /statPoints|townSkills|leftClick/);
  const opts = { ...d, statPoints: 7, townSkills: true, leftClick: true };
  const query = modOptions.optionParams(opts);
  const back = modOptions.parseModOptions(new URLSearchParams(query.slice(1)));
  assert.equal(back.statPoints, 7);
  assert.equal(back.townSkills, true);
  assert.equal(back.leftClick, true);
  const body = JSON.parse(modOptions.buildRandomizeBody('x', opts));
  assert.deepEqual(qol.normalizeQol(body), { statPoints: 7, townSkills: true, leftClick: true });
});

test('mods: defaults are byte-identical; each option changes only its own table', async () => {
  const plain = await build();
  const explicit = await build({ qol: qol.DEFAULT_QOL });
  assert.deepEqual(changedEntries(plain, explicit), [], 'default QoL changed the mod');

  // Stat points: charstats.txt StatPerLevel on the class rows, nothing else.
  const stats = await build({ qol: { ...qol.DEFAULT_QOL, statPoints: 7 } });
  assert.deepEqual(changedEntries(plain, stats), ['charstats.txt']);
  const before = plain.table('charstats.txt');
  const after = stats.table('charstats.txt');
  const col = after.headers.indexOf('StatPerLevel');
  let classRows = 0;
  after.rows.forEach((row, i) => {
    const was = before.rows[i];
    const isClass = row[0] && row[0] !== 'Expansion';
    if (isClass) classRows++;
    assert.equal(row[col], isClass ? '7' : was[col], `${row[0]} StatPerLevel`);
    row.forEach((v, c) => { if (c !== col) assert.equal(v, was[c], `${row[0]} ${after.headers[c]} changed`); });
  });
  assert.equal(classRows, 8);

  // Town skills + left click: skills.txt only, and only those two columns.
  const skills = await build({ qol: { ...qol.DEFAULT_QOL, townSkills: true, leftClick: true } });
  assert.deepEqual(changedEntries(plain, skills), ['skills.txt']);
  const s0 = plain.table('skills.txt');
  const s1 = skills.table('skills.txt');
  const h = s1.headers;
  const at = name => h.indexOf(name);
  const [town, left, cls] = [at('InTown'), at('leftskill'), at('charclass')];
  assert.equal(s1.rows.length, s0.rows.length);
  let leftChanged = 0;
  let townChanged = 0;
  s1.rows.forEach((row, i) => {
    const was = s0.rows[i];
    assert.equal(row[0], was[0], `row ${i} moved`);
    row.forEach((v, c) => {
      if (c !== town && c !== left) assert.equal(v, was[c], `${row[0]} ${h[c]} changed`);
    });
    if (row[cls]) {
      assert.equal(row[town], '1', `${row[0]} not usable in town`);
      if (was[town] !== '1') townChanged++;
    } else {
      assert.equal(row[town], was[town], `${row[0]} (no class) InTown changed`);
      assert.equal(row[left], was[left], `${row[0]} (no class) leftskill changed`);
    }
    if (row[left] !== was[left]) {
      leftChanged++;
      assert.equal(row[left], '1', `${row[0]} leftskill turned off`);
      const auraOrPassive = was[at('aurastate')] || was[at('aura')] === '1'
        || was[at('passive')] === '1' || was[at('passiveitype')];
      assert.ok(!auraOrPassive, `${row[0]} is an aura or passive but went on left click`);
    }
  });
  assert.ok(townChanged > 100, `only ${townChanged} rows newly usable in town`);
  assert.ok(leftChanged > 0, 'no own-class skill went on left click');
  // Every aura keeps vanilla left click off.
  for (const row of s1.rows) {
    if (row[cls] && row[at('aura')] === '1') assert.notEqual(row[left], '1', `aura ${row[0]} on left click`);
  }
});

test('Archipelago mode ignores QoL settings', async () => {
  const src = fs.readFileSync(path.join(root, 'src/lib/randomizer/generate-mod.ts'), 'utf8');
  assert.match(src, /const qol = ap \? DEFAULT_QOL : qolOpt;/);
});
