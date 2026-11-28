// Granny 2 (.gr2 / D2R .model) reader and writer (offline tooling).
//
// Reads 64-bit little-endian GR2 v7 files, compressed (BitKnit2, as D2R ships
// them) or not, and writes them back uncompressed. Each section is kept as its
// own buffer; a pointer is an address `sec * 2^24 + offset`, resolved through
// the section's relocation table. Data can be appended to a section and
// pointers re-aimed at it, so arrays can grow and strings can change length
// without re-laying out the file. Format per lslib's GR2 reader and
// scripts/lib/gr2dump.py.
import { crc32 } from 'zlib';
import { bitknit2Decode } from './bitknit2.mjs';

const MAGIC = Buffer.from('E59B495E6F631F141E13EBA990BEEDC4', 'hex');
const SEC = 0x1000000;
export const T = {
  END: 0, INLINE: 1, REF: 2, REFARRAY: 3, ARRAYREFS: 4, VARREF: 5, REFVARARRAY: 7, STRING: 8, TRANSFORM: 9,
  REAL32: 10, INT8: 11, UINT8: 12, BINORMINT8: 13, NORMUINT8: 14, INT16: 15, UINT16: 16, BINORMINT16: 17,
  NORMUINT16: 18, INT32: 19, UINT32: 20, REAL16: 21, EMPTYREF: 22,
};
const FIXED = {
  [T.REF]: 8, [T.REFARRAY]: 12, [T.ARRAYREFS]: 12, [T.VARREF]: 16, [T.REFVARARRAY]: 20, [T.STRING]: 8,
  [T.TRANSFORM]: 68, [T.EMPTYREF]: 8, [T.REAL32]: 4, [T.INT8]: 1, [T.UINT8]: 1, [T.BINORMINT8]: 1,
  [T.NORMUINT8]: 1, [T.INT16]: 2, [T.UINT16]: 2, [T.BINORMINT16]: 2, [T.NORMUINT16]: 2, [T.INT32]: 4,
  [T.UINT32]: 4, [T.REAL16]: 2,
};

export class Gr2 {
  constructor(file) {
    if (!file.subarray(0, 16).equals(MAGIC)) throw new Error('not a little-endian 64-bit GR2');
    this.headerSize = file.readUInt32LE(16);
    this.header = Buffer.from(file.subarray(0, this.headerSize));
    const info = 32;
    if (file.readUInt32LE(info) !== 7) throw new Error('GR2 version is not 7');
    const secOff = info + file.readUInt32LE(info + 12), n = file.readUInt32LE(info + 16);
    this.secTable = secOff;
    this.sections = [];
    for (let i = 0; i < n; i++) {
      const h = Array.from({ length: 11 }, (_, k) => file.readUInt32LE(secOff + 44 * i + 4 * k));
      const [comp, doff, dsize, usize, align, , , roff, nrel, moff, nmix] = h;
      const unpack = (off, csize, size) => {
        if (!size) return Buffer.alloc(0);
        if (!comp) return Buffer.from(file.subarray(off, off + size));
        if (comp !== 4) throw new Error(`section ${i}: compression ${comp} is not BitKnit2`);
        return bitknit2Decode(file.subarray(off, off + csize), size);
      };
      const data = unpack(doff, dsize, usize);
      // Compressed relocation / marshalling tables carry their compressed size first.
      const table = (off, count, width) => {
        if (!count) return Buffer.alloc(0);
        return comp ? unpack(off + 4, file.readUInt32LE(off), count * width) : Buffer.from(file.subarray(off, off + count * width));
      };
      const rel = table(roff, nrel, 12);
      const ptr = new Map();
      for (let r = 0; r < nrel; r++) ptr.set(rel.readUInt32LE(12 * r), rel.readUInt32LE(12 * r + 4) * SEC + rel.readUInt32LE(12 * r + 8));
      this.sections.push({ align, data, ptr, mixed: table(moff, nmix, 16) });
    }
    const addr = o => file.readUInt32LE(o) * SEC + file.readUInt32LE(o + 4);
    this.rootType = addr(info + 20);
    this.root = addr(info + 28);
  }

  // ── Addressing ────────────────────────────────────────────────────────────
  at(a) { return { s: this.sections[Math.floor(a / SEC)], o: a % SEC }; }
  u32(a) { const { s, o } = this.at(a); return s.data.readUInt32LE(o); }
  setU32(a, v) { const { s, o } = this.at(a); s.data.writeUInt32LE(v >>> 0, o); }
  f32(a) { const { s, o } = this.at(a); return s.data.readFloatLE(o); }
  setF32(a, v) { const { s, o } = this.at(a); s.data.writeFloatLE(v, o); }
  i16(a) { const { s, o } = this.at(a); return s.data.readInt16LE(o); }
  buf(a, n) { const { s, o } = this.at(a); return s.data.subarray(o, o + n); }
  /** The address a pointer slot points at, or null. */
  p(a) { const { s, o } = this.at(a); return s.ptr.has(o) ? s.ptr.get(o) : null; }
  setPtr(a, target) { const { s, o } = this.at(a); s.ptr.set(o, target); }
  cstr(a) {
    if (a === null) return null;
    const { s, o } = this.at(a);
    return s.data.subarray(o, s.data.indexOf(0, o)).toString('latin1');
  }
  /** Append bytes to section `sec` (aligned), returning their address. */
  append(sec, bytes, align = 16) {
    const s = this.sections[sec];
    const start = Math.ceil(s.data.length / align) * align;
    s.data = Buffer.concat([s.data, Buffer.alloc(start - s.data.length), bytes]);
    return sec * SEC + start;
  }
  /** Section holding the address. */
  secOf(a) { return Math.floor(a / SEC); }

  // ── Type tree ─────────────────────────────────────────────────────────────
  members(tdef) {
    const out = [];
    for (let a = tdef; ; a += 44) {
      const type = this.u32(a);
      if (type === T.END) return out;
      out.push({ type, name: this.cstr(this.p(a + 4)), def: this.p(a + 12), arr: this.u32(a + 20) });
    }
  }
  size(tdef) {
    let n = 0;
    for (const m of this.members(tdef)) n += (m.type === T.INLINE ? this.size(m.def) : FIXED[m.type]) * Math.max(1, m.arr);
    return n;
  }
  /** { type, def, arr, addr } of the named member of the struct `tdef` at `at`. */
  field(tdef, at, name) {
    for (const m of this.members(tdef)) {
      if (m.name === name) return { ...m, addr: at };
      at += (m.type === T.INLINE ? this.size(m.def) : FIXED[m.type]) * Math.max(1, m.arr);
    }
    throw new Error(`no member ${name}`);
  }
  /** [typeDef, address] of element i of an array member. */
  element(f, i) {
    if (f.type === T.REFARRAY) return [f.def, this.p(f.addr + 4) + i * this.size(f.def)];
    if (f.type === T.ARRAYREFS) return [f.def, this.p(this.p(f.addr + 4) + 8 * i)];
    throw new Error(`member type ${f.type} is not an array`);
  }
  ref(f) {
    if (f.type === T.REF) return [f.def, this.p(f.addr)];
    if (f.type === T.VARREF) return [this.p(f.addr), this.p(f.addr + 8)];
    throw new Error(`member type ${f.type} is not a reference`);
  }
  /** Follow a path of member names / [name, index] from the root. */
  walk(path, tdef = this.rootType, at = this.root) {
    for (const step of path) {
      const [name, i] = Array.isArray(step) ? step : [step, undefined];
      const f = this.field(tdef, at, name);
      if (i !== undefined) [tdef, at] = this.element(f, i);
      else if (f.type === T.REF || f.type === T.VARREF) [tdef, at] = this.ref(f);
      else return f;
    }
    return { def: tdef, addr: at };
  }

  // ── Writing ───────────────────────────────────────────────────────────────
  /** Serialize uncompressed. */
  write() {
    const n = this.sections.length;
    const parts = [this.header];
    let off = this.headerSize;
    const pad = to => { const p = (to - (off % to)) % to; if (p) { parts.push(Buffer.alloc(p)); off += p; } };
    const put = b => { const start = off; parts.push(b); off += b.length; return start; };
    const heads = this.sections.map(s => {
      pad(16);
      const doff = put(s.data);
      return { doff };
    });
    this.sections.forEach((s, i) => {
      pad(4);
      const rel = Buffer.alloc(12 * s.ptr.size);
      [...s.ptr.entries()].sort((a, b) => a[0] - b[0]).forEach(([o, t], r) => {
        rel.writeUInt32LE(o, 12 * r); rel.writeUInt32LE(Math.floor(t / SEC), 12 * r + 4); rel.writeUInt32LE(t % SEC, 12 * r + 8);
      });
      heads[i].roff = put(rel);
      heads[i].nrel = s.ptr.size;
      pad(4);
      heads[i].moff = put(s.mixed);
      heads[i].nmix = s.mixed.length / 16;
    });
    const file = Buffer.concat(parts);
    this.sections.forEach((s, i) => {
      const h = heads[i], size = s.data.length;
      [0, h.doff, size, size, s.align, size, size, h.roff, h.nrel, h.moff, h.nmix]
        .forEach((v, k) => file.writeUInt32LE(v, this.secTable + 44 * i + 4 * k));
    });
    file.writeUInt32LE(file.length, 32 + 4);
    file.writeUInt32LE(crc32(file.subarray(this.secTable)) >>> 0, 32 + 8);
    return file;
  }
}
