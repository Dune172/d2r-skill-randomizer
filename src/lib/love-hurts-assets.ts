/**
 * Strings and HD art for February 2027's Lovestruck and Heartbreaker mutations.
 * The art is drawn by scripts/build-love-hurts-art.mjs into data/love-hurts.
 */
import fs from 'fs';
import path from 'path';
import { RING_NAME, RING_SKILL_SOURCE } from '@/lib/randomizer/mutations/lovestruck';
import { BOX_CODE, BOX_HINT_KEY, BOX_NAME_KEY, HEART_HINT_KEY } from '@/lib/randomizer/mutations/heartbreaker';
import { buildGlobalSkillIcons } from '@/lib/sprites/global-skill-icons';

const DATA_DIR = path.join(process.cwd(), 'data');
const ART_DIR = path.join(DATA_DIR, 'love-hurts');
const LOCALES = ['enUS', 'zhTW', 'deDE', 'esES', 'frFR', 'itIT', 'koKR', 'plPL', 'esMX', 'jaJP', 'ptBR', 'ruRU', 'zhCN'];
const readJson = <T>(...file: string[]) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, ...file), 'utf8').replace(/^\uFEFF/, '')) as T;

/** String ids are global across files. 42000–42019 are Krampus's and Soulmates'. */
export const LOVESTRUCK_STRINGS: readonly [number, string, string][] = [
  [42020, RING_NAME, RING_NAME],
];
export const HEARTBREAKER_STRINGS: readonly [number, string, string][] = [
  [42021, BOX_NAME_KEY, 'Box of Chocolates'],
  [42022, HEART_HINT_KEY, 'Cube three for a Box of Chocolates'],
  [42023, BOX_HINT_KEY, "Cube it to see what's inside"],
];

/** The item-name strings (the game's full table, or `existing`) with these added. */
export function itemNamesWith(strings: readonly [number, string, string][], existing?: string): string {
  const source = existing ?? fs.readFileSync(path.join(DATA_DIR, 'local', 'strings', 'item-names.json'), 'utf8');
  const names = JSON.parse(source.replace(/^\uFEFF/, '')) as { id: number; Key: string }[];
  for (const [id, Key, text] of strings) names.push({ id, Key, ...Object.fromEntries(LOCALES.map(l => [l, text])) });
  return '\uFEFF' + JSON.stringify(names, null, 2).replace(/\n/g, '\r\n');
}

/** The shared (class-less) skill icon sheets with Attract's icon added, for the ring's copy of it. */
export async function ringSkillIcons(): Promise<{ files: Map<string, Buffer>; iconCel: number }> {
  const { files, iconCels } = await buildGlobalSkillIcons([{ skill: RING_SKILL_SOURCE, charclass: 'nec', iconCel: 40 }]);
  return { files, iconCel: iconCels.get(RING_SKILL_SOURCE)! };
}

/** hd/items/uniques.json with the Promise Ring drawn as an ordinary ring. */
export function uniqueGraphicsWithRing(): string {
  const uniques = readJson<Record<string, unknown>[]>('hd', 'items', 'uniques.json');
  uniques.push({ promise_ring: { normal: 'ring/ring', uber: 'ring/ring', ultra: 'ring/ring' } });
  return JSON.stringify(uniques, null, 2);
}

const BOX_ALIAS = 'body_part/chocolate_box';

/** hd/items/items.json with the Box of Chocolates. */
export function itemGraphicsWithBox(): string {
  const items = readJson<Record<string, unknown>[]>('hd', 'items', 'items.json');
  items.push({ [BOX_CODE]: { asset: BOX_ALIAS } });
  return JSON.stringify(items, null, 2);
}

/** The box's inventory sprites, and a ground unit (the Identify scroll's model, as the Wrapped Present uses). */
export function boxAssetFiles(): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  for (const suffix of ['.sprite', '.lowend.sprite']) {
    files.set(`hd/global/ui/items/misc/${BOX_ALIAS}${suffix}`, fs.readFileSync(path.join(ART_DIR, `box${suffix}`)));
  }
  const unit = readJson<{ name: string }>('sprites', 'forgotten-arts-items', 'scroll.json');
  unit.name = 'chocolate_box';
  files.set(`hd/items/misc/${BOX_ALIAS}.json`, Buffer.from(JSON.stringify(unit)));
  return files;
}
