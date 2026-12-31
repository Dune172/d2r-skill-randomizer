// Skill mix options (src/lib/skill-mix.ts): own-class skills and left-out classes.
// Run: node --test scripts/verify-skill-mix.mjs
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
  const file = path.resolve(root, name);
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

const { loadSkills, loadTreeGrid } = load('src/lib/data-loader.ts');
const { createRNG } = load('src/lib/randomizer/seed.ts');
const { CLASS_DEFS, activeClassDefs } = load('src/lib/randomizer/config.ts');
const { PARTNER_REQUIRES } = load('src/lib/randomizer/skill-placer.ts');
const { runPlacement } = load('src/lib/randomizer/placement-step.ts');
const mix = load('src/lib/skill-mix.ts');

const skills = loadSkills();
const treePages = loadTreeGrid();
const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
const place = (seed, extra = {}) => runPlacement(createRNG(seed), { treePages, skills, levelBalance: true, unlockClassSkills: true, usableOnly: true, ...extra });
const fingerprint = placed => placed.placements.map(p => `${p.targetClass}:${p.skillIndex}:${p.skill.skill}`).join('|');

function checkShape(placed, tag, classes = CLASS_DEFS) {
  const names = placed.placements.map(p => p.skill.skill);
  assert.equal(new Set(names).size, names.length, `${tag}: a skill row is used twice`);
  for (const def of classes) {
    const mine = placed.placements.filter(p => p.targetClass === def.code);
    assert.equal(mine.length, 30, `${tag} ${def.code}: ${mine.length} skills`);
    assert.equal(new Set(mine.map(p => p.skillIndex)).size, 30, `${tag} ${def.code}: slots reused`);
  }
}

test('helpers: defaults add nothing; values round-trip', () => {
  assert.equal(mix.normalizeOwnClassSkills(undefined), 0);
  assert.equal(mix.normalizeOwnClassSkills('12.7'), 12);
  assert.equal(mix.normalizeOwnClassSkills(99), 30);
  assert.equal(mix.normalizeOwnClassSkills(-3), 0);
  assert.equal(mix.ownClassSkillsParam(0), '');
  assert.equal(mix.ownClassSkillsCacheSegment(0), '');
  assert.equal(mix.ownClassSkillsParam(10), 'own=10');
  assert.equal(mix.ownClassSkillsCacheSegment(10), ':own10');
  assert.equal(mix.parseOwnClassSkills(null), 0);
  assert.equal(mix.parseOwnClassSkills('10'), 10);
  assert.deepEqual(mix.normalizeLeftOutClasses(undefined), []);
  assert.deepEqual(mix.normalizeLeftOutClasses(['sor', 'ama', 'sor', 'xyz']), ['ama', 'sor']);
  assert.deepEqual(mix.normalizeLeftOutClasses('war.ama.nec.pal'), ['ama', 'nec', 'pal']);
  assert.deepEqual(mix.normalizeLeftOutClasses(['war', 'ama'], true), ['ama']);
  assert.equal(mix.leftOutParam([]), '');
  assert.equal(mix.leftOutCacheSegment([]), '');
  assert.equal(mix.leftOutParam(['ama', 'sor']), 'leaveOut=ama.sor');
  assert.equal(mix.leftOutCacheSegment(['ama', 'sor']), ':out-ama.sor');
  assert.deepEqual(mix.parseLeftOutClasses('ama.sor'), ['ama', 'sor']);
});

test('defaults place exactly the same trees as before', () => {
  for (const seed of SEEDS.slice(0, 10)) {
    assert.equal(fingerprint(place(seed, { ownClassCount: 0, leftOutClasses: [] })), fingerprint(place(seed)), `seed ${seed}`);
  }
});

test('own-class skills: every class keeps at least N of its own, mixed into random pages', () => {
  for (const n of [5, 10, 20, 30]) {
    for (const seed of SEEDS) {
      const tag = `own ${n} seed ${seed}`;
      const placed = place(seed, { ownClassCount: n });
      checkShape(placed, tag);
      const subNames = new Set(placed.substitutes.map(s => s.droppedSkill.skill));
      for (const def of CLASS_DEFS) {
        const mine = placed.placements.filter(p => p.targetClass === def.code);
        const own = mine.filter(p => !subNames.has(p.skill.skill) && p.skill.charclass === def.code).length;
        const subs = mine.filter(p => subNames.has(p.skill.skill)).length;
        assert.ok(own >= Math.min(n, 30 - subs), `${tag} ${def.code}: only ${own} own skills (${subs} copies)`);
        // Co-placement keys kept at home have a peer at home.
        for (const p of mine) {
          const peers = PARTNER_REQUIRES[p.skill.skill];
          if (!peers || subNames.has(p.skill.skill)) continue;
          assert.ok(mine.some(q => peers.includes(q.skill.skill)), `${tag}: ${p.skill.skill} on ${def.code} without ${peers}`);
        }
      }
      assert.equal(fingerprint(place(seed, { ownClassCount: n })), fingerprint(placed), `${tag} deterministic`);
    }
  }
  // Mixed, not pinned: the pages are random, so trees differ from a vanilla layout.
  const pages = place(1, { ownClassCount: 10 }).treeAssignments.get('ama').map(p => `${p.classCode}-${p.treeIndex}`);
  assert.notDeepEqual(pages, ['ama-1', 'ama-2', 'ama-3']);
});

test('own-class skills are ignored by a partial shuffle', () => {
  for (const seed of SEEDS.slice(0, 5)) {
    assert.equal(fingerprint(place(seed, { shuffleShare: 0.5, ownClassCount: 10 })),
      fingerprint(place(seed, { shuffleShare: 0.5 })), `seed ${seed}`);
  }
});

for (const leftOut of [['ama'], ['sor', 'war'], ['ama', 'nec', 'dru']]) {
  test(`left out ${leftOut.join('+')}: none of their skills placed, copies spread evenly`, () => {
    for (const n of [0, 10]) {
      for (const seed of SEEDS) {
        const tag = `out ${leftOut} own ${n} seed ${seed}`;
        const placed = place(seed, { leftOutClasses: leftOut, ...(n ? { ownClassCount: n } : {}) });
        checkShape(placed, tag);
        const subNames = new Set(placed.substitutes.map(s => s.droppedSkill.skill));
        for (const p of placed.placements) {
          if (subNames.has(p.skill.skill)) continue;
          assert.ok(!leftOut.includes(p.skill.charclass), `${tag}: ${p.skill.skill} (${p.skill.charclass}) placed on ${p.targetClass}`);
        }
        for (const s of placed.substitutes) {
          assert.ok(!leftOut.includes(s.sourceSkill.charclass), `${tag}: a copy of ${s.sourceSkill.skill}`);
        }
        const leftOutSkills = skills.filter(s => leftOut.includes(s.charclass)).length;
        const copies = placed.substitutes.filter(s => leftOut.includes(s.droppedSkill.charclass));
        assert.equal(copies.length, leftOutSkills, `${tag}: ${copies.length} copies for ${leftOutSkills} skills`);
        const perClass = CLASS_DEFS.map(def => copies.filter(s => s.targetClass === def.code).length);
        assert.ok(Math.max(...perClass) - Math.min(...perClass) <= 1, `${tag}: uneven copies ${perClass}`);
      }
    }
  });
}

test('left out classes work for a base-game mod (seven classes)', () => {
  const classes = activeClassDefs(true);
  for (const seed of SEEDS.slice(0, 10)) {
    const placed = place(seed, { classes, leftOutClasses: ['ama'], ownClassCount: 10 });
    checkShape(placed, `base seed ${seed}`, classes);
    assert.ok(!placed.placements.some(p => p.targetClass === 'war'), 'no Warlock in a base-game mod');
  }
});
