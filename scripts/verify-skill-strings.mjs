// Skill text the mod rewrites (tab names, the "Usable while Shapeshifted" line, the item lines
// that name a tab) must change in every language the game ships, not only in English.
// Run: node --test scripts/verify-skill-strings.mjs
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

const OPTS = {
  classBuild: null, weeklyEnabled: false, weekNumber: 0, forgottenArts: false, enablePrereqs: true,
  playersEnabled: false, playersCount: 1, playersActs: [], startingTeleportStaff: true,
  teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: false,
  hirelingAura: true, disableChat: false, startingHoradricCube: false, xpMultiplier: 1,
  xpActs: [], xpDifficulties: [], raceMode: false, enemyShuffle: false,
  openActs: DEFAULT_OPEN_ACTS, mutationIds: [], customMutations: [],
  extras: { seasonal: false, anyClassItems: false },
};
const OTHERS = ['zhTW', 'deDE', 'esES', 'frFR', 'itIT', 'koKR', 'plPL', 'esMX', 'jaJP', 'ptBR', 'ruRU', 'zhCN'];
const EN_MARKER = '\n\nUsable while Shapeshifted';

const parse = text => JSON.parse(text.replace(/^\uFEFF/, ''));
const source = name => parse(fs.readFileSync(path.join(root, 'data', 'local', 'strings', name), 'utf8'));
const vanilla = source('skills.json');

async function build(seed, extra = {}) {
  const { zip, modName } = await generateMod(seed, { ...OPTS, ...extra });
  const mod = new AdmZip(zip);
  const strings = file => {
    const entry = mod.getEntry(`${modName}.mpq/data/local/lng/${file}`);
    assert.ok(entry, `${modName}: missing ${file}`);
    return parse(entry.getData().toString('utf8'));
  };
  return { modName, strings };
}

/** [vanilla entry, shipped entry] for each entry with any changed text. */
function changes(shipped) {
  assert.equal(shipped.length, vanilla.length, 'entries were added or removed');
  return vanilla.map((entry, i) => [entry, shipped[i]]).filter(([before, after]) => {
    assert.equal(after.Key, before.Key);
    assert.equal(after.id, before.id);
    assert.deepEqual(Object.keys(after), Object.keys(before), `${before.Key}: fields changed`);
    return JSON.stringify(before) !== JSON.stringify(after);
  });
}

for (const [label, seed, extra] of [
  ['default options', 26, {}],
  ['base game', 7, { baseGame: true }],
]) {
  test(`${label}: every changed skill string is changed in all languages`, async () => {
    const mod = await build(seed, extra);
    for (const file of ['strings/skills.json', 'strings-legacy/skills.json']) {
      const changed = changes(mod.strings(file));
      let tabs = 0, markers = 0;
      for (const [before, after] of changed) {
        for (const locale of ['enUS', ...OTHERS]) {
          assert.notEqual(after[locale], before[locale], `${file} ${before.Key}: ${locale} is still vanilla`);
        }
        const tab = before.Key.match(/^SkillCategory\w\w(\d)$/);
        if (tab) {
          tabs++;
          assert.equal(after.enUS, `Skill Tree ${tab[1]}`);
          for (const locale of OTHERS) assert.ok(after[locale].endsWith(` ${tab[1]}`), `${before.Key} ${locale}: wrong tab number`);
        } else {
          markers++;
          assert.equal(after.enUS, before.enUS + EN_MARKER, `${before.Key}: unexpected English text`);
          for (const locale of OTHERS) {
            assert.ok(after[locale].startsWith(`${before[locale]}\n\n`), `${before.Key} ${locale}: lost its own description`);
          }
        }
      }
      assert.equal(tabs, 24, `${file}: tab names`);
      assert.ok(markers > 0, `${file}: no shapeshift lines`);
    }
  });
}

test('Mystery Box still has the last word in every language', async () => {
  const shipped = (await build(99, { mutationIds: [12] })).strings('strings/skills.json');
  const hidden = shipped.filter(e => e.enUS === '???');
  assert.ok(hidden.length > 500, `only ${hidden.length} strings hidden`);
  for (const entry of hidden) {
    for (const locale of OTHERS) assert.equal(entry[locale], '???', `${entry.Key} ${locale}`);
  }
});

test('item lines name the same tab in every language', () => {
  const lines = source('item-modifiers.json').filter(e => /^StrSklTabItem\d+$/.test(e.Key));
  assert.equal(lines.length, 24);
  const wording = {};
  for (const line of lines) {
    const [, format, tab] = line.enUS.match(/^(%\+d|\+%d) to Skill Tree ([123])$/) ?? assert.fail(`${line.Key}: ${line.enUS}`);
    for (const locale of OTHERS) {
      // Without its format specifier the game shows unrelated dialogue instead (see e7dad2a).
      assert.equal(line[locale].split(format).length, 2, `${line.Key} ${locale}: needs exactly one ${format}`);
      const text = line[locale].replace(format, '#');
      assert.deepEqual(text.match(/\d/g), [tab], `${line.Key} ${locale}: ${text} should name tab ${tab}`);
      // One wording for all 24: a vanilla tree name left behind would differ.
      wording[locale] ??= text.replace(tab, 'N');
      assert.equal(text.replace(tab, 'N'), wording[locale], `${line.Key} ${locale}`);
    }
  }
});

test('translations only use characters the game already shows in that language', async () => {
  const { skillTreeLabel, appendShapeshiftMarker } = load('src/lib/randomizer/skill-strings.ts');
  const files = ['skills.json', 'item-names.json', 'monsters.json', 'quests.json', 'vo.json'].map(source);
  for (const locale of OTHERS) {
    const known = new Set(files.flatMap(f => f.map(e => e[locale]).join('')).join(''));
    const entry = { [locale]: '.' };
    appendShapeshiftMarker(entry);
    assert.notEqual(entry[locale], `.${EN_MARKER}`, `${locale}: no translation`);
    const lines = source('item-modifiers.json').filter(e => /^StrSklTabItem/.test(e.Key)).map(e => e[locale]).join('');
    const missing = [...new Set(skillTreeLabel(locale, 1) + entry[locale] + lines)].filter(c => !known.has(c));
    assert.deepEqual(missing, [], `${locale}: characters not in the game's own text`);
  }
});
