/**
 * Items for Open Acts starter saves (.d2s, D2R v105). A starter character's items live in
 * its save, so charstats starting items (such as Krampus Is Coming's Wrapped Present)
 * never reach it; they are written into the save here instead.
 *
 * Item layout, LSB-first bit stream, each item byte-aligned. Checked bit for bit against
 * every item in data/starter-saves (potions, scrolls, Cube, weapons, shields):
 *   32 flags (0x10 identified, 0x2000, 0x20000 starting item, 0x200000 simple, 0x800000)
 *    3 version (5) · 3 mode (0 stored) · 4 body location · 4 x · 4 y · 3 page (1 inventory)
 *      type code: 4 Huffman-coded characters (the code padded with spaces)
 *    3 socketed-item count (1 bit for simple items)
 *   extended items only:
 *   32 fingerprint · 7 item level · 4 quality · 1 multiple pictures (+3 picture)
 *    1 class-specific (+11) · quality data (unique: 12-bit unique id)
 *    1 realm data (0) · type data (defense, durability; none for charms)
 *    1 more bit (0 on every non-stackable item in the templates)
 *      properties: 9-bit stat id, Save Bits of (value + Save Add), ... then 0x1FF
 *
 * The unique id is the row's place in uniqueitems.txt not counting the "Expansion"
 * separator (the *ID column).
 */

/** D2R item-code Huffman table. */
const HUFFMAN: Record<string, string> = {
  ' ': '10', '0': '11111011', '1': '1111100', '2': '001100', '3': '1101101', '4': '11111010',
  '5': '00010110', '6': '1101111', '7': '01111', '8': '000100', '9': '01110',
  a: '11110', b: '0101', c: '01000', d: '110001', e: '110000', f: '010011', g: '11010',
  h: '00011', i: '1111110', j: '000101110', k: '010010', l: '11101', m: '01101', n: '001101',
  o: '1111111', p: '11001', q: '11011001', r: '11100', s: '0010', t: '01100', u: '00001',
  v: '1101110', w: '00000', x: '00111', y: '0001010', z: '11011000',
};

class BitWriter {
  private readonly bits: number[] = [];
  write(value: number, count: number): void {
    for (let i = 0; i < count; i++) this.bits.push(Math.floor(value / 2 ** i) % 2);
  }
  code(pattern: string): void {
    for (const ch of pattern) this.bits.push(ch === '1' ? 1 : 0);
  }
  bytes(): Buffer {
    const out = Buffer.alloc(Math.ceil(this.bits.length / 8));
    this.bits.forEach((b, i) => { if (b) out[i >> 3] |= 1 << (i & 7); });
    return out;
  }
}

export const QUALITY_NORMAL = 2;
export const QUALITY_UNIQUE = 7;
const PAGE_INVENTORY = 1;
const FLAGS_EXTENDED = 0x822010;

export interface SaveStat {
  /** itemstatcost.txt *ID. */
  id: number;
  /** Save Bits. */
  bits: number;
  /** Save Add. */
  add: number;
  value: number;
}

export interface SaveItem {
  /** Item code, up to 4 characters (e.g. 'cm1'). */
  code: string;
  /** 32-bit fingerprint, unique per item. */
  fingerprint: number;
  level: number;
  quality: typeof QUALITY_NORMAL | typeof QUALITY_UNIQUE;
  /** uniqueitems.txt *ID, for a unique. */
  uniqueId?: number;
  /** Inventory picture variant, for item types with several (charms, rings, jewels). */
  picture?: number;
  /** Inventory cell. */
  x: number;
  y: number;
  stats?: readonly SaveStat[];
}

/** One extended (non-simple) inventory item with no defense, durability or quantity. */
export function encodeSaveItem(item: SaveItem): Buffer {
  const w = new BitWriter();
  w.write(FLAGS_EXTENDED, 32);
  w.write(5, 3);            // item version
  w.write(0, 3);            // mode: stored
  w.write(0, 4);            // body location
  w.write(item.x, 4);
  w.write(item.y, 4);
  w.write(PAGE_INVENTORY, 3);
  const code = item.code.padEnd(4, ' ');
  if (code.length !== 4) throw new Error(`save item: bad code ${item.code}`);
  for (const ch of code) {
    const pattern = HUFFMAN[ch];
    if (!pattern) throw new Error(`save item: no Huffman code for '${ch}'`);
    w.code(pattern);
  }
  w.write(0, 3);            // items in sockets
  w.write(item.fingerprint >>> 0, 32);
  w.write(item.level, 7);
  w.write(item.quality, 4);
  if (item.picture !== undefined) { w.write(1, 1); w.write(item.picture, 3); } else w.write(0, 1);
  w.write(0, 1);            // class-specific
  if (item.quality === QUALITY_UNIQUE) {
    if (item.uniqueId === undefined || item.uniqueId < 0 || item.uniqueId >= 4096) throw new Error('save item: unique id out of range');
    w.write(item.uniqueId, 12);
  }
  w.write(0, 1);            // realm data
  w.write(0, 1);
  for (const s of item.stats ?? []) {
    const stored = s.value + s.add;
    if (stored < 0 || stored >= 2 ** s.bits) throw new Error(`save item: stat ${s.id} value ${s.value} does not fit`);
    w.write(s.id, 9);
    w.write(stored, s.bits);
  }
  w.write(0x1ff, 9);
  return w.bytes();
}

/**
 * Append items to the character's own item list, which starts at `list` ('JM' and a
 * count) and ends where the empty corpse list ('JM' 00 00) and the mercenary ('jf')
 * begin. The caller rewrites the file size and checksum afterwards.
 */
export function appendSaveItems(save: Buffer, list: number, items: readonly Buffer[]): Buffer {
  if (!items.length) return save;
  if (save.toString('latin1', list, list + 2) !== 'JM') throw new Error(`save item: no item list at ${list}`);
  const corpse = save.lastIndexOf(Buffer.from('JM\x00\x00jf', 'latin1'));
  if (corpse <= list) throw new Error('save item: corpse list not found');
  const count = save.readUInt16LE(list + 2);
  const out = Buffer.concat([save.subarray(0, corpse), ...items, save.subarray(corpse)]);
  out.writeUInt16LE(count + items.length, list + 2);
  return out;
}
