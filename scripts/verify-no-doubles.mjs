/** No class ever shows the same skill twice: node --test scripts/verify-no-doubles.mjs */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { load } from './lib/load-ts.mjs';

const { loadSkills, loadTreeGrid } = load('src/lib/data-loader.ts');
const { createRNG } = load('src/lib/randomizer/seed.ts');
const { CLASS_DEFS } = load('src/lib/randomizer/config.ts');
const { SKILL_CLASS_EXCLUSIONS, COPACEMENT_REQUIRES, LEVEL_TOLERANCE, ROW_TO_LEVEL, lockedClassSkills } = load('src/lib/randomizer/skill-placer.ts');
const { newRules, PLAYTEST_RELEASED } = load('src/lib/playtest.ts');
const { resolveMechanics } = load('src/lib/randomizer/skill-mechanics.ts');
const { runPlacement } = load('src/lib/randomizer/placement-step.ts');
const { NO_GUARD_EXCLUDED_SKILLS } = load('src/lib/randomizer/mutations/no-guard.ts');
const treePages = loadTreeGrid(), skills = loadSkills(), locked = lockedClassSkills(true);
console.warn = () => {};
const place = (seed, extra = {}) => runPlacement(createRNG(seed),
  { treePages, skills, levelBalance: true, unlockClassSkills: true, noDoubles: true, ...extra });

/** What each placement really runs (a stand-in runs its source), then the repeats per class. */
const shown = r => { const m = resolveMechanics(r.substitutes); return p => m.get(p.skill.skill) ?? p.skill.skill; };
function doubles(r) {
  const seen = new Set(), of = shown(r);
  return r.placements.map(p => `${p.targetClass}: ${of(p)}`).filter(k => seen.size === seen.add(k).size);
}

test('the gate: Generate seeds and challenges from 20 on, never Archipelago', () => {
  // Generate page mods only for playtesters, for now.
  assert.deepEqual([0, 18, 19, 20].map(w => newRules(w)), [PLAYTEST_RELEASED, false, false, true]);
  assert.equal(newRules(0, false, true), true);
  assert.equal(newRules(0, true, true), false);
});

test('the check sees the bug: without the rule about 1 seed in 8 has a double', () => {
  let n = 0;
  for (let seed = 1; seed <= 300; seed++) if (doubles(place(seed, { noDoubles: false })).length) n++;
  assert.ok(n > 15, `${n} of 300`);
});

const CASES = {
  'plain seeds': [1500, {}],
  'skills a challenge removes': [300, { excludeSkills: new Set(NO_GUARD_EXCLUDED_SKILLS) }],
  'half shuffle': [300, { shuffleShare: 0.5 }],
  'quarter shuffle': [300, { shuffleShare: 0.25 }],
  ...Object.fromEntries([5, 10, 15, 20, 25, 30].map(n => [`${n} own skills`, [150, { ownClassCount: n }]])),
  '10 own skills, one class left out': [200, { ownClassCount: 10, leftOutClasses: ['nec'] }],
  'no Warlock (base game)': [300, { classes: CLASS_DEFS.filter(c => c.code !== 'war') }],
  ...Object.fromEntries(CLASS_DEFS.map(c => [`${c.code} left out`, [80, { leftOutClasses: [c.code] }]])),
  'four classes left out': [200, { leftOutClasses: ['nec', 'dru', 'war', 'ass'] }],
};
for (const [name, [seeds, extra]] of Object.entries(CASES)) {
  test(`${name}: no doubles, and only doubled stand-ins change (${seeds} seeds)`, () => {
    for (let seed = 1; seed <= seeds; seed++) {
      const r = place(seed, extra), was = place(seed, { ...extra, noDoubles: false });
      assert.deepEqual(doubles(r), [], `seed ${seed}`);
      const now = shown(r), before = shown(was);
      const changed = r.placements.filter((p, i) => {
        const q = was.placements[i];
        assert.deepEqual([p.targetClass, p.tabIndex, p.row, p.col, p.skill.skill], [q.targetClass, q.tabIndex, q.row, q.col, q.skill.skill], `seed ${seed}: a skill moved`);
        return now(p) !== before(q);
      });
      assert.equal(changed.length, doubles(was).length, `seed ${seed}: changed ${changed.map(now)}`);
      for (const p of changed) {
        const s = now(p);
        assert.ok(!(s in locked) && !(s in COPACEMENT_REQUIRES) && !SKILL_CLASS_EXCLUSIONS[p.targetClass]?.has(s), `seed ${seed}: ${s} can't be used on ${p.targetClass}`);
        const real = skills.find(k => k.skill === s);
        assert.equal(p.skill.reqlevel, real.reqlevel, `seed ${seed}: ${s} carries another skill's data`);
        if (name === 'plain seeds') assert.ok(Math.abs(ROW_TO_LEVEL[p.row] - real.reqlevel) <= LEVEL_TOLERANCE, `seed ${seed}: ${s} in row ${p.row}`);
      }
    }
  });
}

test('beside a hand-built class no other class has a double (200 seeds)', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const other = place(seed + 5000);
    const copied = new Set(other.substitutes.map(s => s.targetClass));
    const open = CLASS_DEFS.filter(c => !copied.has(c.code));
    const { code } = open[seed % open.length];
    const fixed = { classCode: code, placements: other.placements.filter(p => p.targetClass === code) };
    assert.deepEqual(doubles(place(seed, { build: { classes: [{ fixed, pages: other.treeAssignments.get(code) }] } })), [], `seed ${seed} built ${code}`);
  }
});

// Finished mods, read the way the game does: the name each skill row shows. These seeds had doubles.
const AdmZip = createRequire(import.meta.url)('adm-zip');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');
for (const seed of [1, 3, 5]) test(`the mod for seed ${seed}: every class shows 30 different skills`, async () => {
  assert.ok(doubles(place(seed, { noDoubles: false })).length, 'this seed no longer shows the bug');
  const { zip, modName } = await generateMod(seed, {
    classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true, playersEnabled: false,
    playersCount: 1, playersActs: [], startingTeleportStaff: false, teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire',
    teleportStaffSpeed: false, hirelingAura: false, disableChat: false, startingHoradricCube: false, xpMultiplier: 1, xpActs: [],
    xpDifficulties: [], raceMode: false, enemyShuffle: false, openActs: DEFAULT_OPEN_ACTS, mutationIds: [], customMutations: [],
    extras: { seasonal: false, anyClassItems: false }, exploration: { ...load('src/lib/exploration.ts').DEFAULT_EXPLORATION, playtest: true },
  });
  const table = f => { const [h, ...rows] = new AdmZip(zip).getEntry(`${modName}.mpq/data/global/excel/${f}`).getData().toString('utf8').split(/\r?\n/).filter(Boolean).map(l => l.split('\t')); return rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
  const name = new Map(table('skilldesc.txt').map(r => [r.skilldesc, r['str name']]));
  const rows = table('skills.txt');
  for (const { code } of CLASS_DEFS) {
    const names = rows.filter(r => r.charclass === code).map(r => name.get(r.skilldesc));
    assert.equal(names.length, 30, code);
    assert.equal(new Set(names).size, 30, `${code} shows ${names.filter((n, i) => names.indexOf(n) !== i)} twice`);
  }
});
