// Soulmates (mutation 24, for February 2027): boss packs are all bosses. Checks it on the
// real tables, then in a whole mod for challenge 20 with the monster shuffle on.
// Run: node --test scripts/verify-soulmates.mjs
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

// Keeps the entries in memory: nothing here reads the compressed file.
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

const { applySoulmates, PARTNER_PREFIX, LEADER_PREFIX, PARTNER_COUNT, PARTNER_NAMES, FOLLOWER_CONSTANTS } = load('src/lib/randomizer/mutations/soulmates.ts');
const { QUEST_SUPERUNIQUES } = load('src/lib/randomizer/mutations/holy-cow.ts');
const { generateMod } = load('src/lib/randomizer/generate-mod.ts');
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');
const { loadTxtFile } = load('src/lib/data-loader.ts');
const registry = load('src/lib/mutations/registry.ts');
const { getWeekSeed } = load('src/lib/challenge/week.ts');
const rules = load('src/lib/challenge/rules.ts');

const DIFFS = ['', '(N)', '(H)'];
const wrap = t => ({ ...t, get: (row, name) => { const i = t.headers.indexOf(name); assert.notEqual(i, -1, name); return row?.[i] ?? ''; }, find: id => t.rows.find(r => r[0] === id) });
const vanilla = name => wrap(loadTxtFile(name));
const graphics = () => JSON.parse(fs.readFileSync('data/hd/character/monsters.json', 'utf8').replace(/^\uFEFF/, ''));
const added = id => id.startsWith(PARTNER_PREFIX) || id.startsWith(LEADER_PREFIX);
const names = new Set(PARTNER_NAMES.map(n => n.key));
const constant = (umod, id) => +umod.get(umod.rows.find(r => umod.get(r, 'id') === String(id)), 'constants');

function checkPacks({ mon, levels, su, umod, gfx }, label) {
  const rows = new Map(mon.rows.map(r => [r[0], r]));
  assert.equal(rows.size, mon.rows.length, `${label}: monster ids unique`);
  const hc = mon.rows.map(r => r[1]).filter(Boolean);
  assert.equal(new Set(hc).size, hc.length, `${label}: hcIdx unique`);
  assert.ok(mon.rows.every(r => r.length === mon.headers.length), `${label}: row widths`);
  for (const [follower, boss] of FOLLOWER_CONSTANTS) assert.equal(constant(umod, follower), constant(umod, boss), `${label}: follower constant ${follower}`);

  // A leader's followers are bosses like it: same monster, its boss loot, no party of their own.
  const checkLeader = (id, where) => {
    const leader = rows.get(id);
    assert.ok(leader, `${label}: ${where} names ${id}, which has no row`);
    const partner = rows.get(mon.get(leader, 'minion1'));
    assert.ok(partner?.[0].startsWith(PARTNER_PREFIX), `${label}: ${where} ${id} leads ${partner?.[0]}`);
    for (const c of ['BaseId', 'MonStatsEx', 'AI', 'Level', 'Level(H)', 'minHP', 'maxHP', 'MaxHP(H)', 'A1MaxD', 'Exp', 'Skill1']) assert.equal(mon.get(partner, c), mon.get(leader, c), `${label}: ${partner[0]} ${c}`);
    for (const d of DIFFS) assert.equal(mon.get(partner, `TreasureClass${d}`), mon.get(leader, `TreasureClassUnique${d}`), `${label}: ${partner[0]} loot ${d}`);
    for (const c of ['minion2', 'PartyMin', 'PartyMax']) assert.equal(mon.get(partner, c), '', `${label}: ${partner[0]} ${c}`);
    // SplEndDeath 1 turns the dying monster into its minion1: never into another boss.
    assert.notEqual(mon.get(leader, 'SplEndDeath'), '1', `${label}: ${id} would rise again as ${partner[0]}`);
    const turnsInto = mon.get(partner, 'SplEndDeath') === '1' ? mon.get(partner, 'minion1') : '';
    assert.equal(mon.get(partner, 'minion1'), turnsInto, `${label}: ${partner[0]} minion1`);
    if (turnsInto) assert.ok(rows.has(turnsInto) && !added(turnsInto) && /^(fetish|d2rr_e)/.test(turnsInto), `${label}: ${partner[0]} turns into ${turnsInto}`);
    assert.ok(!(+mon.get(leader, 'PartyMax') > 0), `${label}: ${id} brings an ordinary party too`);
    assert.ok(names.has(mon.get(partner, 'NameStr')), `${label}: ${partner[0]} name`);
  };
  const ids = (area, re) => levels.headers.flatMap((c, i) => re.test(c) && area[i] ? [area[i]] : []);
  const isBoss = id => rows.has(id) && mon.get(rows.get(id), 'TreasureClassUnique');
  let usual = 0, total = 0;
  for (const area of levels.rows) {
    for (const id of ids(area, /^umon\d+$/)) if (isBoss(id)) checkLeader(id, `${area[0]} (Normal)`);
    for (const id of ids(area, /^n?mon\d+$/)) {
      assert.ok(!added(id), `${label}: ${area[0]} spawns ${id} as an ordinary monster`);
      if (!isBoss(id)) continue;
      total++;
      if (+mon.get(rows.get(id), 'PartyMax') > 0) usual++; else checkLeader(id, area[0]);
    }
  }
  for (const r of su.rows) {
    if (!su.get(r, 'Class') || !(+su.get(r, 'MaxGrp') > 0)) continue;
    assert.deepEqual([+su.get(r, 'MinGrp'), +su.get(r, 'MaxGrp')], [PARTNER_COUNT.min, PARTNER_COUNT.max], `${label}: ${r[0]} count`);
    if (QUEST_SUPERUNIQUES.has(r[0])) assert.ok(!added(su.get(r, 'Class')), `${label}: ${r[0]} is a quest monster`);
    else checkLeader(su.get(r, 'Class'), r[0]);
  }
  for (const id of rows.keys()) if (id.startsWith('d2rr_')) assert.ok(gfx[id], `${label}: ${id} has no HD model`);
  return { usual, total, rows: rows.size };
}

test('not with Court of Kings', () => assert.throws(() => registry.assertNoConflictingMutations([17, 24])));

test('the real tables', t => {
  const ctx = { monstats: vanilla('monstats.txt'), superuniques: vanilla('superuniques.txt'), levels: vanilla('levels.txt'), monumod: vanilla('monumod.txt'), monsterGraphics: graphics(), monsterCopies: [] };
  const was = vanilla('monstats.txt'), suWas = vanilla('superuniques.txt'), umodWas = vanilla('monumod.txt');
  applySoulmates(ctx);
  const r = checkPacks({ mon: ctx.monstats, levels: ctx.levels, su: ctx.superuniques, umod: ctx.monumod, gfx: ctx.monsterGraphics }, 'tables');
  t.diagnostic(JSON.stringify(r));
  // Ordinary monsters change in minion1 alone, and only those that spawn without followers.
  for (const [i, row] of was.rows.entries()) for (const [c, name] of was.headers.entries()) {
    if (row[c] === ctx.monstats.rows[i][c]) continue;
    assert.equal(name, 'minion1', `${row[0]} ${name}`);
    assert.ok(row[c] === '' && !(+was.get(row, 'PartyMax') > 0), `${row[0]} had followers`);
  }
  const endugu = ctx.superuniques.get(ctx.superuniques.find('Witch Doctor Endugu'), 'Class');
  assert.equal(endugu, 'd2rr_lead_fetishshaman4');
  assert.equal(ctx.monstats.get(ctx.monstats.find('d2rr_mate_fetishshaman4'), 'minion1'), 'fetish4');
  // Boss and champion numbers, and the champion chance, are the game's.
  const followers = new Set(FOLLOWER_CONSTANTS.map(p => p[0]));
  for (let id = 0; id <= 43; id++) if (!followers.has(id)) assert.equal(constant(ctx.monumod, id), constant(umodWas, id), `constant ${id}`);
  // Bosses that fight alone still do.
  for (const [i, row] of suWas.rows.entries()) if (suWas.get(row, 'MaxGrp') === '0') assert.deepEqual(ctx.superuniques.rows[i], row, row[0]);
  assert.equal(ctx.monsterCopies.length, ctx.monstats.rows.length - was.rows.length);
});

async function build(week, seed, mutationIds) {
  await generateMod(seed, {
    classBuild: null, weeklyEnabled: true, weekNumber: week, forgottenArts: false, enablePrereqs: true,
    playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: true, teleportStaffLevel: 18,
    teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false, hirelingAura: true, disableChat: false,
    startingHoradricCube: false, xpMultiplier: 1.5, xpActs: [1, 2], xpDifficulties: [1], raceMode: false,
    enemyShuffle: rules.challengeRandomizesMonsters(week), openActs: rules.challengeOpenActs(week) ?? DEFAULT_OPEN_ACTS,
    itemRando: rules.challengeItemRando(week), mutationIds, customMutations: [],
    extras: { seasonal: false, anyClassItems: false },
  });
  const files = lastZip;
  const text = suffix => { const k = [...files.keys()].find(n => n.endsWith(`/${suffix}`)); return k && files.get(k).toString('utf8').replace(/^\uFEFF/, ''); };
  const table = suffix => {
    const raw = text(suffix);
    if (!raw) return null;
    const [headers, ...rows] = raw.replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split('\t'));
    return wrap({ headers, rows });
  };
  return { text, table };
}

test('the generated challenge 20 mod, monster shuffle on', async t => {
  const mod = await build(20, getWeekSeed(20), [24]);
  const gfx = JSON.parse(mod.text('hd/character/monsters.json'));
  const mon = mod.table('monstats.txt');
  assert.ok(mon.rows.some(r => r[0].startsWith('d2rr_e')), 'the monster shuffle ran');
  const r = checkPacks({ mon, levels: mod.table('levels.txt'), su: mod.table('superuniques.txt'), umod: mod.table('monumod.txt'), gfx }, 'challenge 20');
  t.diagnostic(JSON.stringify(r));
  const strings = JSON.parse(mod.text('strings/monsters.json'));
  for (const n of PARTNER_NAMES) assert.equal(strings.find(s => s.Key === n.key)?.enUS, n.name);
  assert.equal(new Set(strings.map(s => s.id)).size, strings.length, 'string ids unique');
  const tcs = new Set(mod.table('treasureclassex.txt').rows.map(x => x[0]));
  for (const row of mon.rows) if (added(row[0])) for (const d of DIFFS) { const tc = mon.get(row, `TreasureClass${d}`); assert.ok(!tc || tcs.has(tc), `${row[0]} drops ${tc}`); }
});

test('other mods carry none of it', async () => {
  const mod = await build(20, getWeekSeed(20), [5]);
  assert.ok(!mod.table('monstats.txt').rows.some(r => added(r[0])));
  assert.equal(constant(mod.table('monumod.txt'), 1), 100);
});
