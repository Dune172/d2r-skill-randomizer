// TEST-ONLY: read and change the stats of a level-N .d2s (the 'gf' block: 9-bit stat id +
// value, ended by 0x1ff and padded to a byte), so a test character can survive Hell.
import { load } from '../lib/load-ts.mjs';
const { loadTxtFile } = load('src/lib/data-loader.ts');
const { d2sChecksum } = load('src/lib/randomizer/open-acts/starter-save.ts');

const isc = loadTxtFile('itemstatcost.txt');
const at = n => isc.headers.indexOf(n);
const byId = new Map(isc.rows.filter(r => Number(r[at('CSvBits')])).map(r => [Number(r[at('*ID')]), { name: r[0], bits: Number(r[at('CSvBits')]) }]));
const idOf = new Map([...byId].map(([id, s]) => [s.name, id]));

const section = buf => {
  const start = buf.indexOf('gf', 701, 'latin1');
  if (buf.readUInt32LE(4) !== 105 || start < 0) throw new Error('not a v105 save');
  return start + 2;
};
/** Stats by name, as stored (life, mana and stamina are in 1/256ths), and where the block ends. */
export function readStats(buf) {
  let bit = section(buf) * 8;
  const take = n => { let v = 0; for (let i = 0; i < n; i++, bit++) if (buf[bit >> 3] >> (bit & 7) & 1) v += 2 ** i; return v; };
  const stats = new Map();
  for (let id = take(9); id !== 0x1ff; id = take(9)) {
    if (!byId.has(id)) throw new Error(`unknown stat ${id}`);
    stats.set(byId.get(id).name, take(byId.get(id).bits));
  }
  return { stats, end: Math.ceil(bit / 8) };
}
/** A copy of the save with `changes` applied; everything outside the stats stays as it was. */
export function withStats(buf, changes) {
  const { stats, end } = readStats(buf), start = section(buf);
  if (buf.toString('latin1', end, end + 2) !== 'if') throw new Error('stats do not end at the skills');
  for (const [name, v] of Object.entries(changes)) stats.set(name, v);
  const bits = [];
  const put = (v, n) => { if (v >= 2 ** n) throw new Error(`${v} needs more than ${n} bits`); for (let i = 0; i < n; i++) bits.push(Math.floor(v / 2 ** i) % 2); };
  for (const id of [...stats.keys()].map(n => idOf.get(n)).sort((a, b) => a - b)) { put(id, 9); put(stats.get(byId.get(id).name), byId.get(id).bits); }
  put(0x1ff, 9);
  const block = Buffer.alloc(Math.ceil(bits.length / 8));
  bits.forEach((b, i) => { block[i >> 3] |= b << (i & 7); });
  const out = Buffer.concat([buf.subarray(0, start), block, buf.subarray(end)]);
  out[27] = stats.get('level');
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(d2sChecksum(out), 12);
  return out;
}
