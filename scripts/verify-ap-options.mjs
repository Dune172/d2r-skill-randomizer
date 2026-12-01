/**
 * verify-ap-options.mjs — the options builder (Generate page, Archipelago tab) must offer exactly what
 * the apworld accepts.
 *
 * The page's option list (src/lib/archipelago/options.ts) is a hand-written mirror of
 * apworld/d2rr/options.py. If they drift, the builder hands players a YAML that
 * Archipelago rejects, or silently omits a new option. This reads the Python with its
 * own parser and compares every key, choice, range and default, and the versions the
 * page states against archipelago.json.
 *
 *   node scripts/verify-ap-options.mjs
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import ts from 'typescript';

const repoRoot = path.resolve(import.meta.dirname, '..');
const pyOptions = path.join(repoRoot, 'apworld', 'd2rr', 'options.py');

// Read options.py structurally. Importing it would need Archipelago installed.
const PY = String.raw`
import ast, json, sys
tree = ast.parse(open(sys.argv[1], encoding="utf-8").read())
classes, order = {}, []
for node in tree.body:
    if not isinstance(node, ast.ClassDef):
        continue
    attrs = {}
    for stmt in node.body:
        if isinstance(stmt, ast.Assign) and isinstance(stmt.value, ast.Constant):
            attrs[stmt.targets[0].id] = stmt.value.value
        elif isinstance(stmt, ast.Assign) and stmt.targets[0].id in ("special_range_names", "valid_keys"):
            attrs[stmt.targets[0].id] = ast.literal_eval(stmt.value)
        elif isinstance(stmt, ast.Assign) and isinstance(stmt.value, ast.Call):  # default = frozenset([...])
            attrs[stmt.targets[0].id] = ast.literal_eval(stmt.value.args[0])
    classes[node.name] = {"base": node.bases[0].id if node.bases else "", "attrs": attrs}
    if node.name == "D2RROptions":
        order = [(s.target.id, s.annotation.id) for s in node.body if isinstance(s, ast.AnnAssign)]
presets = {}
for node in tree.body:
    if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "OPTION_PRESETS":
        presets = ast.literal_eval(node.value)
out = []
for key, cls in order:
    info = classes[cls]
    a = info["attrs"]
    if info["base"] == "Choice":
        choices = sorted((v, k[len("option_"):]) for k, v in a.items() if k.startswith("option_"))
        names = [name for _, name in choices]
        out.append({"key": key, "type": "choice", "choices": names, "default": dict(choices)[a["default"]]})
    elif info["base"] in ("Range", "NamedRange"):
        named = a.get("special_range_names", {})
        default = next((n for n, v in named.items() if v == a["default"]), a["default"])
        out.append({"key": key, "type": "range", "min": a["range_start"], "max": a["range_end"],
                    "named": list(named), "default": default})
    elif info["base"] == "OptionSet":
        out.append({"key": key, "type": "set", "choices": a["valid_keys"], "default": a["default"]})
    elif info["base"] == "FreeText":
        out.append({"key": key, "type": "text", "default": a["default"]})
    else:  # Toggle, DeathLink
        out.append({"key": key, "type": "toggle", "default": bool(a.get("default", 0))})
print(json.dumps({"options": out, "presets": presets}))
`;

function python() {
  for (const c of ['python', 'py', 'python3']) {
    try { execFileSync(c, ['--version'], { stdio: 'ignore' }); return c; } catch { /* next */ }
  }
  throw new Error('no python interpreter found on PATH');
}

function loadTs(file) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function('module', 'exports', code)(mod, mod.exports);
  return mod.exports;
}

const pyDump = JSON.parse(execFileSync(python(), ['-c', PY, pyOptions], { encoding: 'utf8' }));
const fromPython = pyDump.options;
const page = loadTs(path.join(repoRoot, 'src', 'lib', 'archipelago', 'options.ts'));
const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'apworld', 'd2rr', 'archipelago.json'), 'utf8'));

const problems = [];
const pageByKey = new Map(page.AP_OPTIONS.map(o => [o.key, o]));
for (const py of fromPython) {
  const mine = pageByKey.get(py.key);
  if (!mine) { problems.push(`${py.key}: in the apworld, missing from the page`); continue; }
  pageByKey.delete(py.key);
  if (mine.type !== py.type) { problems.push(`${py.key}: ${py.type} in the apworld, ${mine.type} on the page`); continue; }
  if (py.type === 'choice' || py.type === 'set') {
    const choices = mine.choices.map(c => c.value);
    if (choices.join() !== py.choices.join()) problems.push(`${py.key}: choices [${py.choices}] vs [${choices}]`);
  }
  if (py.type === 'range' && (mine.min !== py.min || mine.max !== py.max)) {
    problems.push(`${py.key}: range ${py.min}-${py.max} vs ${mine.min}-${mine.max}`);
  }
  if (py.type === 'range' && py.named.join() !== (mine.named?.value ?? '')) {
    problems.push(`${py.key}: named values [${py.named}] vs [${mine.named?.value ?? ''}]`);
  }
  if (JSON.stringify(mine.default) !== JSON.stringify(py.default)) problems.push(`${py.key}: default ${py.default} vs ${mine.default}`);
}
for (const key of pageByKey.keys()) problems.push(`${key}: on the page, not in the apworld`);

// Presets: the same names, in the same order, setting the same values.
const pyPresets = Object.entries(pyDump.presets);
const pagePresets = page.AP_PRESETS.map(p => [p.name, p.values]);
if (JSON.stringify(pyPresets.map(([n]) => n)) !== JSON.stringify(pagePresets.map(([n]) => n))) {
  problems.push(`presets [${pyPresets.map(([n]) => n)}] vs [${pagePresets.map(([n]) => n)}]`);
} else {
  pyPresets.forEach(([name, values], i) => {
    const mine = pagePresets[i][1];
    const keys = new Set([...Object.keys(values), ...Object.keys(mine)]);
    for (const k of keys) {
      if (values[k] !== mine[k]) problems.push(`preset "${name}": ${k} is ${values[k]} in the apworld, ${mine[k]} on the page`);
    }
  });
}

// Random values must be what Archipelago's generator reads.
const randomYaml = page.buildApYaml('R', { ...page.defaultApOptions(), goal_boss: 'random', skill_points: 'random' });
if (!randomYaml.split('\n').includes('  goal_boss: random') ||
  !randomYaml.split('\n').includes('  skill_points: random-range-20-600')) {
  problems.push('random values are not written as random / random-range-<min>-<max>');
}

// Lists and text must be what Archipelago's generator reads.
const listYaml = page.buildApYaml('L', { ...page.defaultApOptions(), xp_acts: ['Act III', 'Act I'], xp_difficulties: [], starter_name: ' No ' });
for (const line of ['  xp_acts: ["Act I", "Act III"]', '  xp_difficulties: []', '  starter_name: "No"']) {
  if (!listYaml.split('\n').includes(line)) problems.push(`the YAML has no line "${line.trim()}"`);
}

if (page.AP_GAME_NAME !== manifest.game) problems.push(`game name "${manifest.game}" vs "${page.AP_GAME_NAME}"`);
if (page.AP_WORLD_VERSION !== manifest.world_version) problems.push(`world version ${manifest.world_version} vs ${page.AP_WORLD_VERSION}`);
if (page.AP_MINIMUM_ARCHIPELAGO !== manifest.minimum_ap_version) {
  problems.push(`minimum Archipelago ${manifest.minimum_ap_version} vs ${page.AP_MINIMUM_ARCHIPELAGO}`);
}

// The builder's output must be what Archipelago's generator reads.
const yaml = page.buildApYaml('  A name that is far too long!!  ', page.defaultApOptions());
const lines = yaml.trimEnd().split('\n');
if (lines[0] !== 'name: "A name that is f"' || lines[1] !== `game: ${manifest.game}` || lines[2] !== `${manifest.game}:`) {
  problems.push(`YAML header is wrong: ${JSON.stringify(lines.slice(0, 3))}`);
}
if (lines.length !== 3 + fromPython.length) problems.push(`YAML has ${lines.length - 3} options, the apworld ${fromPython.length}`);

if (problems.length) {
  console.error(`The page and the apworld disagree (${problems.length}):\n`);
  problems.forEach(p => console.error(`  - ${p}`));
  process.exit(1);
}
console.log(`The options builder matches the apworld: ${fromPython.length} options, world ${manifest.world_version}, Archipelago ${manifest.minimum_ap_version}+.`);
