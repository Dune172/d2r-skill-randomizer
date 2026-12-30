/**
 * The tracker's game link: watches D2R while you play and passes what happened to the
 * tracker page, which fills itself in. Read-only, offline games only, for this PC only.
 *
 *   node scripts/open-acts-spike/build-observe.mjs   once, to build the watcher (needs Go)
 *   node scripts/tracker-link.mjs [mod] [--site]
 *
 * Then open the tracker with &live=1 at the end of its address. Without a mod name it follows
 * whichever mod the game is running. --site also starts the local site (http://localhost:3210).
 * What the log means is scripts/lib/tracker-facts.mjs; only things already seen in play are
 * passed on. Logs stay in scripts/open-acts-spike/logs/play-<mod>.jsonl.
 */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';
import { factsFrom, readLog, readMod } from './lib/tracker-facts.mjs';
import { root } from './lib/load-ts.mjs';

const PORT = Number(process.env.LINK_PORT || 3211);
const MODS = path.join(process.env.D2R_DIR || 'C:\\Program Files (x86)\\Diablo II Resurrected', 'mods');
const PAGES = ['http://localhost:3210', 'http://127.0.0.1:3210'];
const OBSERVE = path.join(root, 'scripts', 'open-acts-spike', 'bin', 'observe.exe');
const LOGS = path.join(root, 'scripts', 'open-acts-spike', 'logs');
const args = process.argv.slice(2), wanted = args.find(a => !a.startsWith('-'));
const run = promisify(execFile), sleep = ms => new Promise(r => setTimeout(r, ms));
const logOf = mod => path.join(LOGS, `play-${mod}.jsonl`);

let mod = null, watcher = null;
function open(name) {
  if (mod?.name === name) return true;
  const dir = path.join(MODS, name);
  if (!/^[\w-]+$/.test(name) || !fs.existsSync(dir)) return false;
  mod = readMod(dir);
  console.log(`following ${name} (seed ${mod.seed})`);
  return true;
}
/** The -mod of the running game, '' when it can't be read, null when no game is running. */
async function running() {
  const { stdout } = await run('tasklist', ['/FI', 'IMAGENAME eq D2R.exe', '/NH', '/FO', 'CSV'], { windowsHide: true });
  if (!/D2R\.exe/i.test(stdout)) return null;
  const line = await run('powershell', ['-NoProfile', '-Command', "(Get-CimInstance Win32_Process -Filter \"Name='D2R.exe'\").CommandLine"], { windowsHide: true });
  return /-mod\s+"?([\w-]+)/i.exec(line.stdout)?.[1] ?? '';
}

http.createServer((req, res) => {
  // Half a second back, so an event is never passed on before the rest of its moment is logged.
  const now = Date.now() - 500;
  const facts = mod ? factsFrom(readLog(logOf(mod.name)), mod, now) : [];
  if (PAGES.includes(req.headers.origin)) res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ seed: mod?.seed ?? null, playing: !!watcher, facts }));
}).listen(PORT, '127.0.0.1', () => console.log(`game link on http://127.0.0.1:${PORT}`));

if (!fs.existsSync(OBSERVE)) throw new Error('Build the watcher first: node scripts/open-acts-spike/build-observe.mjs');
fs.mkdirSync(LOGS, { recursive: true });
if (wanted && !open(wanted)) throw new Error(`no mod ${wanted} in ${MODS}`);
if (args.includes('--site')) {
  const up = await fetch('http://localhost:3210/tracker').then(r => r.ok, () => false);
  if (up) console.log('the site is already running');
  else spawn(process.execPath, [path.join(root, 'scripts', 'dev-cold-cache.mjs'), '--webpack'], { stdio: 'inherit' });
}

for (let said = ''; ; await sleep(3000)) {
  const name = await running().catch(() => null);
  if (name === null) { said = ''; continue; }
  if ((wanted && name && name !== wanted) || !open(name || wanted || '')) {
    if (said !== name) console.log(name ? `the game is running ${name}, not a mod to follow` : 'the game is running without a mod');
    said = name;
    continue;
  }
  console.log('watching the game');
  watcher = spawn(OBSERVE, ['-watch', logOf(mod.name)], { stdio: 'ignore', windowsHide: true });
  const code = await new Promise(r => { watcher.once('exit', r); watcher.once('error', r); });
  watcher = null;
  console.log(code === 0 ? 'the game closed' : `the watcher stopped (${code}); trying again`);
}
