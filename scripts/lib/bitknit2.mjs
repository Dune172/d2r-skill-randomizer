// BitKnit2 decoder for Granny (.gr2 / D2R .model) sections (offline tooling).
//
// D2R models compress their sections with Granny's BitKnit2 (compression type 4).
// This is a JavaScript port of the MIT-licensed decoder in pybg3's src/rans.h
// (Copyright (C) 2024 Mackenzie Straight, https://github.com/eiz/pybg3), so a
// model can be unpacked without d2rpp or Oodle. Two interleaved 32-bit rANS
// states over a stream of 16-bit words, adaptive models, LZ copies with an
// 8-entry offset cache; data is decoded in 64 KiB quanta.
const MAGIC = 0x75b1;

class Model {
  // deferred_adaptive_model<uint16_t, 1024, vocab, minProbable, 15, 10>
  constructor(vocab, minProbable) {
    const INTERVAL = 1024, TOTAL = 1 << 15;
    this.vocab = vocab;
    this.incr = Math.floor((TOTAL - vocab) / INTERVAL);
    this.lastIncr = 1 + TOTAL - vocab - this.incr * INTERVAL;
    this.sums = new Uint16Array(vocab + 1);
    const equi = vocab - minProbable;
    for (let i = 0; i < equi; i++) this.sums[i] = Math.floor(((TOTAL - minProbable) * i) / equi);
    for (let i = equi; i <= vocab; i++) this.sums[i] = TOTAL - vocab + i;
    this.acc = new Uint32Array(vocab).fill(1);
    this.counter = 0;
    this.lookup = new Uint16Array(1 << 10);
    this.finish();
  }
  finish() {
    let code = 0, sym = 0, next = this.sums[1];
    while (code < 1 << 15) {
      if (code < next) { this.lookup[code >> 5] = sym; code += 1 << 5; }
      else { sym++; next = this.sums[sym + 1]; }
    }
  }
  find(code) {
    let sym = this.lookup[code >> 5];
    while (code >= this.sums[sym + 1]) sym++;
    return sym;
  }
  observe(sym) {
    this.acc[sym] += this.incr;
    this.counter = (this.counter + 1) % 1024;
    if (this.counter !== 0) return;
    this.acc[sym] += this.lastIncr;
    let sum = 0;
    for (let i = 1; i <= this.vocab; i++) {
      sum += this.acc[i - 1];
      // Halve the signed difference rounding down (an arithmetic shift): the C++
      // gets the same through uint32 wraparound into a uint16.
      this.sums[i] += Math.floor((sum - this.sums[i]) / 2);
      this.acc[i - 1] = 1;
    }
    this.finish();
  }
}

/** Decompress one BitKnit2 stream (`src`, a Buffer) to `size` bytes. */
export function bitknit2Decode(src, size) {
  if (src.length < 2 || src.readUInt16LE(0) !== MAGIC) throw new Error('not a BitKnit2 stream');
  const words = src.length >> 1;
  let pos = 1; // in 16-bit words
  const pop = () => {
    if (pos >= words) throw new Error('unexpected end of bitstream');
    return src.readUInt16LE(2 * pos++);
  };
  const dst = Buffer.alloc(size);
  let out = 0;

  const cmdModels = [0, 1, 2, 3].map(() => new Model(300, 36));
  const cacheModels = [0, 1, 2, 3].map(() => new Model(40, 0));
  const offsetModel = new Model(21, 0);
  const cache = { entries: new Array(8).fill(1), order: 0x76543210 };
  let delta = 1;

  // rANS states as plain numbers (< 2^32); `s` holds [state1, state2] and swaps.
  const s = [0, 0];
  const refill = i => { if (s[i] < 0x10000) s[i] = (s[i] * 0x10000 + pop()) >>> 0; };
  const popBits = n => {
    const v = s[0] & ((1 << n) - 1);
    s[0] = Math.floor(s[0] / 2 ** n);
    refill(0);
    [s[0], s[1]] = [s[1], s[0]];
    return v;
  };
  const popModel = m => {
    const code = s[0] & 0x7fff;
    const sym = m.find(code);
    const freq = m.sums[sym + 1] - m.sums[sym];
    s[0] = Math.floor(s[0] / 0x8000) * freq + code - m.sums[sym];
    refill(0);
    m.observe(sym);
    [s[0], s[1]] = [s[1], s[0]];
    return sym;
  };
  const cacheHit = idx => {
    const slot = (cache.order >>> (idx * 4)) & 15;
    const mask = idx === 7 ? 0xffffffff : (16 * 2 ** (idx * 4)) - 1;
    const rotated = ((cache.order << 4) | slot) & mask;
    cache.order = ((cache.order & ~mask) | rotated) >>> 0;
    return cache.entries[slot];
  };
  const cacheInsert = v => {
    cache.entries[cache.order >>> 28] = cache.entries[(cache.order >>> 24) & 15];
    cache.entries[(cache.order >>> 24) & 15] = v;
  };

  while (out < size) {
    if (pos >= words) throw new Error('unexpected end of bitstream');
    const quantumEnd = Math.min(size, (out & ~0xffff) + 0x10000);
    if (src.readUInt16LE(2 * pos) === 0) {
      // Raw quantum.
      pos++;
      const n = Math.min((words - pos) * 2, quantumEnd - out);
      src.copy(dst, out, 2 * pos, 2 * pos + n);
      out += n;
      pos += n >> 1;
      continue;
    }
    // Initial state ("tying the knot").
    const i0 = pop(), i1 = pop();
    let merged = (i0 * 0x10000 + i1) >>> 0;
    const split = merged & 15;
    merged = merged >>> 4;
    if (merged < 0x10000) merged = (merged * 0x10000 + pop()) >>> 0;
    s[0] = merged >>> split;
    refill(0);
    let st2 = ((merged * 0x10000) % 2 ** 32 + pop()) >>> 0;
    st2 = (st2 & ((2 ** (16 + split)) - 1)) >>> 0;
    st2 = (st2 | 2 ** (16 + split)) >>> 0;
    s[1] = st2;

    if (out === 0) dst[out++] = popBits(8);
    while (out < quantumEnd) {
      const cmd = popModel(cmdModels[out % 4]);
      if (cmd < 256) {
        dst[out] = (cmd + dst[out - delta]) & 255;
        out++;
        continue;
      }
      const mi = out % 4;
      let len;
      if (cmd < 288) len = cmd - 254;
      else { const ll = cmd - 287; len = 2 ** ll + popBits(ll) + 32; }
      let off;
      const ref = popModel(cacheModels[mi]);
      if (ref < 8) off = cacheHit(ref);
      else {
        const ol = popModel(offsetModel);
        let ob = popBits(ol % 16);
        if (ol >= 16) ob = ob * 0x10000 + pop();
        off = 32 * 2 ** ol + ob * 32 - 32 + (ref - 7);
        cacheInsert(off);
      }
      if (off > out) throw new Error('invalid copy offset');
      if (len > size - out) throw new Error('invalid copy length');
      delta = off;
      for (let k = 0; k < len; k++, out++) dst[out] = dst[out - off];
    }
    if (s[0] !== 0x10000 || s[1] !== 0x10000) throw new Error('rANS stream corrupted');
  }
  return dst;
}
