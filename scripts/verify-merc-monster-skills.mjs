// Mercenaries and monsters never perform a substituted skill row (a mercenary keeps the
// skill through a vanilla copy), monster skills keep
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
const { getMutationExcludedSkillsFor } = load('src/lib/randomizer/mutations/index.ts');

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

  // A mercenary keeps every skill it has in vanilla: a substituted one through a vanilla
  // copy appended to skills.txt (merc-skill-copies.ts). Only a skill a challenge rule bans
  // everywhere (No Guard's Iron Skin) is taken out.
  const vHireling = vanilla('hireling.txt');
  const banned = getMutationExcludedSkillsFor(opts.mutationIds, opts.weekNumber);
  const slotsOf = (t, r) => [1, 2, 3, 4, 5, 6].map(i => r[col(t, `Skill${i}`)]?.trim()).filter(Boolean);
  // With mercenary auras on, every mercenary also has exactly one aura (Mode 1) on a real
  // aura row: the Act II mercenary in place of its vanilla one, the others after all their
  // vanilla skills (hireling-writer.ts).
  const lost = [], auras = [];
  const nonAura = (t, r) => [1, 2, 3, 4, 5, 6].filter(i => r[col(t, `Skill${i}`)]?.trim() && r[col(t, `Mode${i}`)] !== '1')
    .map(i => r[col(t, `Skill${i}`)].trim());
  hireling.rows.forEach((r, n) => {
    const v = vHireling.rows[n], where = `${r[0]} ${r[1]} L${r[col(hireling, 'Level')]}`;
    const want = nonAura(vHireling, v).filter(s => !banned.has(s)).join(', ');
    const have = nonAura(hireling, r).map(s => s.replace(/^Mercenary /, '')).join(', ');
    if (have !== want) lost.push(`${where}: ${have} (vanilla ${nonAura(vHireling, v).join(', ')})`);
    if (!opts.hirelingAura) return;
    const mode1 = [1, 2, 3, 4, 5, 6].filter(i => r[col(hireling, `Skill${i}`)]?.trim() && r[col(hireling, `Mode${i}`)] === '1')
      .map(i => r[col(hireling, `Skill${i}`)].trim());
    if (mode1.length !== 1 || !byName.get(mode1[0])?.[col(skills, 'aurastate')]?.trim()) auras.push(`${where}: ${mode1.join(', ') || 'no aura'}`);
  });
  assert.deepEqual(lost, [], `${label}: mercenaries missing skills`);
  assert.deepEqual(auras, [], `${label}: mercenaries without exactly one real aura`);
  const skilldesc = readTable(raw('skilldesc.txt'));
  const vSkilldesc = vanilla('skilldesc.txt');
  const copies = new Set(hireling.rows.flatMap(r => slotsOf(hireling, r)).filter(s => s.startsWith('Mercenary ')));
  for (const copy of copies) {
    const orig = copy.slice('Mercenary '.length), v = vByName.get(orig), at = skills.rows.findIndex(r => r[0] === copy);
    assert.ok(v && substituted.has(orig), `${label}: ${copy} copies a skill that was not substituted`);
    assert.ok(at >= vSkills.rows.length, `${label}: ${copy} is not appended after every skill row (row ${at})`);
    const row = skills.rows[at];
    assert.equal(row[col(skills, 'charclass')], '', `${label}: ${copy} has a class`);
    for (const c of MECHANICS) if (col(vSkills, c) !== -1) assert.equal(row[col(skills, c)], v[col(vSkills, c)], `${label}: ${copy} ${c}`);
    const desc = skilldesc.rows.find(r => r[0] === row[col(skills, 'skilldesc')]);
    const vDesc = vSkilldesc.rows.find(r => r[0] === v[col(vSkills, 'skilldesc')]);
    assert.ok(desc, `${label}: ${copy} has no skilldesc row`);
    assert.equal(desc[col(skilldesc, 'str name')], vDesc[col(vSkilldesc, 'str name')], `${label}: ${copy} name`);
    const cel = desc[col(skilldesc, 'HireableIconCel')];
    if (raw('hireling.txt') && opts.hirelingAura) assert.match(cel, /^\d*[02468]$/, `${label}: ${copy} icon cel`);
    else assert.equal(cel, vDesc[col(vSkilldesc, 'HireableIconCel')], `${label}: ${copy} icon cel`);
    // Formulas read the mercenary's level in a named skill: one it holds as a copy is
    // named as the copy; everything else is vanilla.
    for (const [i, h] of skills.headers.entries()) {
      if (['skill', '*Id', 'charclass', 'skilldesc', 'reqskill1', 'reqskill2', 'reqskill3'].includes(h)) continue;
      const want = (v[col(vSkills, h)] ?? '').replace(/skill\('([^']+)'\./g, (m, n) => copies.has(`Mercenary ${n}`) ? `skill('Mercenary ${n}'.` : m);
      assert.equal(row[i] ?? '', want, `${label}: ${copy} ${h}`);
    }
  }
  if (copies.size) console.log(`${label}: mercenary copies ${[...copies].join(', ')}`);

  // A missile takes its damage from the skill its Skill column names, at the owner's
  // level in it: a copied skill's missiles name the copy, and missiles.txt is otherwise
  // vanilla (plus monster shuffle's d2rr_ projectiles). Generate seeds also rename the
  // synergies in its formulas (missile-synergies.ts, checked by verify-engine-refs.mjs), so
  // there only the names may differ: each ref, or a max() of refs, compares as SYN.
  const vMissiles = vanilla('missiles.txt');
  const missiles = raw('missiles.txt') ? readTable(raw('missiles.txt')) : vMissiles;
  const mSkill = col(missiles, 'Skill');
  const withoutSynergyNames = (cell) => {
    if (opts.weekNumber > 0) return cell;
    let now = cell.replace(/skill\('[^']+'\.(blvl|lvl|len|rng)\)/g, 'SYN.$1');
    for (let was; was !== now;) { was = now; now = now.replace(/max\((SYN\.\w+),\1\)/g, '$1'); }
    return now;
  };
  for (const [i, vr] of vMissiles.rows.entries()) {
    const r = missiles.rows[i];
    assert.equal(r[0], vr[0], `${label}: missiles.txt row ${i}`);
    for (const [j] of missiles.headers.entries()) {
      const want = j === mSkill && copies.has(`Mercenary ${vr[j]}`) ? `Mercenary ${vr[j]}` : vr[j] ?? '';
      assert.equal(withoutSynergyNames(r[j] ?? ''), withoutSynergyNames(want), `${label}: missiles.txt ${vr[0]} ${missiles.headers[j]}`);
    }
  }
  for (const r of missiles.rows.slice(vMissiles.rows.length)) assert.ok(r[0].startsWith('d2rr_'), `${label}: missiles.txt row ${r[0]} added`);
  if (!raw('missiles.txt')) assert.ok(![...copies].some(c => vMissiles.rows.some(r => r[mSkill] === c.slice('Mercenary '.length))),
    `${label}: a copy fires missiles but missiles.txt was not shipped`);

  // Every Act II mercenary keeps an aura (Mode 1), whatever happens to Jab.
  const auraless = hireling.rows.filter(r => r[col(hireling, 'Act')] === '2' && r[0] === 'Desert Mercenary' &&
    ![1, 2, 3, 4, 5, 6].some(i => r[col(hireling, `Skill${i}`)]?.trim() && r[col(hireling, `Mode${i}`)] === '1'))
    .map(r => `${r[1]} L${r[col(hireling, 'Level')]}`);
  assert.deepEqual(auraless, [], `${label}: Act II mercenaries without an aura`);

  // Monster slots: each holds its vanilla skill (by name; ids remapped) or is blank.
  const vMonById = new Map(vMon.rows.map(r => [r[0], r]));
  const name = (t, v) => /^\d+$/.test(v) ? t.rows[Number(v)]?.[0] : v;
  // A mercenary's own row (hireling.txt Class is its index) names the copy its hireling
  // slots use instead, keeping the slot's sequence and level: the game takes a
  // sequence-mode skill's animation from there (act2hire Jab: seq_act2guardjab).
  const mercRows = new Set(hireling.rows.map(r => Number(r[col(hireling, 'Class')])));
  const mercSkills = new Set(hireling.rows.flatMap(r => [1, 2, 3, 4, 5, 6].map(i => r[col(hireling, `Skill${i}`)])));
  // Jab off the Amazon is three swings (SWING_JAB, skills-writer.ts): every monster that
  // jabs then names the vanilla copy too, or its sequence would run the changed row.
  const jabRow = skills.rows.find(r => r[0] === 'Jab');
  const threeSwingJab = jabRow[col(skills, 'srvdofunc')] === '13' && jabRow[col(skills, 'Param3')] === '-15';
  if (threeSwingJab) console.log(`${label}: three-swing Jab, monsters on the copy`);
  const shifted = [];
  for (const [index, row] of monstats.rows.entries()) {
    const v = vMonById.get(row[0]);
    if (!v) continue;
    for (let i = 1; i <= 8; i++) {
      const now = row[col(monstats, `Skill${i}`)], was = v[col(vMon, `Skill${i}`)];
      const copy = `Mercenary ${name(vSkills, was)}`;
      if (was && (mercRows.has(index) || (threeSwingJab && was === 'Jab')) && mercSkills.has(copy)) {
        if (now !== copy) shifted.push(`${row[0]} Skill${i}: ${was} -> ${now || '(empty)'}, not ${copy}`);
        for (const c of [`Sk${i}mode`, `Sk${i}lvl`]) {
          if (row[col(monstats, c)] !== v[col(vMon, c)]) shifted.push(`${row[0]} ${c}: ${v[col(vMon, c)]} -> ${row[col(monstats, c)]}`);
        }
        continue;
      }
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
  return { substituted, hireling, monstats, missiles };
}

test('challenge 18: mercenaries keep Jab and Inferno through copies; Duriel, Krampus and the superuniques keep their auras', async () => {
  const { substituted, hireling, monstats, missiles } = await check(24066, CHALLENGE_18, 'challenge 18');
  assert.ok(substituted.has('Jab') && substituted.has('Inferno'), 'seed 24066 still substitutes Jab and Inferno');
  const act2 = hireling.rows.filter(r => r[0] === 'Desert Mercenary');
  const s1 = hireling.headers.indexOf('Skill1');
  assert.ok(act2.length && act2.every(r => r[s1] === 'Mercenary Jab'), 'every Act II mercenary jabs with the copy');
  assert.ok(act2.every(r => r[hireling.headers.indexOf('Mode1')] === '14'), 'the Act II mercenary jabs in sequence mode');
  assert.equal(monstats.rows.find(r => r[0] === 'act2hire')[monstats.headers.indexOf('Skill1')], 'Mercenary Jab',
    'act2hire names the copy, so the jab has its sequence (seq_act2guardjab)');
  assert.ok(hireling.rows.some(r => r[0] === 'Eastern Sorceror' && r[s1] === 'Mercenary Inferno'), 'the Act III fire mercenary casts the Inferno copy');
  assert.deepEqual(missiles.rows.filter(r => /^infernoflame\d$/.test(r[0])).map(r => r[missiles.headers.indexOf('Skill')]),
    ['Mercenary Inferno', 'Mercenary Inferno', 'Mercenary Inferno'], 'Inferno\'s flames take their damage from the copy');
});

test('Generate seeds, with and without mercenary auras', async () => {
  let jab = 0;
  for (const seed of [1, 7, 42, 1337, 9001, 31337, 555, 2024]) {
    for (const hirelingAura of [true, false]) {
      const { substituted: s } = await check(seed, { ...OPTS, hirelingAura }, `seed ${seed} aura ${hirelingAura}`);
      if (s.has('Jab')) jab++;
    }
  }
  console.log(`Jab substituted in ${jab / 2} of 8 seeds`);
});
