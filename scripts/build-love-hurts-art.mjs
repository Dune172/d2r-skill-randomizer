// Art for February 2027's Love Hurts: the Box of Chocolates inventory sprite and the
// three mutation cards. Everything is drawn here as SVG, in an existing card's frame.
// Run: node scripts/build-love-hurts-art.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const OUT = 'data/love-hurts';
const CARDS = 'public/mutations';
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
/** A heart about 100 wide, centred on 0,0. */
const HEART = 'M0,44 C-16,28 -50,8 -50,-18 C-50,-36 -37,-46 -24,-46 C-12,-46 -4,-39 0,-29 C4,-39 12,-46 24,-46 C37,-46 50,-36 50,-18 C50,8 16,28 0,44 Z';

// ── Box of Chocolates: a 1x1 item sprite (98 px, 49 px low-end) ─────────────
const boxBody = `
  <defs>
    <linearGradient id="lid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c2263a"/><stop offset="1" stop-color="#5a0b17"/></linearGradient>
    <linearGradient id="rib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0d58a"/><stop offset="1" stop-color="#9a6c22"/></linearGradient>
    <radialGradient id="cho" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#9a5f36"/><stop offset="0.6" stop-color="#5a3018"/><stop offset="1" stop-color="#2c150a"/></radialGradient>
    <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="8" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.7 0 0 0 -0.25" result="d"/><feComposite in="d" in2="SourceAlpha" operator="in" result="e"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/></feMerge></filter>
  </defs>
  <g filter="url(#g)" stroke-linejoin="round">
    <path d="${HEART}" transform="translate(36,24) rotate(-9) scale(0.84 0.8)" fill="#3a0710" stroke="#1a0307" stroke-width="5"/>
    <path d="${HEART}" transform="translate(34,20) rotate(-9) scale(0.84 0.8)" fill="url(#lid)" stroke="#1f0408" stroke-width="2.5"/>
    <path d="M-12,-10 C8,2 44,0 74,-14 L76,-3 C46,11 8,12 -12,2 Z" transform="translate(4,22)" fill="url(#rib)" stroke="#3b260a" stroke-width="1.5" clip-path="none" opacity="0"/>
    <path d="${HEART}" transform="translate(-16,-6) rotate(6) scale(1.02 0.96)" fill="#4d0a15" stroke="#1a0307" stroke-width="5"/>
    <path d="${HEART}" transform="translate(-16,-8) rotate(6) scale(0.86 0.8)" fill="#d8b98a" stroke="#6e4a1e" stroke-width="2"/>
    <g stroke="#1d0d05" stroke-width="1.6" fill="url(#cho)">
      <circle cx="-38" cy="-24" r="10.5"/><rect x="-23" y="-27" width="18" height="17" rx="4"/><circle cx="8" cy="-22" r="10.5"/>
      <rect x="-39" y="-9" width="17" height="16" rx="4"/><circle cx="-11" cy="-1" r="10"/><path d="${HEART}" transform="translate(9,0) scale(0.19)"/>
      <circle cx="-20" cy="17" r="9"/></g>
    <g stroke="#f4e3c0" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M-44,-26 q6,-5 12,0"/><path d="M2,-24 q6,-5 12,0"/><path d="M-17,-4 q6,-5 12,0"/><path d="M-20,-22 l12,7 M-20,-17 l8,5"/><path d="M-36,-5 l11,7"/></g>
  </g>`;
function spriteFile(rgba, size) {
  const head = Buffer.alloc(40); // vanilla 1x1 item sprites: SpA1, 98x98, 40-byte header
  head.write('SpA1', 0, 4, 'ascii');
  head.writeUInt16LE(31, 4);
  head.writeUInt16LE(size, 6);
  head.writeUInt32LE(size, 8);
  head.writeUInt32LE(size, 12);
  head.writeUInt32LE(1, 20);
  return Buffer.concat([head, rgba]);
}
async function box() {
  const big = await sharp(svg(560, 560, `<g transform="translate(262,272) scale(3.7)">${boxBody}</g>`)).png().toBuffer();
  const trimmed = await sharp(big).trim({ threshold: 1 }).png().toBuffer();
  for (const [name, size] of [['box', 98], ['box.lowend', 49]]) {
    const inner = Math.round(size * 0.92);
    const fitted = await sharp(trimmed).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const cell = sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: fitted, gravity: 'center' }]);
    const rgba = await cell.raw().toBuffer();
    fs.writeFileSync(`${OUT}/${name}.sprite`, spriteFile(rgba, size));
    if (size === 98) await sharp(rgba, { raw: { width: size, height: size, channels: 4 } }).png().toFile(`${OUT}/box_preview.png`);
  }
}

// ── Cards: 512x512 in the site's stone frame ────────────────────────────────
const DEFS = `
  <defs>
    <radialGradient id="glow"><stop offset="0" stop-color="#ff5b7f" stop-opacity="0.95"/><stop offset="0.45" stop-color="#b3153f" stop-opacity="0.5"/><stop offset="1" stop-color="#40030f" stop-opacity="0"/></radialGradient>
    <linearGradient id="red" x1="0.2" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="#ff6b82"/><stop offset="0.35" stop-color="#c81f3d"/><stop offset="1" stop-color="#4b0613"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="0.45" stop-color="#c8923a"/><stop offset="1" stop-color="#55330d"/></linearGradient>
    <linearGradient id="bone" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#e6d8bd"/><stop offset="0.5" stop-color="#a08c6c"/><stop offset="1" stop-color="#3f3222"/></linearGradient>
    <linearGradient id="horn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8d7a5e"/><stop offset="1" stop-color="#1c140c"/></linearGradient>
    <filter id="grit" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="5" seed="11" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0.03  0 0 0 0 0.01  0 0 0 0 0.01  1.7 0 0 0 -0.62" result="d"/><feComposite in="d" in2="SourceAlpha" operator="in" result="e"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="e"/></feMerge></filter>
    <filter id="soft"><feGaussianBlur stdDeviation="7"/></filter>
  </defs>`;
const rays = (cx, cy, n, r0, r1) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + 0.1, l = r1 * (0.78 + 0.22 * Math.sin(i * 2.7)), w = 0.018;
  const p = (r, t) => `${(cx + r * Math.cos(t)).toFixed(1)},${(cy + r * Math.sin(t)).toFixed(1)}`;
  return `<path d="M${p(r0, a - w)} L${p(l, a)} L${p(r0, a + w)} Z" fill="#ff8aa0" opacity="0.5"/>`;
}).join('');
// A horned demon skull about 150 wide, facing front, centred on 0,0.
const SKULL = `
  <path d="M-52,-34 C-92,-44 -104,-86 -84,-118 C-82,-86 -62,-70 -34,-62 Z" fill="url(#horn)" stroke="#0d0805" stroke-width="5"/>
  <path d="M52,-34 C92,-44 104,-86 84,-118 C82,-86 62,-70 34,-62 Z" fill="url(#horn)" stroke="#0d0805" stroke-width="5"/>
  <path d="M0,-74 C44,-74 64,-46 62,-10 C61,10 50,20 46,34 L40,62 C36,80 18,88 0,88 C-18,88 -36,80 -40,62 L-46,34 C-50,20 -61,10 -62,-10 C-64,-46 -44,-74 0,-74 Z" fill="url(#bone)" stroke="#0d0805" stroke-width="5"/>
  <path d="M-48,-16 C-34,-26 -16,-16 -10,2 C-22,14 -42,12 -48,-16 Z M48,-16 C34,-26 16,-16 10,2 C22,14 42,12 48,-16 Z" fill="#0b0405"/>
  <path d="${HEART}" transform="translate(-28,-3) scale(0.15)" fill="#ff4d6d"/><path d="${HEART}" transform="translate(28,-3) scale(0.15)" fill="#ff4d6d"/>
  <path d="M0,12 L-9,32 L0,28 L9,32 Z" fill="#0b0405"/>
  <path d="M-30,46 L-24,66 L-17,48 L-10,70 L-3,49 L3,49 L10,70 L17,48 L24,66 L30,46 C14,52 -14,52 -30,46 Z" fill="#0b0405"/>`;
const CARD_ART = {
  soulmates: `<circle cx="256" cy="238" r="185" fill="url(#glow)"/>${rays(256, 220, 26, 70, 178)}
    <g filter="url(#grit)"><g transform="translate(178,272) rotate(-7) scale(0.98)">${SKULL}</g><g transform="translate(334,272) rotate(7) scale(0.98)">${SKULL}</g></g>
    <path d="${HEART}" transform="translate(256,160) scale(0.95)" fill="#ff3d63" filter="url(#soft)" opacity="0.8"/>
    <g filter="url(#grit)"><path d="${HEART}" transform="translate(256,160) scale(0.82)" fill="url(#red)" stroke="#1d0308" stroke-width="5"/></g>`,
  lovestruck: `<circle cx="256" cy="256" r="190" fill="url(#glow)"/>${rays(256, 196, 30, 64, 190)}
    <g filter="url(#grit)">
      <ellipse cx="256" cy="308" rx="88" ry="92" fill="none" stroke="#120a04" stroke-width="40"/>
      <ellipse cx="256" cy="308" rx="88" ry="92" fill="none" stroke="url(#gold)" stroke-width="30"/>
      <ellipse cx="256" cy="308" rx="97" ry="101" fill="none" stroke="#fff0c0" stroke-width="3" opacity="0.55"/>
      <path d="M206,232 L190,196 L222,214 Z M306,232 L322,196 L290,214 Z" fill="url(#gold)" stroke="#120a04" stroke-width="4"/>
      <path d="${HEART}" transform="translate(256,186) scale(1.18 1.12)" fill="url(#red)" stroke="#1d0308" stroke-width="6"/>
      <path d="M214,156 C222,142 238,142 246,152 L232,176 Z" fill="#ffd0d8" opacity="0.55"/>
      <path d="M256,166 L226,188 L256,232 L286,188 Z" fill="#ff8fa3" opacity="0.22"/></g>`,
  heartbreaker: `<circle cx="256" cy="250" r="190" fill="url(#glow)"/>${rays(256, 236, 26, 90, 184)}
    <g filter="url(#grit)" stroke="#16020a" stroke-width="6" stroke-linejoin="round">
      <g transform="translate(238,246) rotate(-9)"><path d="M0,120 C-44,78 -138,22 -138,-50 C-138,-100 -102,-128 -66,-128 C-38,-128 -16,-114 -4,-90 L-30,-52 L6,-22 L-26,18 L4,48 L-14,84 Z" fill="url(#red)"/></g>
      <g transform="translate(276,250) rotate(9)"><path d="M0,120 C44,78 138,22 138,-50 C138,-100 102,-128 66,-128 C38,-128 12,-112 0,-86 L-22,-52 L14,-22 L-18,18 L12,48 L-6,84 Z" fill="url(#red)"/></g>
      <path d="M252,366 q-9,16 0,23 q9,-7 0,-23 Z M268,384 q-6,11 0,16 q6,-5 0,-16 Z" fill="#a3122c" stroke-width="3"/></g>
    <path d="M128,176 C138,146 168,140 184,150 L150,196 Z" fill="#ffc4cf" opacity="0.4"/>`,
};
async function cards() {
  // The frame: an existing card with its picture painted over by plain stone.
  const stone = await sharp(svg(512, 512, `<defs><filter id="s"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="6" seed="3"/><feColorMatrix type="matrix" values="0.11 0 0 0 0.01  0.1 0 0 0 0.008  0.1 0 0 0 0.012  0 0 0 0 1"/></filter><radialGradient id="m"><stop offset="0.72" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="k"><rect x="84" y="84" width="344" height="344" rx="14" fill="#fff" filter="url(#b)"/></mask><filter id="b"><feGaussianBlur stdDeviation="9"/></filter></defs><g mask="url(#k)"><rect width="512" height="512" filter="url(#s)"/></g>`)).png().toBuffer();
  for (const [name, body] of Object.entries(CARD_ART)) {
    const art = await sharp(svg(512, 512, DEFS + body)).png().toBuffer();
    await sharp(`${CARDS}/band-of-brothers.webp`).composite([{ input: stone }, { input: art }]).webp({ quality: 84 }).toFile(`${CARDS}/${name}.webp`);
  }
}

await Promise.all([box(), cards()]);
