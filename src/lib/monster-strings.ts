import fs from 'fs';
import path from 'path';

const LOCALES = ['enUS', 'zhTW', 'deDE', 'esES', 'frFR', 'itIT', 'koKR', 'plPL', 'esMX', 'jaJP', 'ptBR', 'ruRU', 'zhCN'];

/**
 * The monster string table with names added, in English for every language (UTF-8 BOM and
 * CRLF, like the game's). `existing` is a table another feature already built.
 * String IDs are global across every string file: Forgotten Arts has 40000–41999, Krampus
 * 42000–42001, Soulmates 42010 up, Love Hurts' items 42020 up, the
 * hidden door text 42030.
 */
export function addMonsterStrings(names: readonly { id: number; key: string; name: string }[], existing?: string): string {
  const raw = existing ?? fs.readFileSync(path.join(process.cwd(), 'data', 'local', 'strings', 'monsters.json'), 'utf8');
  const table = JSON.parse(raw.replace(/^\uFEFF/, '')) as Record<string, unknown>[];
  for (const n of names) table.push({ id: n.id, Key: n.key, ...Object.fromEntries(LOCALES.map(l => [l, n.name])) });
  return '\uFEFF' + JSON.stringify(table, null, 2).replace(/\n/g, '\r\n');
}
