/**
 * verify-ap-quest-shuffle.mjs — every quest-item placement the Archipelago world makes must
 * be one the site accepts.
 *
 * The world fills with its own port (apworld/d2rr/quest_shuffle.py) and sends the result
 * to /api/archipelago/mod, which refuses a placement src/lib/randomizer/open-acts/fill.ts's
 * validatePlacement rejects. A refused placement is a room whose mod cannot be built, so
 * this runs the Python fill over every setting (apworld/dev/questdump.py) and checks each
 * placement with the site's code: valid, beatable, and as interesting as the site's own.
 *
 *   node scripts/verify-ap-quest-shuffle.mjs [seeds-per-setting=200]
 *
 * Needs Python 3 on PATH (CI's agreement job has it), or a JSON file from questdump.py:
 *   node scripts/verify-ap-quest-shuffle.mjs --from placements.json
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';

const repo = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const fromIndex = process.argv.indexOf('--from');
const seeds = fromIndex < 0 ? Number(process.argv[2] ?? 200) : 0;

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ap-quest-'));
const src = path.join(repo, 'src', 'lib', 'randomizer', 'open-acts');
execFileSync(process.execPath, [require.resolve('typescript/bin/tsc', { paths: [repo] }),
  '--outDir', out, '--rootDir', path.join(repo, 'src'), '--module', 'commonjs', '--target', 'es2022',
  '--moduleResolution', 'node', '--strict', '--skipLibCheck', '--types', 'node',
  ...['pool.ts', 'fill.ts'].map(f => path.join(src, f))], { stdio: 'inherit' });
const pool = require(path.join(out, 'lib', 'randomizer', 'open-acts', 'pool.js'));
const fill = require(path.join(out, 'lib', 'randomizer', 'open-acts', 'fill.js'));

const objLines = fs.readFileSync(path.join(repo, 'data', 'txt', 'objects.txt'), 'latin1').split(/\r?\n/);
const oh = objLines[0].split('\t');
const modes = new Map();
for (const l of objLines.slice(1)) {
  const c = l.split('\t');
  if (c[oh.indexOf('Class')]) modes.set(c[oh.indexOf('Class')], c[oh.indexOf('Mode1')] === '1');
}

const python = process.platform === 'win32' ? 'python' : 'python3';
const text = fromIndex >= 0
  ? fs.readFileSync(process.argv[fromIndex + 1], 'utf8')
  : execFileSync(python, [path.join(repo, 'apworld', 'dev', 'questdump.py'), String(seeds)],
    { encoding: 'utf8', maxBuffer: 256 << 20, cwd: path.join(repo, 'apworld', 'dev') });
const dumps = JSON.parse(text);

let failures = 0;
const fail = msg => { failures++; if (failures <= 20) console.log(`FAIL ${msg}`); };
const spread = new Map();
for (const { opts, placements } of dumps) {
  const placed = new Map(Object.entries(placements));
  const problem = fill.validatePlacement(placed, opts, modes);
  if (problem) { fail(`${JSON.stringify(opts)}: ${problem} — ${JSON.stringify(placements)}`); continue; }
  if (!fill.interesting(placed, opts)) fail(`${JSON.stringify(opts)}: not interesting — ${JSON.stringify(placements)}`);
  const key = JSON.stringify(opts);
  if (!spread.has(key)) spread.set(key, new Map());
  for (const [spot, item] of placed) {
    const spots = spread.get(key).get(item) ?? new Set();
    spots.add(spot);
    spread.get(key).set(item, spots);
  }
}
// The fill really shuffles: with enough seeds every item turns up in several spots
// (the Amulet has three in Act II).
for (const [key, items] of spread) {
  const opts = JSON.parse(key);
  for (const code of new Set([...pool.keyItems(opts), ...pool.fillerItems(opts), ...(fill.scrollPinned(opts) ? ['bks'] : [])])) {
    const n = items.get(code)?.size ?? 0;
    // With every act closed the Scroll stays on its tree (fill.scrollPinned), on purpose.
    if (code === 'bks' && fill.scrollPinned(opts)) {
      if (n !== 1 || !items.get(code).has('inifuss-tree')) fail(`${key}: the Scroll left its tree with every act closed`);
      continue;
    }
    if (dumps.length >= 1000 && n < 2) fail(`${key}: ${code} only ever lands in ${n} spot(s)`);
  }
}

fs.rmSync(out, { recursive: true, force: true });
console.log(`${dumps.length} world placements across ${spread.size} settings checked with the site's validatePlacement`);
console.log(failures ? `${failures} FAILURES` : 'ALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
