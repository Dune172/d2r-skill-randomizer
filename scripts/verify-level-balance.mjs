// Level balancing in skill placement: shuffled skills stay within LEVEL_TOLERANCE (6)
// levels of their vanilla required level, without breaking any other placement rule.
// Run: node --test scripts/verify-level-balance.mjs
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
const { CLASS_DEFS } = load('src/lib/randomizer/config.ts');
const {
  ROW_TO_LEVEL, LEVEL_TOLERANCE, levelBalancedPlacement, lockedClassSkills,
  COPACEMENT_REQUIRES, SKILL_CLASS_EXCLUSIONS,
} = load('src/lib/randomizer/skill-placer.ts');
const { runPlacement } = load('src/lib/randomizer/placement-step.ts');
const { NO_GUARD_EXCLUDED_SKILLS } = load('src/lib/randomizer/mutations/no-guard.ts');

const treePages = loadTreeGrid();
const skills = loadSkills();
const quiet = fn => {
  const warn = console.warn;
  console.warn = () => {};
  try { return fn(); } finally { console.warn = warn; }
};
const place = (seed, extra = {}) => quiet(() => runPlacement(createRNG(seed), { treePages, skills, ...extra }));
const drift = p => Math.abs(ROW_TO_LEVEL[p.row] - p.skill.reqlevel);
const real = r => {
  const subs = new Set(r.substitutes.map(s => s.droppedSkill.skill));
  return r.placements.filter(p => !subs.has(p.skill.skill));
};

/** Each class's skills in challenge 18 as it launched (names sorted and hashed). */
const C18_CLASS_SETS = {
  ama: 'ac621e090e', sor: 'ad4c4604e4', nec: 'c22063ee50', pal: '147ad5b51b',
  bar: '2346c5fafb', dru: 'e86b35badd', ass: 'be36846cbc', war: 'dc61443008',
};

/** Every placement rule a balanced layout must still obey. */
function assertRules(r, tag, unlocked = false) {
  const locked = lockedClassSkills(unlocked);
  for (const c of CLASS_DEFS) assert.equal(r.placements.filter(p => p.targetClass === c.code).length, 30, `${tag} ${c.code} count`);
  const names = r.placements.map(p => p.skill.skill);
  assert.equal(new Set(names).size, names.length, `${tag} a skill placed twice`);
  const classOf = new Map(r.placements.map(p => [p.skill.skill, p.targetClass]));
  const subs = new Set(r.substitutes.map(s => s.droppedSkill.skill));
  for (const p of real(r)) {
    const pin = locked[p.skill.skill];
    if (pin) assert.equal(p.targetClass, pin, `${tag} ${p.skill.skill} left its pinned class`);
    assert.ok(!SKILL_CLASS_EXCLUSIONS[p.targetClass]?.has(p.skill.skill), `${tag} ${p.skill.skill} on excluded ${p.targetClass}`);
  }
  for (const [key, peers] of Object.entries(COPACEMENT_REQUIRES)) {
    if (!classOf.has(key) || subs.has(key)) continue;
    if (!peers.some(peer => classOf.has(peer))) continue;
    assert.ok(peers.some(peer => classOf.get(peer) === classOf.get(key)), `${tag} ${key} away from ${peers}`);
  }
}

test('the gate: Generate seeds and challenges from 18 on, never Archipelago', () => {
  assert.equal(LEVEL_TOLERANCE, 6);
  assert.equal(levelBalancedPlacement(0), true);
  assert.equal(levelBalancedPlacement(17), false);
  assert.equal(levelBalancedPlacement(18), true);
  assert.equal(levelBalancedPlacement(30), true);
  assert.equal(levelBalancedPlacement(0, true), false);
});

test('challenge 18: Rabies sits near level 18, with Werewolf, and nothing is more than 6 levels off', () => {
  const r = place(18 * 1337, { levelBalance: true });
  const rabies = r.placements.find(p => p.skill.skill === 'Rabies');
  const wolf = r.placements.find(p => p.skill.skill === 'Wearwolf');
  if (rabies && !r.substitutes.some(s => s.droppedSkill.skill === 'Rabies')) {
    assert.ok(drift(rabies) <= LEVEL_TOLERANCE, `Rabies at level ${ROW_TO_LEVEL[rabies.row]}`);
    assert.equal(rabies.targetClass, wolf.targetClass);
  }
  assert.deepEqual(real(r).filter(p => drift(p) > LEVEL_TOLERANCE).map(p => p.skill.skill), []);
  assertRules(r, 'c18');
});

test('challenge 18 was live when substitutes were balanced: its Teleport copy is in range and every class keeps its skills', () => {
  const r = place(24066, { levelBalance: true });
  assert.deepEqual(r.placements.filter(p => drift(p) > LEVEL_TOLERANCE).map(p => p.skill.skill), []);
  const sub = r.substitutes.find(s => s.sourceSkill.skill === 'Teleport');
  assert.equal(sub.targetClass, 'bar');
  const sets = Object.fromEntries(CLASS_DEFS.map(c => [c.code, createHash('sha1')
    .update(r.placements.filter(p => p.targetClass === c.code).map(p => p.skill.skill).sort().join()).digest('hex').slice(0, 10)]));
  assert.deepEqual(sets, C18_CLASS_SETS);
  assertRules(r, 'c18 live');
});

// Generate seeds and challenges from 19 on also shuffle the unlocked class skills.
for (const unlockClassSkills of [false, true]) {
  test(`200 seeds: every shuffled skill and substitute within 6 levels, every rule kept${unlockClassSkills ? ' (unlocked class skills)' : ''}`, () => {
    for (let seed = 1; seed <= 200; seed++) {
      const excludeSkills = seed % 4 === 0 ? NO_GUARD_EXCLUDED_SKILLS : undefined;
      const r = place(seed, { levelBalance: true, unlockClassSkills, ...(excludeSkills ? { excludeSkills: new Set(excludeSkills) } : {}) });
      // Substitutes too: their skill carries the source's vanilla level.
      const off = r.placements.filter(p => drift(p) > LEVEL_TOLERANCE);
      assert.deepEqual(off.map(p => `${p.skill.skill} ${p.skill.reqlevel}->${ROW_TO_LEVEL[p.row]}`), [], `seed ${seed}`);
      assertRules(r, `seed ${seed}`, unlockClassSkills);
    }
  });
}

test('balancing draws no RNG: same tree pages and substitutes as an unbalanced seed', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const a = place(seed, { levelBalance: true });
    const b = place(seed);
    const pages = r => [...r.treeAssignments].map(([cls, trees]) => [cls, trees.map(t => t.slots.map(s => s.skill ?? '').join())]);
    assert.deepEqual(pages(a), pages(b), `seed ${seed} pages`);
    const subs = r => r.substitutes.map(s => [s.droppedSkill.skill, s.sourceSkill.skill, s.targetClass]);
    assert.deepEqual(subs(a), subs(b), `seed ${seed} substitutes`);
  }
});

test('a partial shuffle keeps its stay-at-home skills in their vanilla slots', () => {
  for (const share of [0.5, 0.25]) {
    for (let seed = 1; seed <= 30; seed++) {
      const a = place(seed, { levelBalance: true, shuffleShare: share });
      const b = place(seed, { shuffleShare: share });
      // Skills in their own vanilla slot. Without balancing that is the stay-at-home
      // share plus a few moving skills dealt back to their own slot by chance; balancing
      // never moves the first group, so it may only lose some of the second.
      const atHome = r => new Set(real(r).filter(p => {
        const page = r.treeAssignments.get(p.targetClass)[p.tabIndex];
        return page.slots.find(g => g.row === p.row && g.col === p.col)?.skill === p.skill.skill;
      }).map(p => p.skill.skill));
      const kept = atHome(a), was = atHome(b);
      const lost = [...was].filter(s => !kept.has(s));
      assert.ok(lost.length <= Math.ceil(was.size * 0.05), `${share} seed ${seed}: ${lost.length} of ${was.size} left home`);
      assert.ok(kept.size >= Math.round(was.size * 0.95), `${share} seed ${seed} home count`);
      assertRules(a, `${share} seed ${seed}`);
    }
  }
});
