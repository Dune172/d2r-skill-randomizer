// The "Your Barbarian has Blizzard." line on the Generate page (src/lib/strange-skill.ts):
// what it names is really in that class's tree, castable there, and never a stand-in.
// Run: node --test scripts/verify-strange-skill.mjs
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
function load(name) {
  let file = path.resolve(root, name);
  if (!fs.existsSync(file)) file = file.replace(/\.ts$/, '/index.ts');
  if (modules.has(file)) return modules.get(file).exports;
  const mod = { exports: {} };
  modules.set(file, mod);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  new Function('require', 'module', 'exports', code)(spec =>
    spec.startsWith('.') ? load(path.resolve(path.dirname(file), `${spec}.ts`))
      : spec.startsWith('@/') ? load(path.join(root, 'src', `${spec.slice(2)}.ts`))
        : require(spec), mod, mod.exports);
  return mod.exports;
}

const { KNOWN, pickStrangeSkill } = load('src/lib/strange-skill.ts');
const { buildPreview } = load('src/lib/randomizer/preview.ts');
const { createRNG } = load('src/lib/randomizer/seed.ts');
const { loadSkills, loadTreeGrid, loadSkillDescs, loadSkillStrings } = load('src/lib/data-loader.ts');
const { runPlacement } = load('src/lib/randomizer/placement-step.ts');
const { HARDCODED_CLASS_SKILLS, COPACEMENT_REQUIRES, SKILL_CLASS_EXCLUSIONS } = load('src/lib/randomizer/skill-placer.ts');

const quiet = fn => {
  const warn = console.warn;
  console.warn = () => {};
  try { return fn(); } finally { console.warn = warn; }
};
const preview = (seed, extra = {}) => quiet(() => buildPreview({ seed, mutationIds: [], maskSkills: false, ...extra }));

// In-game name → internal skills.txt name, for the 240 class skills.
const strings = new Map(loadSkillStrings().map(s => [s.Key, s.enUS]));
const internal = new Map(loadSkills().map(s => [strings.get(loadSkillDescs().get(s.skilldesc)?.strName ?? '')?.trim(), s.skill]));

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);
const previews = SEEDS.map(s => preview(s));

test('every name on the list is a real skill that any class can use on its own', () => {
  // Skills that do nothing without a partner skill on the same class.
  const needsPartner = ['Golem Mastery', 'Summon Resist', 'Demonic Mastery', 'Death Mark', 'Blood Oath',
    'Engorge', 'Blood Boil', 'Consume', 'Enhanced Entropy', ...Object.keys(COPACEMENT_REQUIRES)];
  const excluded = Object.values(SKILL_CLASS_EXCLUSIONS).flatMap(s => [...s]);
  for (const name of Object.keys(KNOWN)) {
    const skill = internal.get(name);
    assert.ok(skill, `${name} is not an in-game skill name`);
    assert.ok(!(skill in HARDCODED_CLASS_SKILLS), `${name} stays on its own class`);
    assert.ok(!needsPartner.includes(skill) && !needsPartner.includes(name), `${name} needs a partner skill`);
    assert.ok(!excluded.includes(skill), `${name} doesn't work on every class`);
  }
});

test('the pick is in that class, late in the tree, off its own class and not a stand-in', () => {
  const treePages = loadTreeGrid();
  const skills = loadSkills();
  for (const p of previews) {
    const pick = pickStrangeSkill(p);
    if (!pick) continue;
    const cls = p.classes.find(c => c.name === pick.className);
    const shown = cls.tabs.flatMap(t => t.skills).filter(s => s.name === pick.skillName);
    assert.equal(shown.length, 1);
    assert.ok(shown[0].row >= 4 && shown[0].originalClass !== cls.code);
    const { placements, substitutes } = quiet(() => runPlacement(createRNG(p.seed), {
      treePages, skills, levelBalance: true, unlockClassSkills: true,
    }));
    const real = placements.filter(x => x.skill.skill === internal.get(pick.skillName));
    assert.equal(real.length, 1, `seed ${p.seed}: ${pick.skillName}`);
    assert.equal(real[0].targetClass, cls.code);
    assert.ok(!substitutes.some(s => s.droppedSkill.skill === real[0].skill.skill), `seed ${p.seed}: stand-in`);
  }
});

test('nearly every seed has a pick, the same one each time, and not always the same class', () => {
  const picks = previews.map(pickStrangeSkill);
  assert.ok(picks.filter(Boolean).length >= SEEDS.length * 0.95, `${picks.filter(Boolean).length} of ${SEEDS.length}`);
  assert.deepEqual(previews.map(pickStrangeSkill), picks);
  const perClass = {};
  for (const p of picks) if (p) perClass[p.className] = (perClass[p.className] ?? 0) + 1;
  assert.ok(Object.keys(perClass).length >= 5, JSON.stringify(perClass));
  const distinct = new Set(picks.map(p => p?.skillName));
  assert.ok(distinct.size >= 12, [...distinct].join(', '));
  if (process.env.SHOW) console.log(perClass, distinct.size, picks.slice(0, 12).map(p => p && `${p.className}: ${p.skillName}`));
});

test('Mystery Box and Forgotten Arts name nothing', () => {
  assert.equal(pickStrangeSkill(preview(5, { maskSkills: true })), null);
  assert.equal(pickStrangeSkill({ seed: 5, masked: false, classes: [] }), null);
});

test('a base-game mod never names the Warlock', () => {
  for (const seed of SEEDS.slice(0, 60)) {
    assert.notEqual(pickStrangeSkill(preview(seed, { baseGame: true }))?.className, 'Warlock');
  }
});
