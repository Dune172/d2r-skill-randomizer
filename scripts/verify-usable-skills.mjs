// No class gets a skill it can't use (newRules): nothing locked to another class,
// nothing that needs a partner skill (a shapeshift form, a golem, a demon) its class
// doesn't have, whether shuffled there or copied there as a stand-in.
// Run: node --test scripts/verify-usable-skills.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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

const { loadSkills, loadTreeGrid } = load('src/lib/data-loader.ts');
const { createRNG } = load('src/lib/randomizer/seed.ts');
const { CLASS_DEFS } = load('src/lib/randomizer/config.ts');
const {
  lockedClassSkills, PARTNER_REQUIRES, SKILL_CLASS_EXCLUSIONS, LEVEL_TOLERANCE, ROW_TO_LEVEL,
} = load('src/lib/randomizer/skill-placer.ts');
const { newRules, PLAYTEST_RELEASED } = load('src/lib/playtest.ts');
const { runPlacement } = load('src/lib/randomizer/placement-step.ts');
const { NO_GUARD_EXCLUDED_SKILLS } = load('src/lib/randomizer/mutations/no-guard.ts');

const treePages = loadTreeGrid();
const skills = loadSkills();
const locked = lockedClassSkills(true);
const NEEDS = { ...PARTNER_REQUIRES, Fury: ['Wearwolf'], 'Shock Wave': ['Wearbear'] };
console.warn = () => {};
const place = (seed, extra = {}) => runPlacement(createRNG(seed),
  { treePages, skills, levelBalance: true, unlockClassSkills: true, usableOnly: true, ...extra });

/** Every placed skill its class can't use, by the mechanics it really runs. */
function unusable(r) {
  const source = new Map(r.substitutes.map(s => [s.droppedSkill.skill, s.sourceSkill.skill]));
  const runs = p => source.get(p.skill.skill) ?? p.skill.skill;
  const on = new Map(CLASS_DEFS.map(c => [c.code, new Set()]));
  for (const p of r.placements) on.get(p.targetClass).add(runs(p));
  return r.placements.filter(p => {
    const name = runs(p);
    return (locked[name] && locked[name] !== p.targetClass)
      || SKILL_CLASS_EXCLUSIONS[p.targetClass]?.has(name)
      || (NEEDS[name] && !NEEDS[name].some(peer => on.get(p.targetClass).has(peer)));
  }).map(p => `${runs(p)}${source.has(p.skill.skill) ? ' (copy)' : ''} on ${p.targetClass}`);
}

test('the gate: Generate seeds and challenges from 20 on, never Archipelago', () => {
  // Generate page mods only for playtesters, for now.
  assert.deepEqual([0, 18, 19, 20].map(w => newRules(w)), [PLAYTEST_RELEASED, false, false, true]);
  assert.equal(newRules(0, false, true), true);
  assert.equal(newRules(0, true, true), false);
});

test('the check sees the reported bug: seed 26 without the rule gives the Barbarian Dragon Claw', () => {
  assert.ok(unusable(place(26, { usableOnly: false })).includes('Dragon Claw (copy) on bar'));
});

const CASES = {
  'plain seeds': [1500, {}],
  'skills a challenge removes': [300, { excludeSkills: new Set(NO_GUARD_EXCLUDED_SKILLS) }],
  'half shuffle': [300, { shuffleShare: 0.5 }],
  'quarter shuffle': [300, { shuffleShare: 0.25 }],
  '5 own skills': [300, { ownClassCount: 5 }],
  '10 own skills': [300, { ownClassCount: 10 }],
  '15 own skills': [300, { ownClassCount: 15 }],
  '20 own skills': [300, { ownClassCount: 20 }],
  '25 own skills': [300, { ownClassCount: 25 }],
  '30 own skills': [100, { ownClassCount: 30 }],
  '10 own skills, one class left out': [200, { ownClassCount: 10, leftOutClasses: ['nec'] }],
  'no Warlock (base game)': [300, { classes: CLASS_DEFS.filter(c => c.code !== 'war') }],
  ...Object.fromEntries(CLASS_DEFS.map(c => [`${c.code} left out`, [100, { leftOutClasses: [c.code] }]])),
  'four classes left out': [200, { leftOutClasses: ['nec', 'dru', 'war', 'ass'] }],
};
for (const [name, [seeds, extra]] of Object.entries(CASES)) {
  test(`${name}: every skill is usable on its class (${seeds} seeds)`, () => {
    for (let seed = 1; seed <= seeds; seed++) {
      const r = place(seed, extra);
      assert.deepEqual(unusable(r), [], `seed ${seed}`);
      const counts = CLASS_DEFS.map(c => r.placements.filter(p => p.targetClass === c.code).length).filter(Boolean);
      assert.ok(counts.every(n => n === 30), `seed ${seed}: ${counts} skills per class`);
      assert.equal(new Set(r.placements.map(p => p.skill.skill)).size, r.placements.length, `seed ${seed}: a skill placed twice`);
      if (name === 'plain seeds') {
        assert.deepEqual(r.placements.filter(p => Math.abs(ROW_TO_LEVEL[p.row] - p.skill.reqlevel) > LEVEL_TOLERANCE), [], `seed ${seed} levels`);
      }
    }
  });
}

test('beside a hand-built class every other class can use its skills (200 seeds)', () => {
  for (let seed = 1; seed <= 200; seed++) {
    // Borrow a class without copies from another seed as the hand-built one.
    const other = place(seed + 5000);
    const copied = new Set(other.substitutes.map(s => s.targetClass));
    const open = CLASS_DEFS.filter(c => !copied.has(c.code));
    const { code } = open[seed % open.length];
    const fixed = { classCode: code, placements: other.placements.filter(p => p.targetClass === code) };
    const r = place(seed, { build: { classes: [{ fixed, pages: other.treeAssignments.get(code) }] } });
    assert.deepEqual(unusable(r), [], `seed ${seed} built ${code}`);
  }
});

const AdmZip = require('adm-zip');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');
const OPTS = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true,
  playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: true,
  teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false,
  hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1,
  xpActs: [], xpDifficulties: [], raceMode: false, enemyShuffle: false,
  openActs: DEFAULT_OPEN_ACTS, mutationIds: [], customMutations: [],
  extras: { seasonal: false, anyClassItems: false },
};

// Seeds whose Barbarian used to get Dragon Claw.
for (const seed of [26, 87, 111]) {
  test(`the mod for seed ${seed}: only the Assassin has skills that need claws`, async () => {
    const { zip, modName } = await generateMod(seed, { ...OPTS, exploration: { ...load('src/lib/exploration.ts').DEFAULT_EXPLORATION, playtest: true } });
    const text = new AdmZip(zip).getEntry(`${modName}.mpq/data/global/excel/skills.txt`).getData().toString('utf8');
    const [headers, ...rows] = text.split(/\r?\n/).filter(Boolean).map(l => l.split('\t'));
    const at = name => headers.indexOf(name);
    assert.ok(at('itypea1') > 0 && at('charclass') > 0);
    const claws = rows.filter(r => r[at('charclass')] && r[at('itypea1')] === 'h2h');
    assert.deepEqual([...new Set(claws.map(r => r[at('charclass')]))].filter(c => c !== 'ass'), []);
  });
}
