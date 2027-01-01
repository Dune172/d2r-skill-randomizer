// Offline checks for the Open Acts module (src/lib/randomizer/open-acts):
//   1. the shuffle: beatable, "interesting", host rules, deterministic, over many seeds
//   2. the starter-save patcher, against saves already tested in game (if present)
//   3. the quest-log hints, against the game's quests.json (if extracted)
// Usage: node scripts/verify-open-acts-fill.mjs [seeds=3000] [questsJsonPath=data/local/strings/quests.json]
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createHash } from 'crypto';
import { createRequire } from 'module';

const repo = process.cwd();
const seeds = Number(process.argv[2] ?? 3000);
const questsPath = process.argv[3] ?? path.join(repo, "data", "local", "strings", "quests.json");
const require = createRequire(import.meta.url);

// ── compile the module to CommonJS in a temp dir ───────────────────────────
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'open-acts-'));
const src = path.join(repo, 'src', 'lib', 'randomizer', 'open-acts');
// Worktrees have no node_modules of their own; Node's lookup walks up to the main checkout.
execFileSync(process.execPath, [require.resolve('typescript/bin/tsc', { paths: [repo] }),
  '--outDir', out, '--rootDir', path.join(repo, 'src'), '--module', 'commonjs', '--target', 'es2022',
  '--moduleResolution', 'node', '--strict', '--skipLibCheck', '--types', 'node',
  ...['pool.ts', 'fill.ts', 'starter-save.ts', 'hints.ts', 'options.ts', 'apply.ts'].map(f => path.join(src, f))], { stdio: 'inherit' });
const lib = p => require(path.join(out, 'lib', 'randomizer', 'open-acts', p));
const pool = lib('pool.js');
const fill = lib('fill.js');
const save = lib('starter-save.js');
const hints = lib('hints.js');
const apply = lib('apply.js');

let failures = 0;
const fail = msg => { failures++; if (failures <= 20) console.log(`FAIL ${msg}`); };

// ── host modes from objects.txt ────────────────────────────────────────────
const objLines = fs.readFileSync(path.join(repo, 'data', 'txt', 'objects.txt'), 'latin1').split(/\r?\n/);
const oh = objLines[0].split('\t');
const modes = new Map();
for (const l of objLines.slice(1)) {
  const c = l.split('\t');
  if (c[oh.indexOf('Class')]) modes.set(c[oh.indexOf('Class')], c[oh.indexOf('Mode1')] === '1');
}

// ── 1. shuffle ─────────────────────────────────────────────────────────────
const combos = [
  { startWithCube: false, bossLocations: true },
  { startWithCube: true, bossLocations: true },
  { startWithCube: false, bossLocations: false },
  { startWithCube: true, bossLocations: false },
];
// ── 0. released pools stay frozen ──────────────────────────────────────────
// Pool 1 is challenge 18 and every Generate seed before 2027; pool 2 is the Archipelago rooms
// made before apworld 0.12.0. Both rebuild from their seed or placement, so their output
// (spots, handlers, drops, playthrough, hint text, tables) must never change.
const readTable = name => {
  const lines = fs.readFileSync(path.join(repo, 'data', 'txt', name), 'latin1').split(/\r?\n/).filter(Boolean);
  const [headers, ...rows] = lines.map(l => l.split('\t'));
  return { headers, rows };
};
const freshTables = () => ({
  objects: readTable('objects.txt'), monstats: readTable('monstats.txt'),
  superuniques: readTable('superuniques.txt'), treasureclass: readTable('treasureclassex.txt'),
});
{
  const FROZEN = { 1: '5da6acaf8279fa8c', 2: '1a42e6ae0d507810' };
  for (const v of [1, 2]) {
    const hash = createHash('sha256');
    for (const openActs of [undefined, [2], [], [2, 3, 4, 5]]) for (const c of combos) {
      const opts = { ...c, ...(openActs ? { openActs } : {}), ...(v > 1 ? { pool: v } : {}) };
      for (let seed = 1; seed <= 300; seed++) {
        const r = fill.shuffleOpenActs(seed, opts, modes);
        const pooled = new Set(r.placements.values());
        hash.update(JSON.stringify([
          [...r.placements], [...r.objectHandlers], r.bossDrops.map(b => [b.location.id, b.item]), r.manifest, r.tries,
          hints.hintStrings(r.manifest), hints.neutralStrings(opts.startWithCube, pooled),
          hints.dialogueStrings(r.manifest, pooled), hints.dialogueStrings(null, pooled),
        ]));
        if (seed <= 3) {
          const t = freshTables();
          apply.applyOpenActsShuffle(r, t);
          hash.update(JSON.stringify(t));
        }
      }
    }
    const got = hash.digest('hex').slice(0, 16);
    if (got !== FROZEN[v]) fail(`pool ${v} output changed: ${got}, expected ${FROZEN[v]}`);
    else console.log(`pool ${v}: output frozen (${got})`);
  }
}
// The same four with Act III closed (shuffle with only Act II open) and with every act
// closed (shuffle only, any ordinary character). A closed Act III is reached through Duriel.
// Each of those in pool version 1 (the original nine items) and 2 (adds the Viper Amulet,
// the Gidbinn and fourteen spots) and 3 (the game's real gates, the Horadric Scroll, the
// Jade Figurine and four spots).
const pool1Combos = [...combos, ...[[2], []].flatMap(openActs => combos.map(c => ({ ...c, openActs })))];
const actCombos = [...pool1Combos, ...pool1Combos.map(c => ({ ...c, pool: 2 })), ...pool1Combos.map(c => ({ ...c, pool: 3 })),
  // As playtesters get it (src/lib/playtest.ts): empty spots drop something and none can lock.
  ...pool1Combos.map(c => ({ ...c, pool: 3, freeSpots: true }))];
for (const opts of actCombos) {
  const locs = new Map(pool.activeLocations(opts).map(l => [l.id, l]));
  const freq = {};
  let maxTries = 0, totalTries = 0, gatedSeeds = 0;
  const depth = {}, freed = {}, held = { palace: 0, duriel: 0 }, inAct3 = {}, empties = {}, chains = { long: 0, short: 0, none: 0 };
  const rescued = pool.cainRescued(opts), open3 = (opts.openActs ?? [2, 3]).includes(3);
  for (let seed = 1; seed <= seeds; seed++) {
    let r;
    try { r = fill.shuffleOpenActs(seed, opts, modes); } catch (e) { fail(`${JSON.stringify(opts)} seed ${seed}: ${e.message}`); continue; }
    maxTries = Math.max(maxTries, r.tries); totalTries += r.tries;
    if (!fill.beatable(r.placements, opts)) fail(`seed ${seed} not beatable`);
    if (!fill.interesting(r.placements, opts)) fail(`seed ${seed} not interesting`);
    const keys = pool.keyItems(opts);
    const placedItems = [...r.placements.values()];
    for (const k of keys) if (placedItems.filter(i => i === k).length !== 1) fail(`seed ${seed}: key ${k} placed ${placedItems.filter(i => i === k).length}×`);
    for (const f of pool.fillerItems(opts)) if (!placedItems.includes(f)) fail(`seed ${seed}: filler ${f} missing`);
    if (fill.validatePlacement(r.placements, opts, modes) !== null) fail(`seed ${seed} ${JSON.stringify(opts)}: own placement rejected: ${fill.validatePlacement(r.placements, opts, modes)}`);
    if ((opts.pool ?? 1) === 1 && placedItems.some(i => i === 'vip' || i === 'g33')) fail(`seed ${seed}: pool 2 item in pool 1`);
    if (opts.pool >= 2 && !placedItems.includes('vip')) fail(`seed ${seed}: Viper Amulet not placed in pool ${opts.pool}`);
    if (opts.pool >= 2 && opts.bossLocations !== placedItems.includes('g33')) fail(`seed ${seed}: Gidbinn placed ${placedItems.includes('g33')} with bosses ${opts.bossLocations}`);
    if (opts.startWithCube && placedItems.includes('box')) fail(`seed ${seed}: cube placed though the character starts with it`);
    for (const [id, item] of r.placements) {
      const loc = locs.get(id);
      if (!pool.canHost(loc, pool.ITEMS[item], modes)) fail(`seed ${seed}: ${loc.id} cannot host ${item}`);
      (freq[item] ??= {})[id] = ((freq[item] ??= {})[id] ?? 0) + 1;
    }
    const objects = pool.activeLocations(opts).filter(l => l.kind === 'object');
    if (r.objectHandlers.size !== objects.length) fail(`seed ${seed}: ${r.objectHandlers.size} object handlers`);
    // The Gidbinn decoy keeps its vanilla handler (31) unless the Gidbinn moves; when it
    // moves, no object may still spawn the vanilla Gidbinn boss.
    if ([...r.objectHandlers.values()].includes(31)) fail(`seed ${seed}: an object still runs the Gidbinn decoy handler`);
    for (const [id, item] of r.placements) if (item === 'vip' && locs.get(id).act !== 2) fail(`seed ${seed}: Viper Amulet outside Act II`);
    if (r.objectHandlers.get('Malus') === 12) fail(`seed ${seed}: Malus got 12`);
    if (!opts.bossLocations && r.bossDrops.length) fail(`seed ${seed}: boss drops with bosses off`);
    if (r.bossDrops.some(b => b.item === 'bks')) fail(`seed ${seed}: Inifuss scroll on a boss`);
    if (opts.openActs && !opts.openActs.includes(3)) {
      // Act III opens only after Duriel, so nothing Duriel needs may sit there: the Cube and
      // Staff, and the Inifuss scroll when one of them is behind Tristram.
      const where = k => locs.get([...r.placements].find(([, item]) => item === k)?.[0]);
      const needed = ['box', 'msf'].filter(k => where(k));
      if (needed.some(k => pool.gateOf(where(k), opts) === 'tristram')) needed.push('bks');
      for (const k of needed) if (where(k).act === 3) fail(`seed ${seed} ${JSON.stringify(opts)}: ${k} in closed Act III`);
    }
    if (opts.pool === 3) {
      const at = code => [...r.placements].find(([, i]) => i === code)?.[0];
      if (rescued ? at('bks') !== undefined : at('bks') !== 'inifuss-tree') fail(`seed ${seed} ${JSON.stringify(opts)}: Scroll of Inifuss at ${at('bks')}`);
      if (!at('tr1')) fail(`seed ${seed}: Horadric Scroll missing`);
      // Tristram can shut unless Cain starts rescued: no item you need may lie there then.
      if (!rescued) for (const id of ['wirt', 'griswold']) if (keys.includes(r.placements.get(id))) fail(`seed ${seed} ${JSON.stringify(opts)}: ${r.placements.get(id)} at ${id}, in a Tristram that can shut`);
      const third = keys.filter(k => locs.get(at(k)).act === 3).length;
      inAct3[third] = (inAct3[third] ?? 0) + 1;
      if (open3 && !third) fail(`seed ${seed} ${JSON.stringify(opts)}: nothing you need in Act III though it starts open`);
      if (!!at('j34') !== opts.bossLocations) fail(`seed ${seed}: Jade Figurine at ${at('j34')} with bosses ${opts.bossLocations}`);
      const amulet = r.manifest.find(m => m.item === 'vip').sphere;
      const has = {};
      for (const m of r.manifest) {
        const gate = pool.gateOf(locs.get(m.location), opts);
        if (gate === 'palace' && m.sphere <= amulet) fail(`seed ${seed}: ${m.location} comes before the Amulet`);
        if (m.key && gate !== 'none') has[gate] = true;
        if (m.key && gate !== 'none' && m.item === 'box' && open3) fail(`seed ${seed}: the Cube is gated though Act III is open`);
      }
      for (const g of Object.keys(has)) held[g]++;
      const staffGated = ['msf', 'box'].some(k => at(k) && pool.gateOf(locs.get(at(k)), opts) !== 'none');
      chains[has.duriel && staffGated ? 'long' : Object.keys(has).length ? 'short' : 'none']++;
      // With freeSpots every empty spot gives one ordinary item (the armor stand's handler).
      // Without, an empty tree and an empty Moldy Tome keep their own.
      for (const l of objects) if (!r.placements.has(l.id)) {
        empties[l.id] = (empties[l.id] ?? 0) + 1;
        const want = opts.freeSpots ? 19 : l.id === 'tower-tome' ? 6 : l.id === 'inifuss-tree' && rescued ? 12 : undefined;
        if (want && r.objectHandlers.get(l.objectClass) !== want) fail(`seed ${seed}: empty ${l.id} runs ${r.objectHandlers.get(l.objectClass)}`);
      }
      if (seed <= 12) {
        const t = freshTables(), was = freshTables();
        apply.applyOpenActsShuffle(r, t);
        const hosts = new Map(objects.map(l => [l.objectClass, l]));
        const init = t.objects.headers.indexOf('InitFn'), op = t.objects.headers.indexOf('OperateFn'), cls = t.objects.headers.indexOf('Class');
        t.objects.rows.forEach((row, i) => row.forEach((v, c) => {
          // A host that isn't a chest loses its InitFn, which can lock it, if it holds another quest's
          // item, and with freeSpots always unless it holds its own.
          const host = hosts.get(row[cls]), item = host && r.placements.get(host.id);
          const frees = host && !host.chest && !(item && item === host.vanilla) && (opts.freeSpots || (item && host.id !== 'inifuss-tree'));
          const want = c === init && frees ? '0' : was.objects.rows[i][c];
          if (c === init && frees) freed[host.id] = (freed[host.id] ?? 0) + 1;
          if (c === op && host ? v !== String(r.objectHandlers.get(row[cls])) : v !== want) fail(`seed ${seed}: objects.txt ${row[cls]} ${t.objects.headers[c]} is ${v}, not ${want}`);
        }));
      }
    }
    if (r.manifest.some(m => m.key && pool.gateOf(locs.get(m.location), opts) !== 'none')) gatedSeeds++;
    const maxSphere = Math.max(...r.manifest.filter(m => m.key).map(m => m.sphere));
    depth[maxSphere] = (depth[maxSphere] ?? 0) + 1;
    if (seed <= 50) {
      const again = fill.shuffleOpenActs(seed, opts, modes);
      if (JSON.stringify(again.manifest) !== JSON.stringify(r.manifest)) fail(`seed ${seed}: not deterministic`);
    }
  }
  console.log(`\n${JSON.stringify(opts)}: ${seeds} seeds, tries avg ${(totalTries / seeds).toFixed(1)} max ${maxTries}, ` +
    `gated key in ${(100 * gatedSeeds / seeds).toFixed(0)}%, deepest key sphere ${JSON.stringify(depth)}`);
  if (opts.pool === 3 && opts.bossLocations && Object.keys(freed).length < 2) fail(`the seeds checked free only ${Object.keys(freed).join() || 'no spot'}`);
  if (opts.pool === 3) {
    const pct = n => `${(100 * n / seeds).toFixed(0)}%`;
    console.log(`  needed item held: ${Object.entries(held).map(([g, n]) => `${g} ${pct(n)}`).join(', ')}; chains: long ${pct(chains.long)}, short ${pct(chains.short)}, none ${pct(chains.none)}`);
    console.log(`  needed items in Act III: ${Object.entries(inAct3).map(([n, c]) => `${n}: ${pct(c)}`).join(', ')}`);
    if (seeds >= 500) {
      for (const [g, n] of Object.entries(held)) if (n / seeds > 0.7) fail(`${JSON.stringify(opts)}: ${g} holds a needed item in ${pct(n)} of seeds`);
      const used = new Set(Object.values(freq).flatMap(f => Object.keys(f)));
      for (const id of locs.keys()) if (!used.has(id)) fail(`${JSON.stringify(opts)}: ${id} never holds anything`);
      for (const l of locs.values()) if (l.kind === 'object' && l.id !== 'inifuss-tree' && !empties[l.id]) fail(`${JSON.stringify(opts)}: ${l.id} is never empty`);
    }
  }
  for (const item of [...pool.keyItems(opts), ...pool.fillerItems(opts)]) {
    const row = Object.entries(freq[item] ?? {}).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${(100 * n / seeds).toFixed(0)}%`);
    console.log(`  ${item}: ${row.join(', ')}`);
  }
}
const sample = fill.shuffleOpenActs(1234, combos[0], modes);
console.log('\nseed 1234 playthrough:');
for (const m of sample.manifest) console.log(`  sphere ${m.sphere}  ${m.itemName.padEnd(18)} ${m.key ? 'KEY' : '   '}  Act ${m.act}  ${m.locationName}`);

// ── 2. starter saves ───────────────────────────────────────────────────────
// Fixtures: a fresh test Barbarian and the starter built from it by the spike (Normal only).
const fixtures = path.join(repo, "scripts", "open-acts-spike", "saves");
const bak = path.join(fixtures, "ssssssssssss.d2s.bak");
const spike = path.join(fixtures, "Spiketest.d2s");
if (fs.existsSync(bak) && fs.existsSync(spike)) {
  const template = fs.readFileSync(bak);
  const before = Buffer.from(template);
  const patched = save.patchStarterSave(template, { name: 'Spiketest', startSkillSlot: 18 });
  if (!template.equals(before)) fail('patchStarterSave modified its template');
  if (save.d2sChecksum(patched) !== patched.readUInt32LE(12)) fail('checksum does not validate');
  const known = fs.readFileSync(spike);
  // Spiketest opened Normal only; the module also opens Nightmare and Hell.
  const extra = new Set();
  for (const d of [1, 2]) {
    for (const w of [7, 15]) for (let b = 0; b < 2; b++) extra.add(403 + 10 + d * 96 + w * 2 + b);
    for (let b = 0; b < 5; b++) extra.add(701 + 8 + d * 24 + 2 + b);
  }
  for (let i = 12; i < 16; i++) extra.add(i);
  const diffs = [];
  for (let i = 0; i < known.length; i++) if (known[i] !== patched[i] && !extra.has(i)) diffs.push(i);
  if (diffs.length) fail(`patched save differs from the tested Spiketest at ${diffs.join(',')}`);
  for (const d of [0, 1, 2]) {
    const q = 403 + 10 + d * 96, wp = 701 + 8 + d * 24 + 2;
    if (patched.readUInt16LE(q + 14) === 0 || patched.readUInt16LE(q + 30) === 0) fail(`difficulty ${d} act flags unset`);
    if (!(patched[wp + 1] & 0x02) || !(patched[wp + 2] & 0x04)) fail(`difficulty ${d} town waypoints unset`);
  }
  if (patched[21] !== 0) fail('progression byte changed');
  console.log(`\nstarter save: matches the in-game-tested Spiketest outside the Nightmare/Hell additions (${diffs.length} stray diffs)`);
  for (const bad of ['a', 'Ab-c_d', '-Abc', 'Abcdefghijklmnop', 'Ab1']) if (save.isValidCharacterName(bad)) fail(`name ${bad} accepted`);
  for (const good of ['Amazon', 'Open-Barb', 'Ab']) if (!save.isValidCharacterName(good)) fail(`name ${good} rejected`);
} else {
  console.log('\nstarter save: fixtures missing, skipped');
}
{
  const sk = fs.readFileSync(path.join(repo, 'data', 'txt', 'skills.txt'), 'latin1').split(/\r?\n/).filter(Boolean).map(l => l.split('\t'));
  const [h, ...rows] = sk;
  const firstBar = rows.findIndex(r => r[h.indexOf('charclass')] === 'bar');
  const name = rows[firstBar + 18][h.indexOf('skill')];
  if (save.startSkillSlot(h, rows, 'bar', name) !== 18) fail('startSkillSlot does not find slot 18');
  if (save.startSkillSlot(h, rows, 'bar', '') !== null) fail('empty StartSkill should give null');
}

// ── 2b. Acts IV/V, hardcore and names on the shipped templates ─────────────
{
  const dir = path.join(repo, 'data', 'starter-saves');
  // Words checked in game: Act V needs Terror's End (26) and Act IV completed (28).
  const ACCESS = { 2: [[7], 9], 3: [[15], 18], 4: [[23], 27], 5: [[26, 28], 30] };
  let checked = 0;
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.d2s'))) {
    const t = fs.readFileSync(dir + '/' + f);
    const base = save.patchStarterSave(t, { name: 'Abc', startSkillSlot: null });
    const two3 = save.patchStarterSave(t, { name: 'Abc', startSkillSlot: null, openActs: [2, 3], hardcore: false });
    if (!base.equals(two3)) fail(`${f}: explicit Acts II–III differs from the default`);
    for (const acts of [[2], [2, 3], [2, 3, 4], [2, 3, 4, 5]]) {
      for (const hardcore of [false, true]) {
        const p = save.patchStarterSave(t, { name: 'Swanny-Sorc', startSkillSlot: null, openActs: acts, hardcore });
        if (save.d2sChecksum(p) !== p.readUInt32LE(12)) fail(`${f} ${acts}: checksum`);
        if (((p[20] & 0x04) !== 0) !== hardcore) fail(`${f}: hardcore bit ${p[20]}`);
        if ((p[20] & ~0x04) !== (t[20] & ~0x04)) fail(`${f}: other status bits changed`);
        if (p.toString('latin1', 299, 310) !== 'Swanny-Sorc' || p[310] !== 0) fail(`${f}: name bytes`);
        for (let d = 0; d < 3; d++) {
          const q = 403 + 10 + d * 96, wp = 701 + 8 + d * 24 + 2;
          const bit = b => (p[wp + (b >> 3)] >> (b & 7)) & 1;
          if (!bit(0)) fail(`${f}: Rogue Encampment waypoint`);
          for (const [act, [words, wpBit]] of Object.entries(ACCESS)) {
            const open = acts.includes(Number(act));
            for (const word of words) if ((p.readUInt16LE(q + word * 2) === 0x2001) !== open) fail(`${f} ${acts}: act ${act} word ${word} in difficulty ${d}`);
            if (bit(wpBit) !== (open ? 1 : 0)) fail(`${f} ${acts}: act ${act} waypoint ${wpBit} in difficulty ${d}`);
          }
        }
        // Outside the status byte, act words, waypoint bytes and checksum, nothing may differ from Acts II–III.
        const allowed = new Set([12, 13, 14, 15, 20]);
        for (let d = 0; d < 3; d++) {
          for (const w of [7, 15, 23, 26, 28]) { allowed.add(403 + 10 + d * 96 + w * 2); allowed.add(403 + 10 + d * 96 + w * 2 + 1); }
          for (let b = 0; b < 5; b++) allowed.add(701 + 8 + d * 24 + 2 + b);
        }
        const ref = save.patchStarterSave(t, { name: 'Swanny-Sorc', startSkillSlot: null });
        for (let i = 0; i < p.length; i++) if (p[i] !== ref[i] && !allowed.has(i)) { fail(`${f} ${acts}: byte ${i} changed`); break; }
        checked++;
      }
    }
  }
  console.log(`starter saves: ${checked} act/hardcore variants of the shipped templates check out`);
}

// ── 2c. options: ladder, names, cache keys, links ──────────────────────────
{
  const o = lib('options.js');
  const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${msg}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
  eq(o.normalizeOpenActs({ acts: [5] }).acts, [2, 3, 4, 5], 'Act V opens the acts before it');
  eq(o.normalizeOpenActs({ acts: [3, 9] }).acts, [2, 3], 'out-of-range acts ignored');
  eq(o.toggleActLadder([2, 3, 4], 3), [2], 'un-picking Act III closes III and IV');
  eq(o.toggleActLadder([2], 4), [2, 3, 4], 'picking Act IV opens II–IV');
  eq(o.normalizeOpenActs({ hardcore: true, name: 'Swanny' }), { ...o.DEFAULT_OPEN_ACTS }, 'hardcore and name need open acts');
  eq(o.normalizeOpenActs({ acts: [2], name: 'Bad1' }).name, '', 'invalid name dropped');
  eq(o.starterName('', 'Sorceress', false), 'Sorceress', 'no name → class name');
  eq(o.starterName('Swanny', 'Sorceress', false), 'Swanny-Sorc', 'tagged name');
  eq(o.starterName('Swanny', 'Sorceress', true), 'Swanny', 'single starter keeps the name');
  eq(o.starterName('Big_Dave', 'Necromancer', false), 'Big_DaveNecro', 'no second separator');
  const classes = ['Amazon', 'Sorceress', 'Necromancer', 'Paladin', 'Barbarian', 'Druid', 'Assassin', 'Warlock'];
  for (const base of ['Ab', 'Swanny', 'Abcdefghijklmno', 'Abcdefghijklm-n', 'A_bcdefghijklmn']) {
    const names = classes.map(c => o.starterName(base, c, false));
    if (new Set(names.map(n => n.toLowerCase())).size !== 8) fail(`${base}: starter names collide (${names})`);
    for (const n of names) if (!o.isValidCharacterName(n)) fail(`${base}: invalid starter name ${n}`);
  }
  // Keys from before hardcore/names/Acts IV–V must not change.
  eq(o.openActsCacheSegment(o.normalizeOpenActs({ shuffle: true, acts: [2, 3] })), ':open-acts-v1:sbhp:a23', 'old cache key');
  eq(o.openActsCacheSegment(o.normalizeOpenActs({ acts: [2] })), ':open-acts-v1:-:a2', 'old cache key (acts only)');
  eq(o.openActsCacheSegment(o.normalizeOpenActs({ acts: [5], hardcore: true, name: 'Swanny' })), ':open-acts-v1:-:a2345:hc:nSwanny', 'new cache key');
  // Pool version 3 from the launch instant (2027-01-01 00:00 Pacific); input can't pick it.
  const launch = Date.parse(o.QUEST_SHUFFLE_LAUNCH);
  eq(launch, Date.parse('2027-01-01T00:00:00-08:00'), 'launch is midnight Pacific');
  const shuffled = o.normalizeOpenActs({ shuffle: true, acts: [2, 3], pool: 3 });
  eq(shuffled.pool, undefined, 'pool is never read from input');
  eq(o.openActsCacheSegment(o.withLaunchedPool(shuffled, launch - 1)), ':open-acts-v1:sbhp:a23', 'before launch: pool 1');
  eq(o.openActsCacheSegment(o.withLaunchedPool(shuffled, launch)), ':open-acts-v3:sbhp:a23', 'from launch: pool 3');
  eq(o.withLaunchedPool(o.normalizeOpenActs({ acts: [2] }), launch), o.normalizeOpenActs({ acts: [2] }), 'no shuffle, no pool');
  for (const s of [{ shuffle: true, spoiler: false }, { acts: [4], hardcore: true }, { acts: [5], name: 'Big_Dave' }, { shuffle: true, bosses: false, acts: [3], name: 'Ab' }]) {
    for (const race of [false, true]) {
      const n = o.normalizeOpenActs(s, race);
      const q = new URLSearchParams(o.openActsToParams(n, race).slice(1));
      eq(o.openActsFromParams(k => q.get(k), race), n, `link round trip ${JSON.stringify(s)} race=${race}`);
    }
  }
  eq(o.openActsFeatureKeys(o.normalizeOpenActs({ acts: [4], hardcore: true }), { raceMode: false, classBuild: true }),
    ['open-acts', 'open-acts:acts-to-4', 'open-acts:hardcore', 'open-acts:class-builder'], 'feature keys');
  eq(o.openActsLabel([2, 3, 4]), 'Acts II, III and IV', 'act label');
  console.log('options: ladder, names, cache keys and links check out');
}

// ── 3. hints ───────────────────────────────────────────────────────────────
{
  const h = hints.hintStrings(sample.manifest);
  const actName = { 1: 'Act I', 2: 'Act II', 3: 'Act III' };
  const actOf = code => actName[sample.manifest.find(m => m.item === code).act];
  if (!h.qstsa2q22.includes(`Staff of Kings is somewhere in ${actOf('msf')}.`)) fail('staff hint wrong');
  if (!h.qstsa3q21.includes(actOf('qey') + '.')) fail('eye hint wrong');
  // The Den of Evil line stays vanilla: Cain's gossip carries the summary now.
  if ('qstsa1q11' in h || 'qstsa1q11' in hints.neutralStrings(false, new Set())) fail('Den of Evil line is still rewritten');
  const noCube = hints.hintStrings(fill.shuffleOpenActs(1234, combos[1], modes).manifest);
  if (/Cube/.test(noCube.qstsa2q22)) fail('cube hint shown though the character starts with it');
  // The quest log shows no line breaks and has room for about 175 characters (seen in game).
  for (const opts of actCombos) for (let seed = 1; seed <= 200; seed++) {
    const r = fill.shuffleOpenActs(seed, opts, modes);
    const all = { ...hints.hintStrings(r.manifest), ...hints.neutralStrings(opts.startWithCube, new Set(r.placements.values())) };
    const on = hints.hintStrings(r.manifest);
    if (opts.pool >= 2 && !/Amulet is somewhere in Act II[.]/.test(on.qstsa2q22)) fail(`seed ${seed}: amulet hint missing: ${on.qstsa2q22}`);
    if (opts.pool >= 2 && opts.bossLocations && !/Gidbinn somewhere in Act I/.test(on.qstsa3q31)) fail(`seed ${seed}: Gidbinn hint missing: ${on.qstsa3q31}`);
    if ((opts.pool ?? 1) === 1 && ('qstsa3q31' in all || 'qstsa2q32' in all)) fail(`seed ${seed}: pool 1 rewrites a pool 2 line`);
    if ([...r.placements.values()].includes('bks') !== ('qstsa1q41' in on)) fail(`seed ${seed}: Scroll of Inifuss line`);
    for (const [key, text] of Object.entries({ ...all, ...on, ...hints.dialogueStrings(r.manifest, new Set(r.placements.values()), opts.pool) })) if (/null|undefined/.test(text)) fail(`seed ${seed}: ${key} says "${text}"`);
    for (const [key, text] of Object.entries(all)) {
      if (/\n/.test(text)) fail(`hint ${key} has a line break`);
      if (text.length > hints.HINT_MAX_LENGTH) fail(`hint ${key} is ${text.length} characters: ${text}`);
    }
  }
  if (questsPath && fs.existsSync(questsPath)) {
    const entries = JSON.parse(fs.readFileSync(questsPath, 'utf8').replace(/^﻿/, ''));
    hints.applyHints(entries, h);
    const staff = entries.find(e => e.Key === 'qstsa2q22');
    if (staff.deDE !== h.qstsa2q22 || staff.enUS !== h.qstsa2q22) fail('applyHints missed a locale');
    console.log(`hints: applied ${Object.keys(h).length} lines to quests.json in every locale`);
  }
  // NPC subtitles: every rewritten key exists, keeps each locale's leading number, names
  // the shuffled act (or no act with hints off), and no vanilla spot is left in them.
  const voPath = path.join(repo, 'data', 'local', 'strings', 'vo.json');
  const voBase = JSON.parse(fs.readFileSync(voPath, 'utf8').replace(/^﻿/, ''));
  const samplePool = new Set(sample.placements.values());
  for (const manifest of [sample.manifest, null]) {
    const vo = JSON.parse(JSON.stringify(voBase));
    const lines = hints.dialogueStrings(manifest, samplePool);
    hints.applyDialogue(vo, lines);
    if (vo.length !== voBase.length) fail('applyDialogue changed the entry count');
    for (const key of Object.keys(lines)) {
      const before = voBase.find(e => e.Key === key), after = vo.find(e => e.Key === key);
      for (const loc of Object.keys(before).filter(k => k !== 'id' && k !== 'Key')) {
        const num = String(before[loc]).match(/^\d*/)[0];
        if (!String(after[loc]).startsWith(num) || /^\d/.test(String(after[loc]).slice(num.length))) fail(`${key} ${loc} lost its leading number`);
      }
      if (/Tree of Inifuss|Barracks|ruined temples/.test(after.enUS)) fail(`${key} still names a vanilla spot`);
    }
    const scroll = vo.find(e => e.Key === 'A1Q4EarlyReturnSKashya').enUS;
    if (manifest && !scroll.includes(`somewhere in ${actOf('bks')}.`)) fail(`scroll dialogue hint wrong: ${scroll}`);
    if (!manifest && /Act I/.test(scroll)) fail('hints off but the dialogue names an act');
  }
  if (Object.values(h).some(t => /outdated/.test(t))) fail('quest log still warns about NPC directions');

  // Cain's gossip: with hints on, every Act I–III gossip line gives the per-act count of the
  // items you need, for every setting a Generate run can pick (Cube or not, bosses or not,
  // no acts open, Act II only, Acts II–III, up to V). With hints off it stays vanilla.
  const voKeys = new Set(voBase.map(e => e.Key));
  for (const key of hints.CAIN_GOSSIP_KEYS) if (!voKeys.has(key)) fail(`vo.json has no ${key}`);
  const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const allCombos = [...actCombos, ...combos.map(c => ({ ...c, openActs: [2, 3, 4, 5] })), ...combos.map(c => ({ ...c, openActs: [2, 3, 4, 5], pool: 3 }))];
  let checked = 0;
  for (const opts of allCombos) for (let seed = 1; seed <= 200; seed++) {
    const manifest = fill.shuffleOpenActs(seed, opts, modes).manifest;
    const lines = hints.dialogueStrings(manifest, new Set(manifest.map(m => m.item)), opts.pool);
    const keys = manifest.filter(m => m.key);
    const expected = (opts.startWithCube ? 5 : 6) + (opts.pool >= 2 ? 1 : 0) - (opts.pool === 3 ? 1 : 0);
    if (keys.length !== expected) fail(`${JSON.stringify(opts)} seed ${seed}: ${keys.length} items you need, expected ${expected}`);
    for (const key of hints.CAIN_GOSSIP_KEYS) {
      const text = lines[key];
      if (!text) { fail(`${key} missing for ${JSON.stringify(opts)} seed ${seed}`); continue; }
      for (const act of [1, 2, 3]) {
        const roman = { 1: 'Act I', 2: 'Act II', 3: 'Act III' }[act];
        const here = keys.filter(m => m.act === act);
        const want = `${words[here.length]} in ${roman}`;
        if (!new RegExp(`\\b${want}( \\(|,| and|\\.)`).test(text)) fail(`${key} seed ${seed} ${JSON.stringify(opts)}: no "${want}" in "${text}"`);
        // Pool 3 gives only the counts. Before it, each item is named inside its own act's parentheses.
        if (opts.pool === 3) {
          if (text.includes('(') || manifest.some(m => text.includes(m.itemName))) fail(`${key} seed ${seed}: names an item in "${text}"`);
          continue;
        }
        const group = here.length ? (text.split(`${want} (`)[1] ?? '').split(')')[0] : '';
        for (const m of here) if (!group.includes(m.itemName)) fail(`${key} seed ${seed}: ${m.itemName} not named under ${roman} in "${text}"`);
      }
      if (!text.toLowerCase().includes(`${words[expected]} `)) fail(`${key} seed ${seed}: total ${expected} missing in "${text}"`);
    }
    checked++;
  }
  const off = hints.dialogueStrings(null, samplePool);
  if (hints.CAIN_GOSSIP_KEYS.some(k => k in off)) fail('hints off but Cain gives counts');
  const sampleVo = JSON.parse(JSON.stringify(voBase));
  hints.applyDialogue(sampleVo, hints.dialogueStrings(sample.manifest, samplePool));
  console.log(`cain: per-act counts in all ${hints.CAIN_GOSSIP_KEYS.length} gossip lines for ${checked} shuffles across ${allCombos.length} setting combinations`);
  console.log('  e.g. ' + sampleVo.find(e => e.Key === 'CainGossip1').enUS);
  console.log('dialogue: NPC subtitles point at the shuffled acts, leading numbers kept');
}

// ── 4. placements from outside (Archipelago) ───────────────────────────────
{
  const opts = { startWithCube: false, bossLocations: true, openActs: [2, 3], pool: 2 };
  const good = fill.shuffleOpenActs(77, opts, modes);
  const placed = new Map(good.placements);
  const rebuilt = fill.shuffleFromPlacement(placed, opts, modes);
  if (JSON.stringify([...rebuilt.objectHandlers]) !== JSON.stringify([...good.objectHandlers])) fail('rebuilt placement gives other handlers');
  if (JSON.stringify(rebuilt.manifest) !== JSON.stringify(good.manifest)) fail('rebuilt placement gives another playthrough');
  const bad = (name, mutate, o = opts) => {
    const m = new Map(placed); mutate(m);
    if (fill.validatePlacement(m, o, modes) === null) fail(`placement accepted though ${name}`);
  };
  const where = code => [...placed].find(([, i]) => i === code)[0];
  bad('an item is missing', m => m.delete(where('qey')));
  bad('a spot is unknown', m => { const i = m.get(where('qey')); m.delete(where('qey')); m.set('nowhere', i); });
  bad('an item is unknown', m => m.set(where('qey'), 'zzz'));
  bad('the scroll is on a boss', m => { m.delete(where('bks')); m.set('andariel', 'bks'); m.delete(where('qey')); m.set('inifuss-tree', 'qey'); });
  bad('the Amulet left Act II', m => { const s = where('vip'); m.delete(s); m.set('lam-esen', 'vip'); });
  bad('a pool 2 item in pool 1', () => {}, { ...opts, pool: 1 });
  bad('the Cube is placed though the character starts with it', () => {}, { ...opts, startWithCube: true });
  // Unbeatable: the Inifuss scroll behind Tristram, its own gate.
  bad('the scroll is behind its own gate', m => { const s = where('bks'); const w = m.get('wirt'); m.set('wirt', 'bks'); if (w) m.set(s, w); else m.delete(s); });
  // Pool 3, every act closed: Tristram can shut, so a needed item there is refused.
  const closed = { ...opts, openActs: [], pool: 3 };
  const own = new Map(fill.shuffleOpenActs(77, closed, modes).placements);
  const from = [...own].find(([, i]) => i === 'qey')[0], had = own.get('wirt');
  own.delete(from); own.set('wirt', 'qey'); if (had) own.set(from, had);
  if (fill.beatable(own, closed)) fail('a needed item in a Tristram that can shut counts as beatable');
  console.log('placements: a world placement rebuilds the same mod; broken ones are refused');
}

fs.rmSync(out, { recursive: true, force: true });
console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
