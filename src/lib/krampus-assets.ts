/**
 * HD files for the Krampus Is Coming mutation (built offline by
 * scripts/build-krampus-assets.mjs; see docs/krampus.md).
 *
 * d2rr_krampus.json embeds a copy of the vanilla goatman1.json, so it is shipped only
 * while data/dataversionbuild.txt matches the build it was made from. After a game
 * patch Krampus keeps working with the plain goatman model and the server logs a
 * [krampus] warning until the unit is rebuilt.
 */
import fs from 'fs';
import path from 'path';
import { KRAMPUS_IDS, PRESENT_NAME, PRESENT_HINT_KEY } from '@/lib/randomizer/mutations/krampus';

const DATA_DIR = path.join(process.cwd(), 'data');
const KRAMPUS_TOKEN = 'd2rr_krampus';

let cached: Map<string, Buffer> | null | undefined;

/** Files to add under the mod's data/ folder, or null when the unit is stale. */
export function krampusAssetFiles(): Map<string, Buffer> | null {
  if (cached !== undefined) return cached;
  const dir = path.join(DATA_DIR, 'krampus');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as { dataVersionBuild: string };
  const build = fs.readFileSync(path.join(DATA_DIR, 'dataversionbuild.txt'), 'utf8').trim();
  if (manifest.dataVersionBuild !== build) {
    console.warn(`[krampus] unit built for ${manifest.dataVersionBuild}, game data is ${build}: shipping the plain goatman model`);
    cached = null;
    return cached;
  }
  const assets = path.join(dir, 'assets');
  const unit = fs.readFileSync(path.join(dir, `${KRAMPUS_TOKEN}.json`));
  cached = new Map([
    // The game picks the folder by monster type (seen in game: a town NPC mapped to a
    // token found only under enemy/ was invisible). Krampus is an ordinary monster
    // like the goatman, so enemy/ is the one used; npc/ is a cheap safety copy.
    [`hd/character/enemy/${KRAMPUS_TOKEN}.json`, unit],
    [`hd/character/npc/${KRAMPUS_TOKEN}.json`, unit],
    // The sack of presents (scripts/build-krampus-sack.mjs), attached to his neck bone,
    // in an unused vanilla test model slot.
    ['hd/d2rr/krampus/krampus_sack.json', fs.readFileSync(path.join(dir, 'krampus_sack.json'))],
    // His own colour table: frost-white (scripts/build-krampus-assets.mjs).
    ['hd/d2rr/krampus/d2rr_krampus_variant.json', fs.readFileSync(path.join(dir, 'd2rr_krampus_variant.json'))],
    // The superunique colour table with his frost-white entry (KRAMPUS_UTRANS).
    ['hd/global/palette/randtransforms.json', fs.readFileSync(path.join(dir, 'randtransforms.json'))],
    ['hd/bvt/models/skin_sphere_lod0.model', fs.readFileSync(path.join(assets, 'sack_lod0.model'))],
    ['hd/d2rr/krampus/sack_alb.texture', fs.readFileSync(path.join(assets, 'sack_alb.texture'))],
    ['hd/d2rr/krampus/sack_orm.texture', fs.readFileSync(path.join(assets, 'sack_orm.texture'))],
  ]);
  return cached;
}

/** Point the Krampus rows at the Krampus unit, when it ships. */
export function useKrampusUnit(graphics: Record<string, string>): boolean {
  if (!krampusAssetFiles()) return false;
  for (const id of KRAMPUS_IDS) graphics[id] = KRAMPUS_TOKEN;
  return true;
}

const LOCALES = ['enUS', 'zhTW', 'deDE', 'esES', 'frFR', 'itIT', 'koKR', 'plPL', 'esMX', 'jaJP', 'ptBR', 'ruRU', 'zhCN'];
const asStrings = (entries: unknown[]) => '\uFEFF' + JSON.stringify(entries, null, 2).replace(/\n/g, '\r\n');

/** HD unique-art alias of the Wrapped Present: hd/global/ui/items/misc/<alias>.sprite. */
const PRESENT_ALIAS = 'charm/wrapped_present';
/** uniques.json key: the uniqueitems index, lower case, spaces to underscores. */
const PRESENT_KEY = PRESENT_NAME.toLowerCase().replace(/[^a-z0-9]+/g, '_');
/** Shown in the present's tooltip. */
export const PRESENT_HINT_TEXT = 'Cube it to open for a surprise!';

/**
 * The Wrapped Present's HD art: its inventory sprite (scripts/build-krampus-sack.mjs)
 * under the charm alias plus the numbered variants D2R can ask for on charms, and a
 * ground unit (the Identify scroll's model, as Forgotten Arts does).
 */
export function presentAssetFiles(): Map<string, Buffer> {
  const assets = path.join(DATA_DIR, 'krampus', 'assets');
  const files = new Map<string, Buffer>();
  for (const variant of ['', '1', '2', '3']) {
    for (const suffix of ['.sprite', '.lowend.sprite']) {
      files.set(`hd/global/ui/items/misc/${PRESENT_ALIAS}${variant}${suffix}`, fs.readFileSync(path.join(assets, `present${suffix}`)));
    }
  }
  const unit = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'sprites', 'forgotten-arts-items', 'scroll.json'), 'utf8'));
  unit.name = PRESENT_KEY;
  files.set(`hd/items/misc/${PRESENT_ALIAS}.json`, Buffer.from(JSON.stringify(unit)));
  return files;
}

/** The item-name strings (the game's full table, or `existing`) with the Wrapped Present added. */
export function itemNamesWithPresent(existing?: string): string {
  const source = existing ?? fs.readFileSync(path.join(DATA_DIR, 'local', 'strings', 'item-names.json'), 'utf8');
  const names = JSON.parse(source.replace(/^\uFEFF/, '')) as { id: number; Key: string }[];
  // 42000–42001 are Krampus's monster names; string IDs are global across files.
  names.push({ id: 42002, Key: PRESENT_NAME, ...Object.fromEntries(LOCALES.map(l => [l, PRESENT_NAME])) });
  // The tooltip line (the present's text-only stat, src/lib/randomizer/mutations/krampus.ts).
  names.push({ id: 42003, Key: PRESENT_HINT_KEY, ...Object.fromEntries(LOCALES.map(l => [l, PRESENT_HINT_TEXT])) });
  return asStrings(names);
}

/** hd/items/uniques.json with the Wrapped Present pointed at its own art. */
export function uniqueGraphicsWithPresent(): string {
  const uniques = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'hd', 'items', 'uniques.json'), 'utf8').replace(/^\uFEFF/, '')) as Record<string, unknown>[];
  uniques.push({ [PRESENT_KEY]: { normal: PRESENT_ALIAS, uber: PRESENT_ALIAS, ultra: PRESENT_ALIAS } });
  return JSON.stringify(uniques, null, 2);
}

/** The monster string table with "Krampus" and "Krampus's Helper" added (UTF-8 BOM and CRLF, like the game's). */
export function monsterStringsWithKrampus(nameKey: string, helperKey: string): string {
  const file = path.join(DATA_DIR, 'local', 'strings', 'monsters.json');
  const names = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')) as { id: number; Key: string }[];
  const locales = ['enUS', 'zhTW', 'deDE', 'esES', 'frFR', 'itIT', 'koKR', 'plPL', 'esMX', 'jaJP', 'ptBR', 'ruRU', 'zhCN'];
  // String IDs are global across every string file. 40000–41999 belong to Forgotten
  // Arts (item-names.json); the extracted catalogue has nothing between 28102 and 251779.
  names.push({ id: 42000, Key: nameKey, ...Object.fromEntries(locales.map(l => [l, 'Krampus'])) });
  names.push({ id: 42001, Key: helperKey, ...Object.fromEntries(locales.map(l => [l, 'Krampus\'s Helper'])) });
  return '﻿' + JSON.stringify(names, null, 2).replace(/\n/g, '\r\n');
}
