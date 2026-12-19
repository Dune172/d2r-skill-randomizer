// Bind Demon reads monpet.txt by monstats Id. Every monster the mod copies (the enemy
// shuffle's d2rr_eN rows, the superunique aura copies d2rr_aura_*) must carry the monpet
// row of the monster it was copied from, or the game cannot bind it (monster-pets.ts).
// Run: node --test scripts/verify-bind-demon.mjs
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


const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS, normalizeOpenActs } = load('src/lib/randomizer/open-acts/options.ts');

const OPTS = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true,
  playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: false,
  teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false,
  hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1,
  xpActs: [], xpDifficulties: [], raceMode: false, enemyShuffle: false,
  openActs: DEFAULT_OPEN_ACTS, mutationIds: [], customMutations: [],
  extras: { seasonal: false, anyClassItems: false },
};
// Challenge 18 (Krampusnacht) as the site builds it.
const CHALLENGE_18 = {
  ...OPTS, weeklyEnabled: true, weekNumber: 18, mutationIds: [13, 20, 21], itemRando: 2,
  enemyShuffle: true, openActs: normalizeOpenActs({ acts: [2, 3], shuffle: true }),
  startingTeleportStaff: true, startingHoradricCube: true, xpMultiplier: 1.5, xpActs: [1, 2, 3, 4, 5], xpDifficulties: [1, 2, 3],
};

const readTable = (text) => {
  const lines = text.replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
  return { headers: lines[0], rows: lines.slice(1) };
};
const vanillaPet = readTable(fs.readFileSync(path.join(root, 'data', 'txt', 'monpet.txt'), 'utf8'));
const vByMonster = new Map(vanillaPet.rows.map(r => [r[0], r]));
const bindable = (r) => !!r?.[vanillaPet.headers.indexOf('bindchancecalc')];

async function build(seed, opts) {
  const result = await generateMod(seed, opts);
  const files = new Map(new AdmZip(result.zip).getEntries().map(e => [e.entryName, e]));
  const excel = opts.baseGame ? 'global/excel/base' : 'global/excel';
  const raw = (name) => files.get(`${result.modName}.mpq/data/${excel}/${name}`)?.getData().toString('utf8');
  const manifestEntry = [...files.keys()].find(n => n.endsWith('enemy-shuffle.json'));
  const manifest = manifestEntry ? JSON.parse(files.get(manifestEntry).getData().toString('utf8')) : null;
  return { raw, manifest, files };
}

/** Copies (id → source) the mod made: the shuffle's from its manifest, aura copies by class. */
function copiesOf(mod) {
  const copies = new Map((mod.manifest?.profiles ?? []).map(p => [p.id, p.source]));
  const monstats = readTable(mod.raw('monstats.txt'));
  const su = readTable(mod.raw('superuniques.txt'));
  for (const [boss, cls] of [['Bremm Sparkfist', 'councilmember'], ['Lord De Seis', 'doomknight3']]) {
    const c = su.rows.find(r => r[0] === boss)?.[su.headers.indexOf('Class')];
    if (c?.startsWith('d2rr_aura_')) {
      // The copy is of the superunique's vanilla class row (its variant, e.g. councilmember2).
      const vanillaSu = readTable(fs.readFileSync(path.join(root, 'data', 'txt', 'superuniques.txt'), 'utf8'));
      const orig = vanillaSu.rows.find(r => r[0] === boss)[vanillaSu.headers.indexOf('Class')];
      assert.ok(orig.startsWith(cls), `${boss} class ${orig}`);
      assert.ok(monstats.rows.some(r => r[0] === c), `${boss}'s copy ${c} is not in monstats`);
      copies.set(c, orig);
    }
  }
  return copies;
}

function checkPet(mod, label) {
  const copies = copiesOf(mod);
  const text = mod.raw('monpet.txt');
  const expected = [...copies].filter(([, src]) => vByMonster.has(src));
  if (!expected.length) { assert.equal(text, undefined, `${label}: monpet.txt with nothing to add`); return 0; }
  assert.ok(text, `${label}: no monpet.txt`);
  const pet = readTable(text);
  assert.deepEqual(pet.headers, vanillaPet.headers, `${label}: monpet.txt columns`);
  // Vanilla rows first and untouched.
  assert.deepEqual(pet.rows.slice(0, vanillaPet.rows.length), vanillaPet.rows, `${label}: vanilla monpet rows changed`);
  const byMonster = new Map(pet.rows.map(r => [r[0], r]));
  const wrong = [];
  for (const [id, src] of expected) {
    const row = byMonster.get(id), want = vByMonster.get(src);
    if (!row) { wrong.push(`${id} (copy of ${src}) has no row`); continue; }
    want.forEach((v, i) => {
      const h = pet.headers[i];
      if (h !== 'monster' && h !== '*index' && row[i] !== v) wrong.push(`${id} ${h}: ${row[i]} != ${src}'s ${v}`);
    });
  }
  // Copies of monsters without a row get none; nothing else is added.
  const extra = pet.rows.slice(vanillaPet.rows.length).filter(r => !expected.some(([id]) => id === r[0])).map(r => r[0]);
  assert.deepEqual(wrong, [], `${label}: copy rows`);
  assert.deepEqual(extra, [], `${label}: unexpected monpet rows`);
  assert.equal(pet.rows.length, vanillaPet.rows.length + expected.length, `${label}: row count`);
  return expected.filter(([, src]) => bindable(vByMonster.get(src))).length;
}

test('challenge 18: every shuffled demon binds like the monster it copies', async () => {
  const mod = await build(24066, CHALLENGE_18);
  const n = checkPet(mod, 'challenge 18');
  assert.ok(n > 20, `challenge 18: only ${n} bindable copies`);
  // Every spawn slot that held a bindable demon in vanilla now holds a bindable monster
  // or a copy of a non-demon (the shuffle's choice): never a demon copy the game can't bind.
  const pet = new Map(readTable(mod.raw('monpet.txt')).rows.map(r => [r[0], r]));
  const unbindable = mod.manifest.replacements.filter(r => bindable(vByMonster.get(r.replacement)) && !bindable(pet.get(r.clone)));
  assert.deepEqual(unbindable, [], 'challenge 18: demon copies without a bind row');
  console.log(`challenge 18: ${n} bindable copies, ${mod.manifest.replacements.filter(r => bindable(vByMonster.get(r.replacement))).length} spawn slots`);
});

test('Generate seeds: with and without Monster Shuffle', async () => {
  for (const seed of [1, 4242]) {
    checkPet(await build(seed, { ...OPTS, enemyShuffle: true }), `seed ${seed} shuffle`);
    // Without the shuffle only the Bremm aura copy needs a row (a Council member's).
    checkPet(await build(seed, OPTS), `seed ${seed}`);
  }
});

test('base-game mods ship no monpet.txt', async () => {
  const mod = await build(7, { ...OPTS, enemyShuffle: true, baseGame: true });
  assert.ok(![...mod.files.keys()].some(n => /monpet\.txt$/i.test(n)), 'base-game monpet.txt');
});
