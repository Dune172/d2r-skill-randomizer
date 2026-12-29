// References the game resolves outside skills.txt still point at the right skill after the
// shuffle: cube recipes, missile synergies, HD animation states keyed by row, animation rules
// on substituted rows, and HD models for the private quill projectiles. Also that the class
// skills those animation files unlock really spread over the classes, and that challenges and
// Archipelago rooms from before these fixes (engineRefFixes) stay as they were.
// Run: node --test scripts/verify-engine-refs.mjs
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

// Compressing takes most of a generation and nothing here reads the compressed file, so
// this keeps the entries in memory instead. Many more seeds fit in the same time.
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

const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { engineRefFixes, lockedClassSkills, HARDCODED_CLASS_SKILLS, UNLOCKED_CLASS_SKILLS } = load('src/lib/randomizer/skill-placer.ts');
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');
const { getMutationIds } = load('src/lib/mutations/registry.ts');
const rules = load('src/lib/challenge/rules.ts');

const OPTS = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true,
  playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: false,
  teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false,
  hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1,
  xpActs: [], xpDifficulties: [], raceMode: false, enemyShuffle: false,
  openActs: DEFAULT_OPEN_ACTS, mutationIds: [], customMutations: [],
  extras: { seasonal: false, anyClassItems: false },
};
const challenge = n => ({
  ...OPTS, weeklyEnabled: true, weekNumber: n, mutationIds: getMutationIds(n), itemRando: rules.challengeItemRando(n),
  enemyShuffle: rules.challengeRandomizesMonsters(n), openActs: rules.challengeOpenActs(n),
});
const AP = { ...OPTS, enemyShuffle: true, ap: { characterClass: 'sor', savepath: 'aptest', keyItems: true, pooledStats: true, openActs: false } };

const readTable = (text) => {
  const lines = text.replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
  const col = name => lines[0].findIndex(h => h.toLowerCase() === name.toLowerCase());
  return { headers: lines[0], rows: lines.slice(1), col, get: (row, name) => row?.[col(name)]?.trim() ?? '' };
};
const vanilla = name => readTable(fs.readFileSync(path.join(root, 'data', 'txt', name), 'utf8'));
const vSkills = vanilla('skills.txt');
const vRow = new Map(vSkills.rows.map((r, i) => [r[0], i]));

async function generate(seed, opts) {
  const { modName } = await generateMod(seed, opts);
  const data = [...lastZip.keys()].find(n => n.includes('.mpq/data/')).split('.mpq/data/')[0] + '.mpq/data/';
  const text = name => lastZip.get(data + name)?.toString('utf8');
  const excel = opts.baseGame ? 'global/excel/base/' : 'global/excel/';
  return { modName, names: [...lastZip.keys()], text, table: name => { const t = text(excel + name); return t && readTable(t); } };
}

const HD = path.join(root, 'data', 'hd', 'character');
const MODELS = { ama: 'amazon', sor: 'sorceress', nec: 'necromancer', pal: 'paladin', bar: 'barbarian', dru: 'druid', ass: 'assassin', war: 'warlock' };
const machinePath = (kind, model) => `hd/character/${kind}/${model}/${model}_state_machine.json`;
const vMachines = new Map([...Object.values(MODELS).map(m => ['player', m]), ...fs.readdirSync(path.join(HD, 'enemy')).map(m => ['enemy', m])]
  .map(([kind, m]) => [machinePath(kind, m), JSON.parse(fs.readFileSync(path.join(root, 'data', machinePath(kind, m)), 'utf8'))]));
const LEVEL_REF = /skill\('([^']+)'\.b?lvl\)/g;
const levelRefs = cell => [...cell.matchAll(LEVEL_REF)].map(m => m[1]);

/** Missile name → class codes of the player skills that can fire it, from the shipped tables. */
function firingClasses(skills, missiles) {
  const links = missiles.headers.flatMap((h, i) => i && /missile\d?$/i.test(h) ? [i] : []);
  const fired = skills.headers.flatMap((h, i) => /^(srv|clt)missile[a-d]?$/i.test(h) ? [i] : []);
  const pets = skills.headers.flatMap((h, i) => /^sumskill\d$/i.test(h) ? [i] : []);
  const byName = new Map(missiles.rows.map(r => [r[0].toLowerCase(), r]));
  const bySkill = new Map(skills.rows.map(r => [r[0], r]));
  const out = new Map();
  for (const row of skills.rows) {
    const cls = skills.get(row, 'charclass');
    if (!cls) continue;
    const queue = [row, ...pets.map(i => bySkill.get(row[i])).filter(Boolean)].flatMap(r => fired.map(i => r[i]));
    const seen = new Set();
    while (queue.length) {
      const name = queue.pop()?.toLowerCase();
      if (!name || seen.has(name) || !byName.has(name)) continue;
      seen.add(name);
      queue.push(...links.map(i => byName.get(name)[i]));
    }
    for (const name of seen) out.set(name, (out.get(name) ?? new Map()).set(cls, row[0]));
  }
  return out;
}

function check(mod, label) {
  const skills = mod.table('skills.txt');
  const classOf = new Map(skills.rows.map(r => [r[0], skills.get(r, 'charclass')]));

  // Cube recipes: a proc names a skill that casts, and Frost Nova stays Frost Nova.
  const cube = mod.table('cubemain.txt');
  assert.ok(cube, `${label}: cubemain.txt not shipped`);
  const crafts = cube.rows.filter(r => cube.get(r, 'mod 1') === 'gethit-skill');
  assert.equal(crafts.length, 9, `${label}: Hit Power crafts`);
  for (const r of crafts) {
    const target = skills.rows[Number(cube.get(r, 'mod 1 param'))];
    assert.ok(target && !skills.get(target, 'passive') && !skills.get(target, 'aura'), `${label}: ${r[0]} casts ${target?.[0]}`);
    if (skills.get(target, 'srvmissile') === vSkills.get(vSkills.rows[44], 'srvmissile')) continue;
    assert.notEqual(classOf.get('Frost Nova') && target[0], 'Frost Nova', `${label}: Frost Nova without its mechanics`);
  }

  // Missile synergies: every class that can fire the missile finds one of its own skills.
  const missiles = mod.table('missiles.txt');
  // Race Mode has one real tree, which may hold no skill whose missiles have synergies.
  assert.ok(missiles || label.startsWith('race'), `${label}: missiles.txt not shipped`);
  const firing = missiles ? firingClasses(skills, missiles) : new Map();
  for (const row of missiles?.rows ?? []) for (const [i, cell] of row.entries()) {
    const refs = i ? levelRefs(cell) : [];
    if (refs.length === 0) continue;
    assert.ok(cell.length <= 255, `${label}: ${row[0]} ${missiles.headers[i]} is ${cell.length} characters`);
    const classes = new Set(refs.map(r => classOf.get(r)));
    for (const [cls, skill] of firing.get(row[0].toLowerCase()) ?? []) {
      // Flame Wave's chain also reaches Meteor's fire, whose synergy (Inferno) it never names.
      if (row[0] === 'meteorfire' && skills.rows.find(r => r[0] === skill)?.some(c => /^flamewave/i.test(c))) continue;
      assert.ok(classes.has(cls), `${label}: ${row[0]} ${missiles.headers[i]} gives ${skill} (${cls}) no synergy: ${cell}`);
    }
  }
  for (const r of skills.rows) for (const c of r) assert.ok(c.length <= 255, `${label}: ${r[0]} formula too long`);

  checkAnimations(mod, skills, classOf, label);
  checkGrunts(skills, label);
  checkJabUsers(mod, skills, label);
  // Class blocks stay contiguous (staff mods read 30 rows from the first).
  for (const cls of new Set(classOf.values())) {
    if (!cls) continue;
    const at = skills.rows.flatMap((r, i) => skills.get(r, 'charclass') === cls ? [i] : []);
    assert.equal(at.at(-1) - at[0], at.length - 1, `${label}: ${cls} rows are not one block`);
  }

  // Animation rules, by what a row does rather than its name (a substitute keeps the old name).
  skills.rows.forEach((r, i) => {
    const cls = skills.get(r, 'charclass');
    if (!cls) return;
    const is = (name, ...cols) => cols.every(c => skills.get(r, c) && skills.get(r, c) === vSkills.get(vSkills.rows[vRow.get(name)], c));
    const anim = skills.get(r, 'anim');
    if (skills.get(r, 'seqnum') === '12' && anim === 'SQ') assert.equal(cls, 'sor', `${label}: ${r[0]} (${cls}) plays the Sorceress lightning sequence`);
    // The sprays keep spraying only as their sequences, on any class; Jab does so on the Amazon.
    for (const [name, cols] of [['Jab', ['seqtrans', 'seqnum']], ['Inferno', ['seqtrans', 'seqnum', 'seqinput']], ['Arctic Blast', ['seqtrans', 'seqnum', 'seqinput']]]) {
      if (!runs(skills, r, name)) continue;
      assert.equal(anim, 'SQ', `${label}: ${r[0]} (${cls}) runs ${name} without its sequence`);
      assert.ok(is(name, ...cols), `${label}: ${r[0]} (${cls}) changed ${name}'s sequence`);
    }
    // Anyone else swings Jab three times, with the damage, attack rating and mana it always had.
    if (runs(skills, r, 'Jab')) assert.equal(cls, 'ama', `${label}: ${r[0]} (${cls}) runs Jab as one swing`);
    if (swingJab(skills, r)) {
      assert.notEqual(cls, 'ama', `${label}: ${r[0]} lost the Amazon's own Jab`);
      const jab = vSkills.rows[vRow.get('Jab')], zeal = vSkills.rows[vRow.get('Zeal')];
      for (const c of ['cltstfunc', 'cltdofunc', 'srvstfunc', 'srvdofunc', 'anim', 'seqtrans', 'seqnum']) assert.equal(skills.get(r, c), vSkills.get(zeal, c), `${label}: ${r[0]} (${cls}) ${c}`);
      for (const c of ['ToHit', 'LevToHit', 'SrcDam', 'HitShift', 'mana', 'lvlmana', 'manashift', 'itypea1', 'Param3', 'Param4']) assert.equal(skills.get(r, c), vSkills.get(jab, c), `${label}: ${r[0]} (${cls}) ${c}`);
      assert.deepEqual([skills.get(r, 'calc1'), skills.get(r, 'calc2')], ['3', vSkills.get(jab, 'calc1')], `${label}: ${r[0]} (${cls}) hits and damage`);
    }
    if (is('Smite', 'srvdofunc') && cls !== 'pal') assert.equal(skills.get(r, 'srvstfunc'), '32', `${label}: ${r[0]} runs Smite with no swing`);
    if (is('Charge', 'srvdofunc', 'cltdofunc') && cls !== 'nec') {
      assert.equal(anim, 'SQ', `${label}: ${r[0]} runs Charge without its sequence`);
      assert.ok(skills.get(r, 'seqinput'), `${label}: ${r[0]} runs Charge without seqinput`);
    }
    if (is('Leap', 'srvdofunc', 'cltdofunc') && cls !== 'bar') assert.equal(skills.get(r, 'seqnum'), '', `${label}: ${r[0]} keeps Leap's Barbarian sequence`);
  });
  hdChecks(mod, label);
}

/** Whether a shipped row runs this vanilla skill, judged by the row itself, not its name. */
const MECHANICS = ['srvstfunc', 'srvdofunc', 'cltstfunc', 'cltdofunc', 'srvmissile', 'srvmissilea', 'cltmissile', 'cltmissilea', 'etype', 'passivestate', 'aurastate', 'auratargetstate', 'summon', 'castoverlay', 'stsound', 'dosound'];
const LOOSE = new Set(['srvstfunc', 'aurastate', 'stsound']); // writeSkillsRows changes these off-class (Smite, Holy Shield, voices)
function runs(skills, row, name) {
  if (name === 'Zeal' && swingJab(skills, row)) return false; // Zeal's functions, Jab's numbers
  const vanillaRow = vSkills.rows[vRow.get(name)];
  return MECHANICS.every(c => LOOSE.has(c) || vSkills.col(c) === -1 || skills.get(row, c) === vSkills.get(vanillaRow, c));
}

/** Jab as every class but the Amazon has it: three swings with Zeal's functions. */
function swingJab(skills, row) {
  return skills.get(row, 'srvdofunc') === '13' && skills.get(row, 'Param3') === '-15' && skills.get(row, 'itypea1') === 'spea';
}

/** Monsters and mercenaries jab with the vanilla row: the game's own when the Amazon has Jab, else a copy. */
function checkJabUsers(mod, skills, label) {
  const at = skills.rows.findIndex(r => r[0] === 'Jab');
  const intact = runs(skills, skills.rows[at], 'Jab') && !swingJab(skills, skills.rows[at]);
  const want = intact ? ['Jab', String(at)] : ['Mercenary Jab'];
  if (!intact) assert.ok(runs(skills, skills.rows.find(r => r[0] === 'Mercenary Jab') ?? [], 'Jab'), `${label}: no vanilla copy of Jab`);
  for (const [file, slots] of [['monstats.txt', 8], ['hireling.txt', 6]]) {
    const now = mod.table(file) ?? vanilla(file), was = vanilla(file);
    const key = file === 'monstats.txt' ? r => r[0] : r => `${r[0]}/${r[1]}/${was.get(r, 'Id')}/${was.get(r, 'Level')}`;
    const rows = new Map(now.rows.map(r => [key(r), r]));
    for (const v of was.rows) for (let i = 1; i <= slots; i++) {
      if (was.get(v, `Skill${i}`) !== 'Jab') continue;
      const value = now.get(rows.get(key(v)), `Skill${i}`);
      // Monsters go without a substituted Jab, as before (stripSubstitutedMonsterSkills).
      if (value === '' && file === 'monstats.txt' && !swingJab(skills, skills.rows[at])) continue;
      assert.ok(want.includes(value), `${label}: ${file} ${key(v)} Skill${i} is ${value || 'empty'}, not ${want[0]}`);
    }
  }
}

/** Every row reference in the shipped state machines, against what the shipped row does. */
function checkAnimations(mod, skills, classOf, label) {
  for (const [file, vanillaMachine] of vMachines) {
    // A base-game mod leaves the Warlock out, and its table has other Warlock rows.
    if (label.startsWith('base') && file.includes('warlock')) continue;
    const text = mod.text(file);
    assert.ok(text, `${label}: ${file} not shipped`);
    const machine = JSON.parse(text);
    const where = `${label}: ${path.basename(file)}`;
    const { states, transitions } = machine;

    // The graph stays whole: unique ids and names, and every state leads to every other
    // wherever that is so in the game's file (two monster models leave some out).
    const complete = vanillaMachine.transitions.every(g => g.settings.length === vanillaMachine.states.length);
    const ids = new Set(states.map(s => s.stateId));
    assert.equal(ids.size, states.length, `${where}: state ids repeat`);
    assert.equal(new Set(states.map(s => s.name)).size, states.length, `${where}: state names repeat`);
    assert.deepEqual(new Set(transitions.map(g => g.from)), ids, `${where}: transition groups`);
    assert.equal(transitions.length, ids.size, `${where}: transition groups repeat`);
    for (const g of transitions) {
      const to = g.settings.map(t => t.to);
      assert.equal(new Set(to).size, to.length, `${where}: ${g.name} lists a state twice`);
      assert.ok(to.every(t => ids.has(t)), `${where}: ${g.name} leads to a state that is gone`);
      if (complete) assert.equal(to.length, ids.size, `${where}: ${g.name} misses a state`);
    }
    const clips = new Set(machine.animations.map(a => a.name));
    const keys = new Set();
    for (const s of states) {
      for (const c of Object.values(s.animationBindings).flat()) assert.ok(clips.has(c), `${where}: ${s.name} plays ${c}, which the model does not have`);
      if (s.skillIndex < 0) continue;
      const key = `${s.modeId}/${s.skillIndex}/${s.stepIndex}`;
      assert.ok(!keys.has(key), `${where}: two states for ${key} (${skills.rows[s.skillIndex]?.[0]})`);
      keys.add(key);
      assert.ok(skills.rows[s.skillIndex], `${where}: ${s.name} names row ${s.skillIndex}, past the table`);
    }
    // The ordinary states are untouched.
    const plain = m => m.states.filter(s => s.skillIndex < 0);
    assert.deepEqual(plain(machine), plain(vanillaMachine), `${where}: an ordinary state changed`);

    // A vanilla state is on every row that runs its skill, and on no other.
    for (const v of vanillaMachine.states.filter(s => s.skillIndex >= 0)) {
      const name = vSkills.rows[v.skillIndex][0];
      const at = states.filter(s => s.name === v.name || s.name.startsWith(`${v.name}_row`)).map(s => s.skillIndex);
      for (const row of at) assert.ok(runs(skills, skills.rows[row], name), `${where}: ${name}'s clip on ${skills.rows[row][0]} (row ${row})`);
      skills.rows.forEach((r, row) => {
        if ((r[0] === name || r[0] === `Mercenary ${name}`) && runs(skills, r, name)) assert.ok(at.includes(row), `${where}: ${r[0]} (row ${row}) lost its ${name} clip`);
      });
    }
  }

  // Every skill that plays a sequence finds its states on its class's model, for every
  // weapon type that model can hold where the game's own files only cover a few.
  skills.rows.forEach((r, row) => {
    const cls = classOf.get(r[0]);
    if (!cls) return;
    const repeated = swingJab(skills, r) ? 'Jab' : ['Zeal', 'Fend', 'Strafe'].find(n => runs(skills, r, n) && skills.get(r, 'restrict') !== '2');
    if (skills.get(r, 'anim') !== 'SQ' && !repeated) return;
    const machine = JSON.parse(mod.text(machinePath('player', MODELS[cls])));
    const states = machine.states.filter(s => s.modeId === 18 && s.skillIndex === row);
    const steps = repeated || ['Inferno', 'Arctic Blast', 'Bind Demon', 'Blade Fury', 'Charge'].some(n => runs(skills, r, n)) ? 2 : 1;
    assert.ok(states.length >= steps, `${label}: ${r[0]} (${cls}, row ${row}) has ${states.length} animation states, needs ${steps}`);
    const unlocked = repeated ?? [...UNLOCKED_CLASS_SKILLS].find(n => runs(skills, r, n));
    if (unlocked && vSkills.get(vSkills.rows[vRow.get(unlocked)], 'charclass') !== cls) {
      const holds = [...new Set(machine.animations.map(a => a.name.split('_')))].filter(p => p[1] === 'attack2' || p[1] === 'cast').map(p => p[0]);
      const needed = runs(skills, r, 'Strafe') ? ['bow', 'xbw'] : repeated === 'Jab' || runs(skills, r, 'Fend') ? ['1ht', '2ht'] : ['1hs', '1ht', 'stf', '2hs', '2ht'];
      for (const s of states) for (const w of needed) if (holds.includes(w)) assert.ok(s.animationBindings[w]?.length, `${label}: ${r[0]} (${cls}) step ${s.stepIndex} stands still with ${w}`);
    }
    // Borrowed fast swings: a follow-up blends in at once, or
    // the character holds its running pose through the whole shot (Strafe, seen in game).
    const swing = repeated === 'Zeal' ? undefined : repeated;
    if (swing && vSkills.get(vSkills.rows[vRow.get(swing)], 'charclass') !== cls) {
      const ids = new Set(states.map(s => s.stateId));
      const later = new Set(states.filter(s => s.stepIndex > 0).map(s => s.stateId));
      const ordinary = new Set(machine.states.filter(s => s.skillIndex === -1 && [1, 2, 3, 7, 8].includes(s.modeId)).map(s => s.stateId));
      for (const g of machine.transitions) for (const t of g.settings) {
        if (later.has(t.to) && (ids.has(g.from) || ordinary.has(g.from))) assert.ok(t.crossfadeSeconds <= 0.05, `${label}: ${r[0]} (${cls}) blends in over ${t.crossfadeSeconds} s`);
      }
    }
    if (repeated && repeated !== 'Strafe') for (const form of ['wolf', 'bear']) {
      assert.ok(JSON.parse(mod.text(machinePath('enemy', form))).states.some(s => s.modeId === 14 && s.skillIndex === row), `${label}: ${r[0]} has no ${form} form swing`);
    }
  });
}

/** Skills whose start sound is their class's voice: quiet on any other class, as in the game. */
const GRUNTS = ['Jab', 'Fend', 'Strafe', 'Impale', 'Bash', 'Stun', 'Concentrate', 'Berserk'];
function checkGrunts(skills, label) {
  for (const r of skills.rows) {
    const names = GRUNTS.filter(n => runs(skills, r, n) || (n === 'Jab' && swingJab(skills, r))); // Bash and Berserk share every function
    const cls = skills.get(r, 'charclass');
    if (!names.length || !cls) continue;
    const originals = names.map(n => vSkills.rows[vRow.get(n)]);
    const native = vSkills.get(originals[0], 'charclass') === cls;
    for (const c of ['stsound', 'stsoundclass']) {
      const allowed = native ? originals.map(v => vSkills.get(v, c)) : [''];
      assert.ok(allowed.includes(skills.get(r, c)), `${label}: ${r[0]} (${cls}) ${c} is ${skills.get(r, c) || 'silent'}`);
    }
  }
}

/** Checks for every mod, old challenges and Archipelago included. */
function hdChecks(mod, label) {
  assert.deepEqual(mod.names.filter(n => /\/data\/global\/ui\/spells\/.*\.sprite$/.test(n)), [], `${label}: icons in a folder the game never reads`);
  assert.ok(mod.names.some(n => n.endsWith('/data/hd/global/ui/spells/sorceress/soskillicon.sprite')), `${label}: HD icons missing`);
  const privateMissiles = mod.table('missiles.txt')?.rows.filter(r => r[0].startsWith('d2rr_')) ?? [];
  const graphics = mod.text('hd/missiles/missiles.json');
  assert.equal(!!graphics, privateMissiles.length > 0, `${label}: missiles.json shipped`);
  for (const r of privateMissiles) {
    assert.equal(JSON.parse(graphics)[r[0].replace(/([a-z])(\d+)$/, '$1_$2')], 'spike_fiend_missle', `${label}: ${r[0]} has no HD model`);
  }
}

test('the gate: Generate seeds and challenges from 19 on, never Archipelago', () => {
  assert.deepEqual([0, 1, 17, 18, 19, 20].map(w => engineRefFixes(w)), [true, false, false, false, true, true]);
  assert.equal(engineRefFixes(0, true), false);
});

test('Generate seeds: every reference lands on the right skill', async () => {
  const homes = new Map([...UNLOCKED_CLASS_SKILLS].map(s => [s, new Set()]));
  for (let seed = 1; seed <= 40; seed++) {
    const mod = await generate(seed, OPTS);
    check(mod, `seed ${seed}`);
    const skills = mod.table('skills.txt');
    for (const [name, classes] of homes) {
      const row = skills.rows.find(r => r[0] === name);
      assert.ok(runs(skills, row, name) || (name === 'Jab' && swingJab(skills, row)), `seed ${seed}: ${name} was left out, though it is no longer locked`);
      classes.add(skills.get(row, 'charclass'));
    }
  }
  for (const [name, classes] of homes) assert.ok(classes.size >= 6, `${name} only reached ${[...classes]}`);
});

test('the unlock: six skills shuffle, the other seventeen stay locked', () => {
  assert.equal(Object.keys(HARDCODED_CLASS_SKILLS).length, 23);
  assert.deepEqual([...UNLOCKED_CLASS_SKILLS].sort(), ['Arctic Blast', 'Fend', 'Inferno', 'Jab', 'Strafe', 'Zeal']);
  assert.deepEqual(lockedClassSkills(false), HARDCODED_CLASS_SKILLS);
  assert.equal(Object.keys(lockedClassSkills(true)).length, 17);
});

test('Generate options that change the same tables', async () => {
  for (const [name, extra] of Object.entries({
    race: { raceMode: true }, monsters: { enemyShuffle: true }, monsters2: { enemyShuffle: true, hirelingAura: false },
    half: { shuffleAmount: 50 }, own: { ownClassCount: 10 }, base: { baseGame: true },
    items: { itemRando: 2 }, krampus: { mutationIds: [13, 20, 21], customMutations: [13, 20, 21] },
  })) for (const seed of [808, 809]) check(await generate(seed, { ...OPTS, ...extra }), `${name} ${seed}`);
});

test('challenges from 19 on', async () => {
  for (const n of [19, 20, 21]) check(await generate(4321, challenge(n)), `challenge ${n}`);
});

test('challenge 18 and Archipelago rooms keep their locks and tables', async () => {
  for (const [label, opts] of [['challenge 18', challenge(18)], ['challenge 17', challenge(17)], ['archipelago', AP]]) {
    for (const seed of [4321, 4322, 4323]) {
      const mod = await generate(seed, opts);
      hdChecks(mod, label);
      const skills = mod.table('skills.txt');
      for (const [skill, cls] of Object.entries(HARDCODED_CLASS_SKILLS)) {
        assert.equal(skills.get(skills.rows.find(r => r[0] === skill), 'charclass'), cls, `${label}: ${skill} left its class`);
      }
      assert.deepEqual(mod.names.filter(n => n.endsWith('_state_machine.json')), [], `${label}: animation files shipped`);
      const cube = mod.table('cubemain.txt');
      if (cube) assert.ok(cube.rows.filter(r => cube.get(r, 'mod 1') === 'gethit-skill').every(r => cube.get(r, 'mod 1 param') === '44'), `${label}: crafts changed`);
      const v = new Map(vanilla('missiles.txt').rows.map(r => [r[0], r]));
      for (const r of mod.table('missiles.txt')?.rows ?? []) {
        if (v.has(r[0])) assert.deepEqual(r.flatMap(levelRefs), v.get(r[0]).flatMap(levelRefs), `${label}: ${r[0]} synergies changed`);
      }
    }
  }
});
