// Mercenaries and monsters never perform a substituted skill row, monster skills keep
// their slots (AIs read them by slot: Duriel's Holy Freeze must stay in slot 4), and every
// monster aura (Duriel, superuniques, Krampus, Act II mercenaries) is a real aura.
// Run: node --test scripts/verify-merc-monster-skills.mjs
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
// Challenge 18 (Krampusnacht) as the site builds it: seed 24066 substitutes Jab and Inferno.
const CHALLENGE_18 = {
  ...OPTS, weeklyEnabled: true, weekNumber: 18, mutationIds: [13, 20, 21], itemRando: 2,
  enemyShuffle: true, openActs: normalizeOpenActs({ acts: [2, 3], shuffle: true }),
  startingTeleportStaff: true, startingHoradricCube: true, xpMultiplier: 1.5, xpActs: [1, 2, 3, 4, 5], xpDifficulties: [1, 2, 3],
};

const readTable = (text) => {
  const lines = text.replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
  return { headers: lines[0], rows: lines.slice(1) };
};
const vanilla = (name) => readTable(fs.readFileSync(path.join(root, 'data', 'txt', name), 'utf8'));
const MECHANICS = ['srvstfunc', 'srvdofunc', 'cltstfunc', 'cltdofunc', 'srvmissile', 'srvmissilea', 'cltmissilea',
  'aurastate', 'itypea1', 'EType', 'monanim'];
// Not anim/seqtrans (player animation codes, remapped per class; monsters use monanim and their
// own modes) and not calc/Param (synergy formulas are rewritten for the new tree).
// Deliberate off-class edits in skills-writer.ts, not substitutions: Smite gets the generic
// melee start (srvstfunc 32) and Holy Shield loses its holyshield state.
const DELIBERATE = { Smite: ['srvstfunc'], 'Holy Shield': ['aurastate'] };

async function check(seed, opts, label) {
  const result = await generateMod(seed, opts);
  const files = new Map(new AdmZip(result.zip).getEntries().map(e => [e.entryName, e]));
  const raw = (name) => files.get(`${result.modName}.mpq/data/global/excel/${name}`)?.getData().toString('utf8');
  const skills = readTable(raw('skills.txt'));
  const hireling = raw('hireling.txt') ? readTable(raw('hireling.txt')) : vanilla('hireling.txt');
  const monstats = readTable(raw('monstats.txt'));
  const vSkills = vanilla('skills.txt'), vMon = vanilla('monstats.txt');
  const col = (t, n) => t.headers.indexOf(n);
  const vByName = new Map(vSkills.rows.map(r => [r[0], r]));
  const byName = new Map(skills.rows.map(r => [r[0], r]));
  /** A row "substituted" this seed: same name, another skill's mechanics. */
  const substituted = new Set([...byName].filter(([n, r]) => vByName.has(n) &&
    MECHANICS.some(c => col(vSkills, c) !== -1 && !DELIBERATE[n]?.includes(c) &&
      r[col(skills, c)] !== vByName.get(n)[col(vSkills, c)])).map(([n]) => n));

  const bad = [];
  let auraSubs = 0;
  for (const row of hireling.rows) for (let i = 1; i <= 6; i++) {
    const s = row[col(hireling, `Skill${i}`)];
    // An aura slot may keep a substituted row that now holds an aura (it runs as one).
    if (s && substituted.has(s) && row[col(hireling, `Mode${i}`)] === '1' && byName.get(s)[col(skills, 'aurastate')]) { auraSubs++; continue; }
    if (s && substituted.has(s)) bad.push(`${row[0]} Skill${i}=${s} [${MECHANICS.filter(c => col(vSkills, c) !== -1 && byName.get(s)[col(skills, c)] !== vByName.get(s)[col(vSkills, c)]).map(c => `${c}:${vByName.get(s)[col(vSkills, c)]}->${byName.get(s)[col(skills, c)]}`).join(" ")}]`);
  }
  assert.deepEqual(bad, [], `${label}: mercenary skills on substituted rows`);

  // The game stops reading a mercenary's skills at the first empty slot (D2MOO
  // MONSTERAI_InitHireling), so no skill may sit after an empty one.
  const gaps = [];
  for (const row of hireling.rows) {
    let empty = 0;
    for (let i = 1; i <= 6; i++) {
      const s = row[col(hireling, `Skill${i}`)]?.trim();
      if (!s) { empty ||= i; continue; }
      if (empty) gaps.push(`${row[0]} ${row[1]} L${row[col(hireling, 'Level')]}: Skill${empty} empty before Skill${i}=${s}`);
    }
  }
  assert.deepEqual(gaps, [], `${label}: mercenary skills after an empty slot`);

  // Every Act II mercenary keeps an aura (Mode 1), whatever happens to Jab.
  const auraless = hireling.rows.filter(r => r[col(hireling, 'Act')] === '2' && r[0] === 'Desert Mercenary' &&
    ![1, 2, 3, 4, 5, 6].some(i => r[col(hireling, `Skill${i}`)]?.trim() && r[col(hireling, `Mode${i}`)] === '1'))
    .map(r => `${r[1]} L${r[col(hireling, 'Level')]}`);
  assert.deepEqual(auraless, [], `${label}: Act II mercenaries without an aura`);

  // Monster slots: each holds its vanilla skill (by name; ids remapped) or is blank.
  const vMonById = new Map(vMon.rows.map(r => [r[0], r]));
  const name = (t, v) => /^\d+$/.test(v) ? t.rows[Number(v)]?.[0] : v;
  const shifted = [];
  for (const row of monstats.rows) {
    const v = vMonById.get(row[0]);
    if (!v) continue;
    for (let i = 1; i <= 8; i++) {
      const now = row[col(monstats, `Skill${i}`)], was = v[col(vMon, `Skill${i}`)];
      if (!now) continue;
      if (name(skills, now) !== name(vSkills, was)) shifted.push(`${row[0]} Skill${i}: ${was} -> ${now}`);
      if (substituted.has(name(skills, now))) shifted.push(`${row[0]} Skill${i}: substituted ${now}`);
    }
  }
  assert.deepEqual(shifted, [], `${label}: monster skill slots`);

  const duriel = monstats.rows.find(r => r[0] === 'duriel');
  assert.equal(duriel[col(monstats, 'Skill4')], 'MonHolyFreeze', `${label}: Duriel's aura in slot 4`);
  assert.equal(duriel[col(monstats, 'Sk4mode')], 'NU');

  // Aura Enchanted names its auras by fixed skill id, which the row reorder moves: random
  // bosses can't roll it, and no superunique keeps it (monster-auras.ts).
  const monumod = readTable(raw('monumod.txt'));
  assert.equal(monumod.rows.find(r => r[col(monumod, 'id')] === '30')?.[col(monumod, 'enabled')], '0', `${label}: Aura Enchanted still rolls`);
  const su = readTable(raw('superuniques.txt'));
  const enchanted = su.rows.filter(r => ['Mod1', 'Mod2', 'Mod3'].some(c => r[col(su, c)] === '30')).map(r => r[0]);
  assert.deepEqual(enchanted, [], `${label}: superuniques still Aura Enchanted`);

  // Every monprop aura (superuniques, Krampus) names a real aura row this seed.
  const monprop = readTable(raw('monprop.txt'));
  const auraProps = new Map();
  const badAuras = [];
  for (const row of monprop.rows) for (const h of monprop.headers) {
    if (!/^prop\d+/.test(h) || row[col(monprop, h)] !== 'aura') continue;
    const par = row[col(monprop, h.replace('prop', 'par'))], target = skills.rows[Number(par)];
    if (!target || target[col(skills, 'aura')] !== '1' || substituted.has(target[0])) badAuras.push(`${row[0]} ${h}: ${par} = ${target?.[0]}`);
    (auraProps.get(row[0]) ?? auraProps.set(row[0], []).get(row[0])).push(target?.[0]);
  }
  assert.deepEqual(badAuras, [], `${label}: monprop auras that are not auras`);

  // The superuniques that were Aura Enchanted carry an aura in every difficulty, unless
  // Krampus took their slot. Bremm and De Seis on their own copy of their row (their rows
  // are every Council member's and Oblivion Knight's); Hephasto on his (the Hellforge quest
  // starts by his row).
  const graphicsRaw = files.get(`${result.modName}.mpq/data/hd/character/monsters.json`)?.getData().toString('utf8');
  const graphics = graphicsRaw ? JSON.parse(graphicsRaw.replace(/^﻿/, '')) : {};
  for (const [boss, own] of [['Bremm Sparkfist', false], ['Lord De Seis', false], ['The Feature Creep', true]]) {
    const s = su.rows.find(r => r[0] === boss), cls = s[col(su, 'Class')];
    if (cls.startsWith('d2rr_krampus')) continue;
    const mon = monstats.rows.find(r => r[0] === cls);
    if (own) assert.equal(cls, 'hephasto', `${label}: ${boss} keeps his row`);
    else {
      assert.ok(cls.startsWith('d2rr_aura_'), `${label}: ${boss} has no copy of his row (${cls})`);
      assert.ok(graphics[cls], `${label}: ${boss}'s copy ${cls} has no HD token`);
    }
    const auras = auraProps.get(mon[col(monstats, 'MonProp')]) ?? [];
    assert.equal(auras.length, 3, `${label}: ${boss} has ${auras.length} aura props (one per difficulty)`);
    if (boss === 'Lord De Seis') assert.deepEqual(auras, ['Fanaticism', 'Fanaticism', 'Fanaticism'], `${label}: De Seis's aura`);
  }
  if (auraSubs) console.log(`${label}: ${auraSubs} aura slots keep a substituted aura row`);
  return substituted;
}

test('challenge 18: substituted Jab and Inferno leave the mercenaries; Duriel, Krampus and the superuniques keep their auras', async () => {
  const substituted = await check(24066, CHALLENGE_18, 'challenge 18');
  assert.ok(substituted.has('Jab') && substituted.has('Inferno'), 'seed 24066 still substitutes Jab and Inferno');
});

test('Generate seeds, with and without mercenary auras', async () => {
  let jab = 0;
  for (const seed of [1, 7, 42, 1337, 9001, 31337, 555, 2024]) {
    for (const hirelingAura of [true, false]) {
      const s = await check(seed, { ...OPTS, hirelingAura }, `seed ${seed} aura ${hirelingAura}`);
      if (s.has('Jab')) jab++;
    }
  }
  console.log(`Jab substituted in ${jab / 2} of 8 seeds`);
});
