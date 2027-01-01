/**
 * The Gift Pool: an item type above weapons, armor, rings and amulets, so a cube recipe's
 * `"gift,uni"` output can be any of them. Used by Krampus Is Coming's Wrapped Present and
 * Heartbreaker's Box of Chocolates (never in the same mod).
 */
type Table = { headers: string[]; rows: string[][] };

export const GIFT_TYPE = 'gift';
/** Item types made children of it. */
export const GIFT_PARENTS = ['weap', 'armo', 'ring', 'amul'];

export function addGiftPool(itemtypes: Table, who: string): void {
  const tcol = (name: string) => { const i = itemtypes.headers.indexOf(name); if (i === -1) throw new Error(`${who}: itemtypes.txt has no ${name} column`); return i; };
  if (itemtypes.rows.some(r => r[tcol('Code')] === GIFT_TYPE)) throw new Error(`${who}: the Gift Pool type is already there`);
  const type = itemtypes.headers.map(() => '');
  type[tcol('ItemType')] = 'Gift Pool';
  type[tcol('Code')] = GIFT_TYPE;
  // A grouping type only: no treasure classes of its own (TreasureClass 0), never a base.
  for (const [col, v] of [['Repair', '0'], ['Body', '0'], ['Throwable', '0'], ['Reload', '0'], ['ReEquip', '0'],
    ['AutoStack', '0'], ['Rare', '1'], ['Normal', '0'], ['Beltable', '0'], ['TreasureClass', '0'], ['Rarity', '3'], ['VarInvGfx', '0']] as const) {
    if (itemtypes.headers.includes(col)) type[tcol(col)] = v;
  }
  if (itemtypes.headers.includes('*eol')) type[tcol('*eol')] = '0';
  itemtypes.rows.push(type);
  for (const code of GIFT_PARENTS) {
    const row = itemtypes.rows.find(r => r[tcol('Code')] === code);
    if (!row) throw new Error(`${who}: item type ${code} not found`);
    const free = ['Equiv1', 'Equiv2'].find(c => !row[tcol(c)]);
    if (!free) throw new Error(`${who}: item type ${code} has no free Equiv slot`);
    row[tcol(free)] = GIFT_TYPE;
  }
}
