/**
 * Bind Demon for monsters the mod copies.
 *
 * Whether Bind Demon can take a monster, and its chance, comes from monpet.txt, one row
 * per monstats Id (or superunique name). The enemy shuffle spawns new monstats rows
 * (d2rr_eN, copies of a donor such as fallen1) and the superunique auras copy the Council
 * row for Bremm Sparkfist (d2rr_aura_*). Those Ids have no monpet row, so the game could
 * not bind them: after the shuffle the only demons left to bind were the ones it never
 * replaces (Fallen Shamans, Stygian Hags and the like).
 *
 * Each copy gets the row of the monster it was copied from. Copies of monsters that have
 * no row (not demons) get none, as before.
 */

interface Table { headers: string[]; rows: string[][] }

export interface MonsterCopy { id: string; source: string }

/** Adds a monpet row per copy whose source has one. Returns how many were added. */
export function addMonsterCopyPetRows(monpet: Table, copies: readonly MonsterCopy[]): number {
  const mCol = monpet.headers.indexOf('monster');
  if (mCol === -1) throw new Error('monster pets: monpet.txt has no monster column');
  const indexCol = monpet.headers.indexOf('*index');
  const byMonster = new Map<string, string[]>();
  for (const row of monpet.rows) if (row[mCol] && !byMonster.has(row[mCol])) byMonster.set(row[mCol], row);

  let added = 0;
  for (const { id, source } of copies) {
    if (byMonster.has(id)) continue;
    const from = byMonster.get(source);
    if (!from) continue;
    const row = [...from];
    row[mCol] = id;
    if (indexCol !== -1) row[indexCol] = '';
    monpet.rows.push(row);
    byMonster.set(id, row);
    added++;
  }
  return added;
}
