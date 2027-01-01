// Item randomization: unique, set item, set bonus and runeword lines are rerolled from
// pools of vanilla lines, and every skill line is remapped into the seed's skill rows.
// Run: node --test scripts/verify-item-randomizer.mjs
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
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');
const ir = load('src/lib/randomizer/item-randomizer.ts');
const opt = load('src/lib/item-rando.ts');

const OPTS = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true,
  playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: false,
  teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false,
  hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1,
  xpActs: [], xpDifficulties: [], raceMode: false, enemyShuffle: false,
  openActs: DEFAULT_OPEN_ACTS, mutationIds: [], customMutations: [],
  extras: { seasonal: false, anyClassItems: false },
};

const readTable = (text) => {
  const lines = text.replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
  return { headers: lines[0], rows: lines.slice(1) };
};
const source = (name, base = false) =>
  readTable(fs.readFileSync(path.join(root, 'data', 'txt', ...(base ? ['base'] : []), name), 'utf8'));

async function build(seed, extra = {}) {
  const result = await generateMod(seed, { ...OPTS, ...extra });
  const files = new Map(new AdmZip(result.zip).getEntries().map(e => [e.entryName, e]));
  const xl = extra.baseGame ? 'global/excel/base' : 'global/excel';
  const raw = (name) => files.get(`${result.modName}.mpq/data/${xl}/${name}`)?.getData().toString('utf8');
  const table = (name) => {
    const text = raw(name);
    assert.ok(text, `${result.modName}: missing ${xl}/${name}`);
    return readTable(text);
  };
  const contents = () => new Map([...files].map(([n, e]) => [n, e.getData()]));
  return { ...result, files, raw, table, contents, has: (name) => raw(name) !== undefined };
}

function assertSameZip(a, b, label) {
  assert.deepEqual([...a.keys()].sort(), [...b.keys()].sort(), `${label}: entry list`);
  for (const [n, buf] of a) assert.ok(buf.equals(b.get(n)), `${label}: ${n}`);
}

// Every [code, param, min, max] slot in each table, as the randomizer names them.
const SLOTS = {
  'uniqueitems.txt': ir.UNIQUE_PROP_NAMES,
  'setitems.txt': [...ir.SETITEM_PROP_NAMES, ...ir.SETITEM_APROP_NAMES],
  'sets.txt': [...ir.SET_PARTIAL_NAMES, ...ir.SET_FULL_NAMES],
  'runes.txt': ir.RUNEWORD_PROP_NAMES,
};
const lines = (t, names) => names.map(n => n.map(c => t.headers.indexOf(c))).filter(c => c.every(i => i !== -1));

const SKILL_CODES = new Set(['skill', 'oskill', 'charged', 'aura', 'hit-skill', 'gethit-skill', 'Gethit-skill',
  'att-skill', 'kill-skill', 'death-skill', 'levelup-skill']);
const PROC_CODES = new Set(['hit-skill', 'gethit-skill', 'att-skill', 'kill-skill', 'death-skill', 'levelup-skill', 'charged']);
const FIXED = new Set(['sock', 'ethereal', 'indestruct', 'dur', 'rep-dur', 'rep-quant', 'stack', 'randclassskill', 'state']);

test('off: set and runeword tables ship with only their skill references changed', async () => {
  for (const seed of [1, 42]) {
    const off = await build(seed);
    const zero = await build(seed, { itemRando: 0 });
    assertSameZip(zero.contents(), off.contents(), `seed ${seed}: itemRando 0 differs from no option`);
    assert.equal(off.itemRandoReport, undefined);
    for (const name of ['setitems.txt', 'sets.txt', 'runes.txt']) {
      const src = source(name);
      const out = off.table(name);
      assert.deepEqual(out.headers, src.headers, `${name}: headers`);
      assert.equal(out.rows.length, src.rows.length, `${name}: row count`);
      // Every column but the param of a skill line is vanilla.
      const skillParams = new Set();
      for (let i = 0; i < src.rows.length; i++) {
        for (const [c, p] of lines(src, SLOTS[name])) if (SKILL_CODES.has(src.rows[i][c])) skillParams.add(`${i}:${p}`);
      }
      for (let i = 0; i < src.rows.length; i++) {
        for (let j = 0; j < src.headers.length; j++) {
          if (skillParams.has(`${i}:${j}`)) continue;
          assert.equal(out.rows[i][j], src.rows[i][j], `${name} row ${i} (${src.rows[i][0]}) ${src.headers[j]}`);
        }
      }
    }
  }
});

test('off: Leaf and Black grant the skills they name in vanilla', async () => {
  const vanilla = source('skills.txt');
  let checked = 0;
  for (const seed of [1, 42, 777, 2026]) {
    const mod = await build(seed);
    const skills = mod.table('skills.txt');
    const runes = mod.table('runes.txt');
    const src = source('runes.txt');
    for (const rw of ['Leaf', 'Black']) {
      const i = src.rows.findIndex(r => r[1] === rw);
      assert.ok(i !== -1, rw);
      for (const [c, p] of lines(src, SLOTS['runes.txt'])) {
        if (!['skill', 'oskill', 'charged'].includes(src.rows[i][c]) || !/^\d+$/.test(src.rows[i][p])) continue;
        assert.equal(skills.rows[Number(runes.rows[i][p])][0], vanilla.rows[Number(src.rows[i][p])][0],
          `seed ${seed} ${rw}: ${src.rows[i][c]} ${src.rows[i][p]} -> ${runes.rows[i][p]}`);
        checked++;
      }
    }
  }
  // Leaf: +3 Fire Bolt, Warmth, Inferno; Black: Corpse Explosion charges. Four lines per seed.
  assert.equal(checked, 16);
});

/** Kept procs are for playtesters, for now (src/lib/playtest.ts). */
const PLAYTEST = { ...load('src/lib/exploration.ts').DEFAULT_EXPLORATION, playtest: true };

test('off: every proc and charge keeps its vanilla skill, buffs included', async () => {
  const was = source('skills.txt'), PROC = /^(charged|(hit|att|gethit|kill|death|levelup)-skill(-noc)?)$/;
  const MECHANICS = ['srvdofunc', 'srvmissile', 'summon', 'passivestate', 'aurastate'];
  const seen = new Set();
  for (const [seed, options] of [[5, {}], [6, {}], [7, { raceMode: true }]]) {
    const mod = await build(seed, { ...options, exploration: PLAYTEST }), skills = mod.table('skills.txt');
    const nameOf = (t, param) => (/^[0-9]+$/.test(param) ? t.rows[Number(param)]?.[0] : param);
    for (const name of ['uniqueitems.txt', 'setitems.txt', 'sets.txt', 'runes.txt']) {
      const src = source(name), out = mod.table(name);
      for (let i = 0; i < src.rows.length; i++) for (const [c, p] of lines(src, SLOTS[name])) {
        if (!PROC.test(src.rows[i][c] ?? '')) continue;
        const before = nameOf(was, src.rows[i][p]), after = nameOf(skills, out.rows[i][p]);
        if (after === before) { seen.add(`${before}`); continue; }
        // Only a skill whose row the seed replaced may make way for another.
        const own = was.rows.find(r => r[0] === before), now = skills.rows.find(r => r[0] === before);
        assert.ok(MECHANICS.some(m => own[was.headers.indexOf(m)] !== now[skills.headers.indexOf(m)]),
          `seed ${seed} ${name} ${src.rows[i][0]}: ${before} became ${after}`);
      }
    }
  }
  for (const buff of ['Fade', 'Venom', 'Enchant', 'Chilling Armor', 'Cyclone Armor', 'Blaze']) assert.ok(seen.has(buff), `${buff} was never kept`);
});

test('fully random: lines change, skills.txt and trees do not, output is deterministic', async () => {
  for (const seed of [1, 42, 777, 2026]) {
    const off = await build(seed);
    const on = await build(seed, { itemRando: 2 });
    const again = await build(seed, { itemRando: 2 });
    assertSameZip(on.contents(), again.contents(), `seed ${seed}: not deterministic`);
    assert.equal(on.raw('skills.txt'), off.raw('skills.txt'), `seed ${seed}: skills.txt changed`);
    assert.equal(on.raw('charstats.txt'), off.raw('charstats.txt'), `seed ${seed}: charstats.txt changed`);
    assert.equal(on.raw('magicprefix.txt'), off.raw('magicprefix.txt'), `seed ${seed}: magic affixes changed`);
    const r = on.itemRandoReport;
    assert.ok(r && r.items > 500, `seed ${seed}: only ${r?.items} items`);
    assert.ok(r.rerolled > r.kept * 4, `seed ${seed}: rerolled ${r.rerolled}, kept ${r.kept}`);

    // Fixed lines stay exactly where they were.
    for (const [name, names] of Object.entries(SLOTS)) {
      const src = source(name);
      const out = on.table(name);
      assert.equal(out.rows.length, src.rows.length, `${name}: row count`);
      const cols = lines(src, names);
      let changed = 0, total = 0;
      for (let i = 0; i < src.rows.length; i++) {
        const seen = new Set();
        for (const [c, p] of cols) {
          const code = src.rows[i][c];
          if (FIXED.has(code)) assert.equal(out.rows[i][c], code, `${name} row ${i}: fixed ${code} moved`);
          if (code) { total++; if (out.rows[i][c] !== code || out.rows[i][p] !== src.rows[i][p]) changed++; }
          // A set item's own lines and its green set lines are separate groups.
          const key = `${src.headers[c].startsWith('aprop') ? 'green' : 'own'}|${out.rows[i][c]}|${out.rows[i][p]}`;
          if (out.rows[i][c] && !FIXED.has(out.rows[i][c]) && SKILL_CODES.has(out.rows[i][c]) === false) {
            assert.ok(!seen.has(key), `${name} row ${i} (${src.rows[i][0]}): duplicate line ${key}`);
          }
          seen.add(key);
        }
      }
      assert.ok(changed > total * 0.6, `${name}: only ${changed}/${total} lines changed`);
    }
  }
});

test('every skill line names a real skill, procs cast something', async () => {
  for (const seed of [3, 42, 99999]) {
    for (const level of [1, 2]) {
      const mod = await build(seed, { itemRando: level });
      const skills = mod.table('skills.txt');
      const names = new Set(skills.rows.map(r => r[0].toLowerCase()));
      const passive = skills.headers.indexOf('passive');
      const aurafilter = skills.headers.indexOf('aura');
      for (const [name, slotNames] of Object.entries(SLOTS)) {
        const t = mod.table(name);
        for (const row of t.rows) {
          for (const [c, p] of lines(t, slotNames)) {
            const code = row[c];
            if (!SKILL_CODES.has(code) || !row[p]) continue;
            const par = row[p];
            const id = Number(par);
            const skillRow = Number.isInteger(id) && /^\d+$/.test(par) ? skills.rows[id] : skills.rows.find(r => r[0].toLowerCase() === par.toLowerCase());
            assert.ok(skillRow || names.has(par.toLowerCase()), `seed ${seed} ${name} ${row[0]}: ${code} ${par} is not a skill`);
            if (PROC_CODES.has(code) && skillRow) {
              assert.ok(skillRow[passive] !== '1' && skillRow[aurafilter] !== '1',
                `seed ${seed} ${name} ${row[0]}: ${code} ${par} (${skillRow[0]}) is a passive or aura`);
            }
          }
        }
      }
    }
  }
});

test('kept charges and procs follow their skill through the shuffle', async () => {
  const vanillaSkills = source('skills.txt');
  // Vanilla lines as "code|skill|min|max": a swap can land on another one with the same numbers.
  const vanillaLines = new Set();
  for (const name of ['uniqueitems.txt', 'setitems.txt', 'sets.txt', 'runes.txt']) {
    const t = source(name);
    for (const row of t.rows) for (const [c, p, mi, ma] of lines(t, SLOTS[name])) {
      if (!row[c] || !row[p]) continue;
      const skill = /^[0-9]+$/.test(row[p]) ? vanillaSkills.rows[Number(row[p])]?.[0] : row[p];
      vanillaLines.add([row[c], skill, row[mi], row[ma]].join('|'));
    }
  }
  let checked = 0;
  for (const seed of [5, 6, 7, 8]) {
    const mod = await build(seed, { itemRando: 1, exploration: PLAYTEST });
    const skills = mod.table('skills.txt');
    const passive = skills.headers.indexOf('passive');
    for (const name of ['uniqueitems.txt', 'setitems.txt', 'sets.txt', 'runes.txt']) {
      const src = source(name);
      const out = mod.table(name);
      for (let i = 0; i < src.rows.length; i++) {
        for (const [c, p, mi, ma] of lines(src, SLOTS[name])) {
          const code = src.rows[i][c];
          if (!['charged', 'hit-skill', 'gethit-skill', 'att-skill'].includes(code) || !/^[0-9]+$/.test(src.rows[i][p])) continue;
          // Kept in place (same code and values): the remapped row names the same skill.
          if (out.rows[i][c] !== code || out.rows[i][mi] !== src.rows[i][mi] || out.rows[i][ma] !== src.rows[i][ma]) continue;
          const before = vanillaSkills.rows[Number(src.rows[i][p])];
          const after = skills.rows[Number(out.rows[i][p])];
          if (after[0] !== before[0]) {
            if (vanillaLines.has([code, after[0], src.rows[i][mi], src.rows[i][ma]].join('|'))) continue; // swapped
            // Re-rolled only when the skill's row was replaced by an aura, passive or buff.
            const now = skills.rows.find(r => r[0] === before[0]);
            const replaced = ['srvdofunc', 'srvmissile', 'summon', 'passivestate', 'aurastate']
              .some(c => now[skills.headers.indexOf(c)] !== before[vanillaSkills.headers.indexOf(c)]);
            assert.ok(replaced && (now[passive] === '1' || now[skills.headers.indexOf('aurastate')]),
              `seed ${seed} ${name} ${src.rows[i][0]}: ${code} ${before[0]} became ${after[0]}`);
          }
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 40, `only ${checked} kept lines checked`);
});

test('partly random keeps about half the lines', async () => {
  const r = (await build(11, { itemRando: 1 })).itemRandoReport;
  const share = r.kept / (r.kept + r.rerolled);
  assert.ok(share > 0.4 && share < 0.65, `kept share ${share.toFixed(2)}`);
});

test('bow-only lines land only on bows and crossbows', async () => {
  const types = new Map();
  for (const f of ['weapons.txt', 'armor.txt', 'misc.txt']) {
    const t = source(f);
    const code = t.headers.indexOf('code'), type = t.headers.indexOf('type');
    for (const r of t.rows) types.set(r[code], r[type]);
  }
  const BOWS = new Set(['bow', 'xbow', 'abow', 'miss']);
  for (const seed of [1, 2, 3, 4, 5]) {
    const t = (await build(seed, { itemRando: 2 })).table('uniqueitems.txt');
    const code = t.headers.indexOf('code');
    for (const row of t.rows) {
      for (const [c] of lines(t, SLOTS['uniqueitems.txt'])) {
        if (['explosivearrow', 'magicarrow'].includes(row[c])) {
          assert.ok(BOWS.has(types.get(row[code])), `seed ${seed}: ${row[0]} (${row[code]}) got ${row[c]}`);
        }
      }
    }
  }
});

test('base-game mods reroll the base tables', async () => {
  const mod = await build(9, { itemRando: 2, baseGame: true });
  for (const name of ['uniqueitems.txt', 'setitems.txt', 'sets.txt', 'runes.txt']) {
    assert.equal(mod.table(name).rows.length, source(name, true).rows.length, `base ${name}: row count`);
  }
  assert.ok(mod.itemRandoReport.rerolled > 1000);
});

test('class items keep their class, with skills of the class\'s shuffled trees', async () => {
  const TABS = ['ama', 'sor', 'nec', 'pal', 'bar', 'dru', 'ass', 'war'];
  const itemtypes = source('itemtypes.txt');
  const it = n => itemtypes.headers.indexOf(n);
  // Base type -> class, written out independently of the randomizer.
  const CLASS_TYPES = {
    orb: 'sor', staf: 'sor', wand: 'nec', head: 'nec', scep: 'pal', ashd: 'pal', phlm: 'bar', pelt: 'dru',
    abow: 'ama', aspe: 'ama', ajav: 'ama', h2h: 'ass', h2h2: 'ass', grim: 'war',
  };
  for (const ty of Object.keys(CLASS_TYPES)) assert.ok(itemtypes.rows.some(r => r[it('Code')] === ty), ty);
  const baseType = new Map();
  for (const f of ['weapons.txt', 'armor.txt', 'misc.txt']) {
    const t = source(f);
    for (const r of t.rows) baseType.set(r[t.headers.indexOf('code')], r[t.headers.indexOf('type')]);
  }
  const SETS = { "Tal Rasha's Wrappings": 'sor', 'Immortal King': 'bar', "Trang-Oul's Avatar": 'nec', "Natalya's Odium": 'ass',
    "M'avina's Battle Hymn": 'ama', "Griswold's Legacy": 'pal', "Aldur's Watchtower": 'dru' };
  const RUNEWORDS = { Leaf: 'sor', Memory: 'sor', White: 'nec', Enlightenment: 'sor', Peace: 'ama', Principle: 'pal', Rain: 'dru' };
  const counts = { class: 0, tab: 0, skill: 0, passive: 0 };
  for (const seed of [1, 42, 24066]) for (const level of [1, 2]) {
    const mod = await build(seed, { itemRando: level });
    const skills = mod.table('skills.txt');
    const sSkill = skills.headers.indexOf('skill'), sClass = skills.headers.indexOf('charclass'), sPassive = skills.headers.indexOf('passive');
    const check = (label, row, srcRow, cols, cls) => {
      const seenSkills = new Set();
      for (const [c, p, mi, ma] of cols) {
        const code = row[c], par = row[p];
        if (TABS.includes(code)) { assert.equal(code, cls, `${label}: ${code} skills`); counts.class++; }
        if (code === 'skilltab') { assert.equal(TABS[Math.floor(par / 3)], cls, `${label}: skilltab ${par}`); counts.tab++; }
        if (code === 'skill') {
          const s = skills.rows.find(r => r[sSkill] === par);
          assert.ok(s, `${label}: skill ${par}`);
          assert.equal(s[sClass], cls, `${label}: +${par} belongs to ${s[sClass]}`);
          assert.ok(!seenSkills.has(par), `${label}: +${par} twice`);
          seenSkills.add(par);
          counts.skill++;
          if (s[sPassive] === '1') counts.passive++;
        }
        // The vanilla class bonuses are all still class bonuses, at their vanilla values.
        const was = srcRow[c];
        if (TABS.includes(was) || was === 'skilltab' || was === 'skill') {
          assert.ok(TABS.includes(was) ? code === cls : code === was, `${label}: ${was} became ${code}`);
          assert.equal(row[mi], srcRow[mi], `${label}: ${was} min`);
          assert.equal(row[ma], srcRow[ma], `${label}: ${was} max`);
        }
      }
    };
    for (const [file, codeName, label] of [['uniqueitems.txt', 'code', 'index'], ['setitems.txt', 'item', 'index']]) {
      const src = source(file), out = mod.table(file);
      for (const [i, r] of src.rows.entries()) {
        if (r[src.headers.indexOf('disabled')] === '1') continue;
        const cls = CLASS_TYPES[baseType.get(r[src.headers.indexOf(codeName)])]
          ?? SETS[file === 'setitems.txt' ? r[src.headers.indexOf('set')] : ''];
        // A set item's own lines and its green lines are separate groups.
        const all = file === 'uniqueitems.txt' ? [SLOTS[file]] : [ir.SETITEM_PROP_NAMES, ir.SETITEM_APROP_NAMES];
        if (cls) for (const names of all) check(`seed ${seed} L${level} ${file} ${r[src.headers.indexOf(label)]}`, out.rows[i], r, lines(src, names), cls);
      }
    }
    for (const [file, named] of [['sets.txt', SETS], ['runes.txt', RUNEWORDS]]) {
      const src = source(file), out = mod.table(file);
      const name = file === 'sets.txt' ? 0 : 1;
      for (const [n, cls] of Object.entries(named)) {
        const i = src.rows.findIndex(r => r[name] === n);
        assert.ok(i !== -1, n);
        check(`seed ${seed} L${level} ${n}`, out.rows[i], src.rows[i], lines(src, SLOTS[file]), cls);
      }
    }
  }
  assert.ok(counts.class > 200 && counts.tab > 200 && counts.skill > 400 && counts.passive > 20, JSON.stringify(counts));
});

test('Krampusnacht plays fully random item stats; other challenges refuse them', async () => {
  const { challengeItemRando } = load('src/lib/challenge/rules.ts');
  assert.equal(challengeItemRando(18), 2);
  for (const n of [1, 15, 16, 17, 19]) assert.equal(challengeItemRando(n), 0);
  const { getMutationIds } = load('src/lib/mutations/registry.ts');
  const { challengeOpenActs } = load('src/lib/challenge/rules.ts');
  const dec = { itemRando: 2, weeklyEnabled: true, weekNumber: 18, enemyShuffle: true, openActs: challengeOpenActs(18),
    mutationIds: getMutationIds(18), startingTeleportStaff: true, teleportStaffLevel: 18 };
  const mod = await build(24066, dec);
  assert.ok(mod.itemRandoReport.rerolled > 1000);
  // Krampus's present and the Teleport Staff are not rerolled.
  const u = mod.table('uniqueitems.txt');
  const staff = u.rows.find(r => r[0] === 'Astral Wayfarer');
  assert.equal(staff[u.headers.indexOf('prop1')], 'charged');
  const present = u.rows.find(r => r[0] === 'Wrapped Present');
  assert.equal(present[u.headers.indexOf('prop1')], 'mag%');
  assert.equal(present[u.headers.indexOf('prop3')], '');
  await assert.rejects(build(24066, { ...dec, itemRando: 1 }), /challenge/);
});

// Direct access to the item step, without building whole mods.
const strength = load('src/lib/randomizer/item-line-strength.ts');
const loaders = load('src/lib/data-loader.ts');
const { runPlacement } = load('src/lib/randomizer/placement-step.ts');
const { createRNG } = load('src/lib/randomizer/seed.ts');
const TABLES = {
  uniqueitems: [ir.UNIQUE_PROP_NAMES],
  setitems: [ir.SETITEM_PROP_NAMES, ir.SETITEM_APROP_NAMES],
  sets: [[...ir.SET_PARTIAL_NAMES, ...ir.SET_FULL_NAMES]],
  runes: [ir.RUNEWORD_PROP_NAMES],
};
const vanillaSkills = loaders.loadSkills();
const skillNames = new Map(vanillaSkills.map(s => [String(s.id), s.skill]));
const strengthOf = l => strength.lineStrength(l, par => skillNames.get(par.trim()) ?? par);
const itemTables = (data = 'rotw') => Object.fromEntries(['uniqueitems', 'setitems', 'sets', 'runes', 'armor', 'weapons', 'misc', 'itemtypes']
  .map(n => [n, loaders.loadTxtFile(`${n}.txt`, data)]));
const readLines = (t, row, names) => lines(t, names).map(([c, p, mi, ma]) => ({ code: row[c] ?? '', par: row[p] ?? '', min: row[mi] ?? '', max: row[ma] ?? '' }));
function rerollItems(seed, level, match) {
  const tables = itemTables();
  const { placements } = runPlacement(createRNG(seed), {
    treePages: loaders.loadTreeGrid(), skills: vanillaSkills, excludeSkills: new Set(), levelBalance: true });
  const report = ir.randomizeItemProperties(tables, level, createRNG(seed ^ 0x4954454d), { vanilla: vanillaSkills, placements }, match);
  return { tables, report };
}

test('every line that can move has a strength', () => {
  const FIXED_CODE = /^(\*.*|sock|ethereal|indestruct|dur|rep-dur|rep-quant|stack|randclassskill|skilltab-war|state|fade|eternity-update|charge-noconsume|roguesbow-affix1|skill-rand|magdam-rand|reanimate|.*-Affix\d+|pierce-immunity-.*)$/i;
  for (const data of ['rotw', 'base']) {
    const tables = itemTables(data);
    for (const [name, groups] of Object.entries(TABLES)) for (const row of tables[name].rows) for (const names of groups) {
      for (const l of readLines(tables[name], row, names)) {
        if (!l.code || FIXED_CODE.test(l.code)) continue;
        assert.ok(Number.isFinite(strengthOf(l)), `${data} ${name} ${row[0]}: no strength for ${JSON.stringify(l)}`);
      }
    }
  }
});

test('strength matching: no line outgrows the one it replaces, and drawbacks stay drawbacks', () => {
  const vanilla = itemTables();
  for (const seed of [1, 42, 777, 2026, 24066, 31337]) for (const level of [1, 2]) {
    const { tables, report } = rerollItems(seed, level, true);
    if (level === 2) assert.ok(report.rerolled > report.kept * 4, `seed ${seed}: rerolled ${report.rerolled}, kept ${report.kept}`);
    let sumOld = 0, sumNew = 0;
    for (const [name, groups] of Object.entries(TABLES)) for (const [i, row] of tables[name].rows.entries()) for (const names of groups) {
      const was = readLines(vanilla[name], vanilla[name].rows[i], names);
      readLines(tables[name], row, names).forEach((l, k) => {
        if (!l.code) return;
        const a = strengthOf(was[k]), b = strengthOf(l);
        if (a === undefined) return; // a fixed line
        const label = `seed ${seed} L${level} ${name} ${row[name === 'runes' ? 1 : 0]}: ${JSON.stringify(was[k])} (${a}) -> ${JSON.stringify(l)} (${b})`;
        assert.equal(b < 0, a < 0, label);
        assert.ok(Math.abs(b) <= ir.strengthCap(Math.abs(a)) + 1e-9, label);
        sumOld += a; sumNew += b;
      });
    }
    // Swaps go both ways, so the item pool as a whole is about as strong as vanilla's.
    assert.ok(sumNew / sumOld > 0.85 && sumNew / sumOld < 1.1, `seed ${seed} L${level}: total strength x${(sumNew / sumOld).toFixed(2)}`);
  }
});

test('strength matching: Leaf gets nothing beyond what low-level items carry', () => {
  const vanilla = itemTables();
  const leaf = vanilla.runes.rows.findIndex(r => r[1] === 'Leaf');
  const total = t => readLines(t.runes, t.runes.rows[leaf], ir.RUNEWORD_PROP_NAMES).filter(l => l.code).reduce((n, l) => n + strengthOf(l), 0);
  const before = total(vanilla);
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const { tables } = rerollItems(seed, 2, true);
    assert.ok(total(tables) <= before * ir.MAX_STRONGER, `seed ${seed}: Leaf ${before} -> ${total(tables)}`);
    for (const l of readLines(tables.runes, tables.runes.rows[leaf], ir.RUNEWORD_PROP_NAMES)) {
      if (!l.code) continue;
      seen.add(l.code);
      if (l.code === 'allskills') assert.ok(Number(l.max) <= 1, `seed ${seed}: +${l.max} all skills on Leaf`);
      if (l.code === 'res-all') assert.ok(Number(l.max) < 40, `seed ${seed}: +${l.max} all resistances on Leaf`);
    }
  }
  assert.ok(seen.size > 15, `Leaf only ever gets ${[...seen].join(', ')}`);
});

test('strength matching applies to Generate mods and challenges from 19 on', () => {
  assert.equal(ir.matchesItemStrength(0), true);
  assert.equal(ir.matchesItemStrength(18), false); // Krampusnacht launched without it
  assert.equal(ir.matchesItemStrength(19), true);
  assert.equal(ir.matchesItemStrength(0, true), false); // a running Archipelago room
});

test('refused with other challenges and Forgotten Arts', async () => {
  await assert.rejects(build(1, { itemRando: 2, weeklyEnabled: true, weekNumber: 17 }), /Item randomization/);
  await assert.rejects(build(1, { itemRando: 2, forgottenArts: true }), /Item randomization/);
});

test('option helpers', () => {
  assert.equal(opt.normalizeItemRando('2'), 2);
  assert.equal(opt.normalizeItemRando(7), 0);
  assert.equal(opt.normalizeItemRando(undefined), 0);
  assert.equal(opt.parseItemRando(null), 0);
  assert.equal(opt.parseItemRando('1'), 1);
  assert.equal(opt.itemRandoParam(0), '');
  assert.equal(opt.itemRandoParam(2), 'items=2');
  assert.equal(opt.itemRandoCacheSegment(0), '');
});

test('strength matching: no item gets the same stat twice', () => {
  for (let seed = 1; seed <= 40; seed++) for (const level of [1, 2]) {
    const vanilla = itemTables();
    const { tables } = rerollItems(seed, level, true);
    for (const [name, groups] of Object.entries(TABLES)) for (const [i, row] of tables[name].rows.entries()) for (const names of groups) {
      const keys = rows => rows.filter(l => l.code && l.code !== 'state').map(l => `${l.code}|${l.par}`);
      const now = keys(readLines(tables[name], row, names));
      const was = keys(readLines(vanilla[name], vanilla[name].rows[i], names));
      if (new Set(was).size < was.length) continue; // vanilla repeats one itself
      assert.equal(new Set(now).size, now.length, `seed ${seed} L${level} ${name} ${row[0]}: ${now.join(', ')}`);
    }
  }
});
