/**
 * verify-ctc-castable.mjs
 *
 * End-to-end check that the post-shuffle item-skills remap (in
 * src/lib/randomizer/item-skills-writer.ts) never lands on a passive
 * (passive=1) or aura (aura=1) skill.
 *
 * and that a vanilla proc keeps the skill it has in the base game, however strong. Only a
 * proc whose skill's row was replaced by an aura, passive or buff in this mod (all of Race
 * Mode's Prayer filler) may name another one. "+N to skill" lines may name passives and auras, as in vanilla.
 *
 * For each of several seeds:
 *   1. POST /api/randomize and GET /api/download
 *   2. Parse the generated skills.txt, uniqueitems.txt, magicprefix.txt, magicsuffix.txt
 *   3. For every CTC slot in those item files, resolve the target skill row
 *      and assert passive=0 AND aura=0, and the base game's own skill where that still casts
 *
 * Run with: node scripts/verify-ctc-castable.mjs [baseUrl]
 *   (dev server must already be running: `npm run dev`)
 */
import AdmZip from 'adm-zip';
import fs from 'fs';
import path from 'path';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const SEEDS = [1, 1337, Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000)) * 31337];

function parseTxt(content) {
  const lines = content.replace(/^﻿/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const headers = lines[0].split('\t');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '') continue;
    rows.push(lines[i].split('\t'));
  }
  return { headers, rows };
}

const vanilla = name => parseTxt(fs.readFileSync(path.join(process.cwd(), 'data', 'txt', name), 'utf-8'));
const SKILLS_WAS = vanilla('skills.txt');
const VANILLA_SKILLS = SKILLS_WAS.rows.map(r => r[0]);
// What tells a replaced row from the skill's own.
const MECHANICS = ['srvdofunc', 'srvmissile', 'summon', 'passivestate', 'aurastate'];

async function generateZip(seed) {
  const r = await fetch(`${BASE}/api/randomize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ seed, playtest: true }), // kept procs are for playtesters, for now
  });
  if (!r.ok) throw new Error(`randomize ${seed}: ${r.status} ${await r.text()}`);
  const dl = await fetch(`${BASE}/api/download?seed=${seed}&playtest=1`);
  if (!dl.ok) throw new Error(`download ${seed}: ${dl.status} ${await dl.text()}`);
  return new AdmZip(Buffer.from(await dl.arrayBuffer()));
}

function readTxt(zip, suffix) {
  const e = zip.getEntries().find(x => x.entryName.endsWith(suffix));
  return e ? parseTxt(e.getData().toString('utf-8')) : null;
}

function buildSkillIndex(skills) {
  // Numeric skill references in item txt files (par* / mod*param) point at
  // the ROW INDEX in skills.txt, not the *Id column. Build byRowIndex from
  // row position; build byName for string refs in custom uniques.
  const nameCol = 0;
  const passCol = skills.headers.indexOf('passive');
  const auraCol = skills.headers.indexOf('aura');
  const idCol = skills.headers.indexOf('*Id');
  if (passCol < 0 || auraCol < 0) {
    throw new Error(`skills.txt missing column: passive=${passCol} aura=${auraCol}`);
  }
  const byRowIndex = new Map();
  const byName = new Map();
  for (let i = 0; i < skills.rows.length; i++) {
    const r = skills.rows[i];
    const name = r[nameCol];
    const idVal = idCol >= 0 ? parseInt(r[idCol], 10) : NaN;
    const passive = r[passCol] === '1';
    const aura = r[auraCol] === '1';
    const was = SKILLS_WAS.rows[VANILLA_SKILLS.indexOf(name)];
    const replaced = !!was && MECHANICS.some(c => r[skills.headers.indexOf(c)] !== was[SKILLS_WAS.headers.indexOf(c)]);
    const buff = !!r[skills.headers.indexOf('aurastate')];
    const entry = { rowIndex: i, id: idVal, name, passive, aura, buff, replaced };
    byRowIndex.set(i, entry);
    if (name) byName.set(name, entry);
  }
  return { byRowIndex, byName };
}

function checkSlot(target, kind, label, par, vanillaPar, ctx, failures) {
  if (par === undefined || par === '' || par == null) return;
  const s = par.trim();
  if (!s) return;
  const numId = parseInt(s, 10);
  let entry = !isNaN(numId) ? ctx.byRowIndex.get(numId) : null;
  if (!entry) entry = ctx.byName.get(s);
  if (!entry) {
    // Unresolvable reference — flag separately, not a passive/aura bug
    failures.push({ kind, label, par: s, reason: 'unresolved-skill-reference' });
    return;
  }
  // Granters can legitimately point at passives in vanilla — don't flag.
  // (`target` here is the prop/mod code: 'skill', 'oskill', 'gethit-skill', …)
  if (GRANTER_CODES.has(target)) return;
  if (entry.passive || entry.aura) {
    failures.push({
      kind, label, par: s,
      reason: entry.passive ? 'passive' : 'aura',
      skillId: entry.id, skillName: entry.name, rowIndex: entry.rowIndex,
    });
    return;
  }
  const own = /^\d+$/.test(vanillaPar.trim()) ? VANILLA_SKILLS[Number(vanillaPar)] : vanillaPar.trim();
  const ownRow = ctx.byName.get(own);
  if (entry.name !== own && !(ownRow?.replaced && (ownRow.passive || ownRow.buff))) {
    failures.push({ kind, label, par: s, reason: 'changed', skillName: entry.name, own });
  }
}

// Proc codes — the destination MUST be castable (passive/aura silently fails).
const PROC_CODES = new Set([
  'charged',
  'hit-skill', 'hit-skill-noc',
  'att-skill', 'att-skill-noc',
  'gethit-skill', 'gethit-skill-noc',
  'kill-skill', 'kill-skill-noc',
  'death-skill', 'death-skill-noc',
  'levelup-skill', 'levelup-skill-noc',
]);

// Granter codes — vanilla legitimately points these at passives ("+N to
// Warmth"). We don't flag them as bugs, but we do remap their row index for
// identity preservation.
const GRANTER_CODES = new Set(['skill', 'oskill']);

const SKILL_REF_CODES = new Set([...PROC_CODES, ...GRANTER_CODES]);

function checkUniqueItems(unique, ctx, failures) {
  if (!unique) return 0;
  const codeCol = unique.headers.indexOf('code');
  const was = vanilla('uniqueitems.txt');
  if (was.rows.length !== unique.rows.length) throw new Error('uniqueitems.txt: rows added or removed');
  let checked = 0;
  for (const [n, r] of unique.rows.entries()) {
    const itemCode = (r[codeCol] ?? '').trim();
    if (!itemCode) continue;
    for (let slot = 1; slot <= 12; slot++) {
      const propCol = unique.headers.indexOf(`prop${slot}`);
      const parCol = unique.headers.indexOf(`par${slot}`);
      if (propCol < 0 || parCol < 0) continue;
      const prop = r[propCol];
      if (!SKILL_REF_CODES.has(prop)) continue;
      checked++;
      checkSlot(prop, 'unique', `${r[0]}/${itemCode}/prop${slot}=${prop}`, r[parCol], was.rows[n][was.headers.indexOf(`par${slot}`)] ?? '', ctx, failures);
    }
  }
  return checked;
}

function checkAffixes(affix, label, ctx, failures) {
  if (!affix) return 0;
  const was = vanilla(`${label}.txt`);
  if (was.rows.length !== affix.rows.length) throw new Error(`${label}.txt: rows added or removed`);
  let checked = 0;
  for (const [n, r] of affix.rows.entries()) {
    for (let slot = 1; slot <= 3; slot++) {
      const codeCol = affix.headers.indexOf(`mod${slot}code`);
      const paramCol = affix.headers.indexOf(`mod${slot}param`);
      if (codeCol < 0 || paramCol < 0) continue;
      const code = r[codeCol];
      if (!SKILL_REF_CODES.has(code)) continue;
      checked++;
      checkSlot(code, label, `${r[0]}/mod${slot}code=${code}`, r[paramCol], was.rows[n][was.headers.indexOf(`mod${slot}param`)] ?? '', ctx, failures);
    }
  }
  return checked;
}

(async function main() {
  let totalFail = 0;
  for (const seed of SEEDS) {
    console.log(`\n=== seed ${seed} ===`);
    const zip = await generateZip(seed);
    const skills = readTxt(zip, 'skills.txt');
    const unique = readTxt(zip, 'uniqueitems.txt');
    const prefix = readTxt(zip, 'magicprefix.txt');
    const suffix = readTxt(zip, 'magicsuffix.txt');
    if (!skills) { console.log('skills.txt missing — skip'); continue; }
    const ctx = buildSkillIndex(skills);

    const failures = [];
    const u = checkUniqueItems(unique, ctx, failures);
    const p = checkAffixes(prefix, 'magicprefix', ctx, failures);
    const s = checkAffixes(suffix, 'magicsuffix', ctx, failures);
    console.log(`  CTC slots checked: unique=${u} prefix=${p} suffix=${s}`);

    const passAura = failures.filter(f => f.reason === 'passive' || f.reason === 'aura');
    const changed = failures.filter(f => f.reason === 'changed');
    const unresolved = failures.filter(f => f.reason === 'unresolved-skill-reference');
    if (passAura.length === 0 && changed.length === 0) {
      console.log(`  PASS — no passive/aura targets, vanilla procs keep their skill`);
    } else {
      if (passAura.length > 0) {
        console.log(`  FAIL — ${passAura.length} passive/aura target(s):`);
        for (const f of passAura.slice(0, 10)) {
          console.log(`    [${f.kind}] ${f.label} par=${f.par} → ${f.reason} (id=${f.skillId} name=${f.skillName})`);
        }
        if (passAura.length > 10) console.log(`    … +${passAura.length - 10} more`);
      }
      if (changed.length > 0) {
        console.log(`  FAIL — ${changed.length} proc(s) changed though the vanilla skill still casts:`);
        for (const f of changed.slice(0, 10)) console.log(`    [${f.kind}] ${f.label}: ${f.own} → ${f.skillName}`);
        if (changed.length > 10) console.log(`    … +${changed.length - 10} more`);
      }
      totalFail += passAura.length + changed.length;
    }
    if (unresolved.length > 0) {
      console.log(`  NOTE — ${unresolved.length} unresolved skill reference(s) (not necessarily a bug; could be a vanilla string ref to an out-of-class skill):`);
      for (const f of unresolved.slice(0, 5)) {
        console.log(`    [${f.kind}] ${f.label} par=${f.par}`);
      }
    }
  }
  console.log(`\n=== TOTAL: ${totalFail === 0 ? 'PASS' : `FAIL (${totalFail})`} ===`);
  process.exit(totalFail === 0 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
