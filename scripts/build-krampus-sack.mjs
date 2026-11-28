#!/usr/bin/env node
// Builds Krampus's sack of presents: the HD model he carries on his back (offline).
//
//   node scripts/build-krampus-sack.mjs [--out data/krampus/assets]
//
// A stuffed, rope-tied burlap sack with wrapped presents and a candy cane poking
// out of its open top. The mesh is generated procedurally (helpers from
// build-winter-assets.mjs), the albedo is painted in code and encoded to BC3
// (scripts/lib/d2r-texture.mjs), and the model is a transplant into the Winter
// Towns gift model (itself a vanilla sackpile01 transplant) by
// scripts/lib/model-patch.mjs, which needs neither d2rpp nor Python.
//
// Conventions: attachment space of neck_bind_jnt before the attachment's own
// scale: Y up, Krampus faces +Z, so the sack hangs behind him at −Z. OBJ-style
// UVs (v = 0 is the bottom row of the texture).
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { buildBC3Texture, buildBC5Texture, halve } from './lib/d2r-texture.mjs';
import { patchModel } from './lib/model-patch.mjs';
import { loadObj, render } from './lib/obj-preview.mjs';
import {
  Mesh, add3, sub3, mul3, cross3, norm3, rotX, rotY, rotZ, rect, at, tube, torus, ellipsoid, fbm, hash, mix,
} from './build-winter-assets.mjs';

const sharp = createRequire(import.meta.url)('sharp');
const args = process.argv.slice(2);
const arg = (name, fallback) => { const i = args.indexOf(`--${name}`); return i === -1 ? fallback : args[i + 1]; };
const OUT = path.resolve(arg('out', 'data/krampus/assets'));
const TEMPLATE = path.resolve('data/winter/assets/gifts_lod0.model');
const TEX = 1024;

export const SACK_TEXTURE = 'data/hd/d2rr/krampus/sack_alb.texture';
export const SACK_ORM = 'data/hd/d2rr/krampus/sack_orm.texture';

// ── Atlas ────────────────────────────────────────────────────────────────────
// Top half: the sack (u around it, v up it, including the rolled lip and the
// inside). Bottom half: 128 px tiles for the wrapping, rope, candy cane and
// solid ribbon swatches for the bows.
const SACK = rect(0, 1, 0.5, 1);
const TILE = (col, row) => rect(col / 8, (col + 1) / 8, row / 8, (row + 1) / 8);
const ROPE = rect(0, 0.5, 0.375, 0.5);
const CANDY = rect(0.5, 0.75, 0.375, 0.5);
const SWATCH = k => rect(0.75 + k * 0.03125, 0.75 + (k + 1) * 0.03125, 0.375, 0.5);

// Wrapping: paper colour, ribbon colour, pattern. Bright on purpose: the sack is
// dark and Krampus darker, so the presents are what reads from the camera.
const WRAPS = [
  { paper: [196, 22, 28], ribbon: [242, 196, 64], pattern: 'dots' },        // red, gold
  { paper: [22, 128, 62], ribbon: [236, 232, 220], pattern: 'stripes' },    // green, white
  { paper: [36, 86, 196], ribbon: [216, 222, 236], pattern: 'flakes' },     // blue, silver
  { paper: [128, 40, 160], ribbon: [242, 196, 64], pattern: 'diamonds' },   // purple, gold
  { paper: [244, 186, 36], ribbon: [200, 24, 34], pattern: 'stars' },       // gold, red
];
const SIDE = k => TILE(k, 0);
const TOP = k => TILE(k, 1);

// ── Sack ─────────────────────────────────────────────────────────────────────
// A lathe along a profile (t: 0 at the bottom centre, up the outside, over the
// rolled lip and down the inside), with an elliptical cross-section flattened
// on the side against his back, gathered folds at the neck and a few lumps
// where the presents press out.
const SACK_C = [0, -0.02, -0.38];            // axis base, behind the neck
const SACK_R = [0.42, 0.36];                 // belly half-width (x), half-depth (z)
const SACK_LEAN = -0.16;                     // leans back off his shoulders
const FLATTEN = 0.24;                        // the side against his back
// [t, y, k]: y relative to SACK_C, k = radius as a fraction of SACK_R. A round,
// heavy bottom, a gathered neck, then the rolled lip and the inside.
const PROFILE = [
  [0.0, -0.5, 0.0], [0.06, -0.48, 0.46], [0.13, -0.42, 0.79], [0.22, -0.3, 0.97], [0.34, -0.12, 1.04],
  [0.46, 0.06, 1.0], [0.56, 0.2, 0.9], [0.64, 0.3, 0.78], [0.7, 0.36, 0.72], [0.75, 0.42, 0.78],
  [0.8, 0.48, 0.88], [0.84, 0.52, 0.94], [0.87, 0.535, 0.92], [0.9, 0.52, 0.86], [1.0, 0.3, 0.68],
];
// Bulges where the presents' corners press out: [theta, t, amplitude, width].
const BULGES = [[0.4, 0.4, 0.08, 0.35], [2.2, 0.46, 0.07, 0.3], [3.6, 0.33, 0.09, 0.4], [5.1, 0.5, 0.06, 0.3], [4.4, 0.2, 0.05, 0.5]];
// Long creases running down from the gathered neck: [theta at the neck, twist].
const CREASES = [[0.9, 0.5], [2.6, -0.4], [3.9, 0.6], [5.5, -0.3], [1.8, 0.2]];
export const T_ROPE = 0.7, T_LIP = 0.87;
function profileAt(t) {
  let i = 0;
  while (i < PROFILE.length - 2 && t > PROFILE[i + 1][0]) i++;
  const p = k => PROFILE[Math.max(0, Math.min(PROFILE.length - 1, k))];
  const [t1, y1, k1] = p(i), [t2, y2, k2] = p(i + 1), [, y0, k0] = p(i - 1), [, y3, k3] = p(i + 2);
  const u = (t - t1) / (t2 - t1);
  const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  return [cr(y0, y1, y2, y3), Math.max(0, cr(k0, k1, k2, k3))];
}
// Radial displacement: shared with the painter so creases are shaded where they are.
export function folds(s, t) {
  const th = s * 2 * Math.PI;
  const angle = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };
  if (t > T_LIP) return 0;
  // Gathered folds, strongest just above and below the rope.
  const near = Math.exp(-(((t - T_ROPE) / 0.1) ** 2));
  const gather = near * 0.13 * (Math.abs(Math.sin(7 * th + 0.6 * Math.sin(3 * th))) - 0.55);
  // Creases hanging from the neck, fading out toward the bottom.
  const reach = Math.max(0, Math.min(1, (t - 0.15) / 0.45)) * (t < T_ROPE ? 1 : Math.exp(-(((t - T_ROPE) / 0.06) ** 2)));
  let creases = 0;
  for (const [c, twist] of CREASES) creases -= 0.07 * reach * Math.exp(-((angle(th, c + twist * (T_ROPE - t)) / 0.16) ** 2));
  // Bulges: presents pressing out from inside, plus a little irregularity.
  let bulges = 0;
  for (const [c, bt, amp, w] of BULGES) bulges += amp * Math.exp(-((angle(th, c) / w) ** 2) - (((t - bt) / (w * 0.5)) ** 2));
  const lumpy = Math.exp(-(((t - 0.36) / 0.2) ** 2)) * 0.05 * (fbm(Math.cos(th) * 2 + 3, Math.sin(th) * 2 + t * 3) - 0.45);
  return gather + creases + bulges + lumpy;
}
function sackPoint(s, t) {
  const th = s * 2 * Math.PI;
  const [y, k] = profileAt(t);
  const r = k * (1 + folds(s, t));
  const front = Math.sin(th) > 0 ? 1 - FLATTEN * Math.sin(th) * Math.min(1, k) : 1; // flattened against his back
  const local = [SACK_R[0] * r * Math.cos(th), y, SACK_R[1] * r * Math.sin(th) * front];
  return add3(SACK_C, rotX(local, SACK_LEAN));
}
function sack(m) {
  const NS = 72, NT = 64;
  const eps = 1e-3;
  m.grid((s, t) => {
    const p = sackPoint(s, t);
    const ds = sub3(sackPoint((s + eps) % 1, t), sackPoint((s - eps + 1) % 1, t));
    let dt = sub3(sackPoint(s, Math.min(1, t + eps)), sackPoint(s, Math.max(0, t - eps)));
    if (Math.hypot(...dt) < 1e-9) dt = sub3(sackPoint(s, 0.02), p);
    // Outward on the outside, toward the axis on the inside (it continues the surface).
    let n = norm3(cross3(dt, ds));
    if (t < 0.02) n = rotX([0, -1, 0], SACK_LEAN);
    return { p, n };
  }, NS, NT, SACK);
}

// ── Presents ─────────────────────────────────────────────────────────────────
// Oriented box: base centre c, size [w, h, d], rotation fn; faces map to the
// side tile (one vertical ribbon) and top tile (ribbon cross).
function giftBox(m, c, [w, h, d], R, k) {
  const faces = [
    { n: [0, 0, 1], o: [-w / 2, 0, d / 2], u: [w, 0, 0], v: [0, h, 0], tile: SIDE(k) },
    { n: [0, 0, -1], o: [w / 2, 0, -d / 2], u: [-w, 0, 0], v: [0, h, 0], tile: SIDE(k) },
    { n: [1, 0, 0], o: [w / 2, 0, d / 2], u: [0, 0, -d], v: [0, h, 0], tile: SIDE(k) },
    { n: [-1, 0, 0], o: [-w / 2, 0, -d / 2], u: [0, 0, d], v: [0, h, 0], tile: SIDE(k) },
    { n: [0, 1, 0], o: [-w / 2, h, d / 2], u: [w, 0, 0], v: [0, 0, -d], tile: TOP(k) },
    { n: [0, -1, 0], o: [-w / 2, 0, -d / 2], u: [w, 0, 0], v: [0, 0, d], tile: TOP(k) },
  ];
  for (const f of faces) {
    m.grid((s, t) => ({ p: add3(c, R(add3(add3(f.o, mul3(f.u, s)), mul3(f.v, t)))), n: R(f.n) }), 3, 3, f.tile);
  }
  // Bow on the lid: two loops, a knot and two short tails.
  const top = add3(c, R([0, h, 0]));
  const sw = SWATCH(k);
  const sz = Math.min(w, d) * 0.55;
  for (const side of [-1, 1]) {
    torus(m, add3(top, R([side * 0.42 * sz, 0.2 * sz, 0])), 0.36 * sz, 0.09 * sz, sw, 16, 6,
      p => R(rotZ(rotX(p, Math.PI / 2), side * 0.5)), 1);
    const t0 = add3(top, R([0, 0.02, 0]));
    tube(m, [t0, add3(top, R([side * 0.3 * sz, 0.03, 0.35 * sz])), add3(top, R([side * 0.45 * sz, -0.01, 0.62 * sz]))],
      [0.07 * sz, 0.06 * sz, 0.05 * sz], sw, 6);
  }
  ellipsoid(m, add3(top, R([0, 0.1 * sz, 0])), [0.16 * sz, 0.13 * sz, 0.16 * sz], sw, 10, 6);
}
const tilt = (x, z, yaw) => p => add3([0, 0, 0], rotY(rotZ(rotX(p, x), z), yaw));
// Base centres sit inside the sack, so only the upper part shows above the lip.
const SACK_TOP = add3(SACK_C, rotX([0, 0.44, 0], SACK_LEAN));
const PRESENTS = [
  { c: [-0.02, 0.0, -0.08], size: [0.34, 0.4, 0.3], R: tilt(-0.28, 0.06, 0.25), k: 0 },  // big red, centre back
  { c: [-0.2, -0.02, 0.06], size: [0.27, 0.32, 0.26], R: tilt(-0.05, 0.42, -0.4), k: 1 }, // green, leaning left
  { c: [0.21, -0.04, 0.04], size: [0.28, 0.3, 0.27], R: tilt(-0.1, -0.4, 0.5), k: 2 },   // blue, leaning right
  { c: [0.05, -0.06, 0.15], size: [0.22, 0.24, 0.2], R: tilt(0.3, -0.12, -0.2), k: 3 },  // purple, front
  { c: [-0.1, 0.02, -0.2], size: [0.2, 0.26, 0.18], R: tilt(-0.5, 0.25, 0.7), k: 4 },    // gold, behind
];

function candyCane(m) {
  // Shaft rising out of the sack's right-back, hook curling over the outside.
  const base = add3(SACK_TOP, [0.16, -0.12, -0.12]);
  const dir = norm3([0.32, 1, -0.34]);
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(add3(base, mul3(dir, 0.11 * i)));
  const top = pts.at(-1), side = norm3(cross3(dir, [0, 0, 1])), R = 0.075;
  const centre = add3(top, mul3(side, -R));
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    pts.push(add3(centre, add3(mul3(side, R * Math.cos(a)), mul3(dir, R * Math.sin(a)))));
  }
  tube(m, pts, pts.map(() => 0.026), CANDY, 12);
}

function rope(m) {
  // Twisted rope round the neck, a knot at the front-left and two loose ends.
  const [y, k] = profileAt(T_ROPE);
  const ring = [];
  for (let i = 0; i <= 48; i++) {
    const s = i / 48, th = s * 2 * Math.PI;
    const r = k * (1 + folds(s, T_ROPE)) + 0.025 / Math.min(...SACK_R);
    const front = Math.sin(th) > 0 ? 1 - FLATTEN * Math.sin(th) * Math.min(1, k) : 1;
    ring.push(add3(SACK_C, rotX([SACK_R[0] * Math.max(r, k * 0.97) * Math.cos(th), y, SACK_R[1] * Math.max(r, k * 0.97) * Math.sin(th) * front], SACK_LEAN)));
  }
  tube(m, ring, ring.map(() => 0.03), ROPE, 8, false);
  const knot = ring[30];
  ellipsoid(m, knot, [0.05, 0.045, 0.05], ROPE, 10, 6);
  for (const [dx, dz, len] of [[-0.05, 0.03, 0.26], [0.03, 0.05, 0.2]]) {
    const pts = [knot];
    for (let i = 1; i <= 4; i++) pts.push(add3(knot, [dx * i * 0.6, -len * i / 4, dz * i * 0.4 + 0.01 * i * i]));
    tube(m, pts, [0.026, 0.025, 0.024, 0.022, 0.016], ROPE, 7);
  }
}

export function buildSack() {
  const m = new Mesh();
  sack(m);
  rope(m);
  for (const g of PRESENTS) giftBox(m, add3(SACK_TOP, g.c), g.size, g.R, g.k);
  candyCane(m);
  return m;
}

// ── Painting ─────────────────────────────────────────────────────────────────
const inRect = (r, u, v) => u >= r.u0 && u < r.u1 && v >= r.v0 && v < r.v1;
const local = (r, u, v) => [(u - r.u0) / (r.u1 - r.u0), (v - r.v0) / (r.v1 - r.v0)];
const clamp01 = x => Math.max(0, Math.min(1, x));
const shade = (c, k) => c.map(x => x * k);

function sackColor(s, t, x, y) {
  // Coarse burlap dyed a deep, uneven green: mottled, worn pale on the bulges,
  // dark in the creases the mesh folds into, grimy brown at the bottom, black
  // inside. Painted with D2R's own sacks in mind (mottled, low contrast weave).
  const wx = s * 260 + 0.6 * fbm(s * 20, t * 20), wy = t * 130 + 0.6 * fbm(s * 20 + 5, t * 20);
  const weave = 0.82 + 0.1 * Math.abs(Math.sin(wx * Math.PI)) + 0.08 * Math.abs(Math.sin(wy * Math.PI));
  const slub = 0.9 + 0.2 * fbm(s * 40, t * 160) * fbm(s * 160, t * 30);
  const grime = fbm(s * 9 + 2, t * 6);
  const mottle = fbm(s * 10, t * 7);
  let c = mix([40, 100, 52], [74, 146, 78], mottle);
  c = shade(c, 0.85 + 0.3 * fbm(s * 34 + 7, t * 22));
  // Creases dark, bulges worn pale: fold displacement is signed.
  const f = folds(s, t);
  c = mix(c, [128, 160, 104], clamp01(f * 7) * 0.5);
  c = shade(c, 1 - clamp01(-f * 6) * 0.45);
  c = mix(c, [70, 54, 34], clamp01(0.55 - t * 1.5 + (grime - 0.5) * 0.7));             // dirt toward the bottom
  c = mix(c, [46, 40, 30], 0.5 * clamp01((fbm(s * 22 + 9, t * 22) - 0.6) * 5));        // stains
  // Shadow under the rope and in the neck.
  c = shade(c, 1 - 0.35 * Math.exp(-(((t - T_ROPE) / 0.035) ** 2)));
  // Patch: a stitched leather square on the outward back.
  const ps = (s - 0.8) / 0.06, pt = (t - 0.36) / 0.1;
  if (Math.abs(ps) < 1 && Math.abs(pt) < 1 && t < T_LIP) {
    c = mix([104, 66, 38], [136, 92, 54], fbm(s * 80, t * 80));
    const edge = Math.max(Math.abs(ps), Math.abs(pt));
    if (edge > 0.86) c = shade(c, 0.72);
    if (edge > 0.74 && edge < 0.82 && Math.sin((Math.abs(ps) > Math.abs(pt) ? t * 600 : s * 1400)) > 0.2) c = [196, 176, 140];
  }
  // Side seams (both flanks) with big tan stitches across them.
  for (const seamS of [0, 0.5]) {
    const d = Math.abs(((s - seamS + 1.5) % 1) - 0.5);
    if (t >= T_LIP) break;
    if (d < 0.004) c = shade(c, 0.5);
    else if (d < 0.01 && ((t * 26 + (s - seamS) * 30 + 10) % 1) < 0.28) c = mix([118, 98, 66], [150, 128, 90], fbm(s * 200, t * 200));
  }
  // Rolled lip lighter where it catches light, frayed at the edge, inside dark.
  if (t > T_LIP) c = mix(c, [12, 18, 12], clamp01((t - T_LIP) / 0.04));
  else {
    c = shade(c, 1 + 0.15 * clamp01((t - 0.78) / 0.09));
    if (t > T_LIP - 0.02 && hash(Math.floor(s * 400), 3) > 0.55) c = mix(c, [150, 140, 100], 0.6);
  }
  return shade(c, weave * slub);
}

function wrapColor(k, s, t, isTop) {
  const w = WRAPS[k];
  const RIB = 0.17;
  const onRib = Math.abs(s - 0.5) < RIB / 2 || (isTop && Math.abs(t - 0.5) < RIB / 2);
  // Edge darkening: a little wear and ambient occlusion along every box edge.
  const edge = Math.min(s, 1 - s, t, 1 - t);
  const ao = 0.78 + 0.22 * clamp01(edge / 0.08);
  if (onRib) {
    const d = Math.min(Math.abs(Math.abs(s - 0.5) - RIB / 2), isTop ? Math.abs(Math.abs(t - 0.5) - RIB / 2) : 1);
    const sheen = 0.88 + 0.22 * Math.max(0, Math.sin((isTop ? s + t : t) * 26));
    return shade(w.ribbon, sheen * (d < 0.012 ? 0.75 : 1) * ao);
  }
  let c = shade(w.paper, 0.9 + 0.12 * fbm(s * 24, t * 24));
  const light = mix(w.paper, [255, 246, 220], 0.62);
  const gold = [236, 194, 76];
  if (w.pattern === 'dots') {
    const gx = s * 6, gy = t * 6 + (Math.floor(s * 6) % 2) * 0.5;
    if (Math.hypot(gx - Math.floor(gx) - 0.5, gy - Math.floor(gy) - 0.5) < 0.17) c = gold;
  } else if (w.pattern === 'stripes') {
    if (((s - t) * 7 + 10) % 1 < 0.24) c = light;
  } else if (w.pattern === 'flakes') {
    const gx = s * 4, gy = t * 4, fx = gx - Math.floor(gx) - 0.5, fy = gy - Math.floor(gy) - 0.5;
    const a = Math.atan2(fy, fx), r = Math.hypot(fx, fy);
    const arm = Math.abs(Math.sin(3 * a)) < 0.12 + 0.05 / (r + 0.05) * 0.1 && r < 0.3;
    if (arm || r < 0.05) c = [226, 234, 250];
  } else if (w.pattern === 'diamonds') {
    const gx = s * 5, gy = t * 5, fx = gx - Math.floor(gx) - 0.5, fy = gy - Math.floor(gy) - 0.5;
    if (Math.abs(fx) + Math.abs(fy) < 0.2) c = gold;
  } else {
    const gx = s * 5, gy = t * 5, fx = gx - Math.floor(gx) - 0.5, fy = gy - Math.floor(gy) - 0.5;
    const a = Math.atan2(fy, fx), r = Math.hypot(fx, fy);
    if (r < 0.2 * (0.55 + 0.45 * Math.cos(5 * a))) c = [214, 40, 40];
  }
  // Paper creases.
  const crease = Math.abs(fbm(s * 7 + k, t * 7) - 0.5) < 0.012 ? 0.85 : 1;
  return shade(c, ao * crease);
}

// ORM map (BC5, like vanilla _orm textures): R = ambient occlusion, G =
// roughness. Vanilla burlap sacks run R 255 and G ~0.63 with grain; the
// placeholder ORM the template carries is glossy (G ~0.12), which made the
// first draft look like plastic. Burlap is matte, paper satin, ribbon and the
// candy cane shinier.
const ROUGH = { sack: 0.92, rope: 0.9, paper: 0.62, ribbon: 0.42, candy: 0.38 };
function paintOrm() {
  const rgba = Buffer.alloc(TEX * TEX * 4);
  for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
    const u = (x + 0.5) / TEX, v = 1 - (y + 0.5) / TEX;
    let r = ROUGH.paper;
    if (inRect(SACK, u, v)) r = ROUGH.sack - 0.08 * fbm(u * 200, v * 200);
    else if (inRect(ROPE, u, v)) r = ROUGH.rope;
    else if (inRect(CANDY, u, v)) r = ROUGH.candy;
    else if (u >= 0.75 && v >= 0.375 && v < 0.5) r = ROUGH.ribbon; // bow swatches
    else {
      const k = Math.floor(u * 8), row = Math.floor(v * 8);
      if (k < WRAPS.length && row < 2) {
        const s = u * 8 - k, t = v * 8 - row;
        const onRib = Math.abs(s - 0.5) < 0.085 || (row === 1 && Math.abs(t - 0.5) < 0.085);
        r = onRib ? ROUGH.ribbon : ROUGH.paper;
      }
    }
    const i = (y * TEX + x) * 4;
    rgba[i] = 255;
    rgba[i + 1] = Math.round(clamp01(r) * 255);
    rgba[i + 3] = 255;
  }
  return rgba;
}

function paint() {
  const rgba = Buffer.alloc(TEX * TEX * 4);
  for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
    const u = (x + 0.5) / TEX, v = 1 - (y + 0.5) / TEX;
    let c = [128, 128, 128];
    if (inRect(SACK, u, v)) { const [s, t] = local(SACK, u, v); c = sackColor(s, t, x, y); }
    else if (inRect(ROPE, u, v)) {
      const [s, t] = local(ROPE, u, v);
      // Three twisted strands with fibres.
      const twist = Math.abs(Math.sin((s * 3 + t * 40) * Math.PI));
      c = shade(mix([132, 104, 64], [190, 160, 108], fbm(s * 40, t * 200)), 0.6 + 0.4 * twist);
    } else if (inRect(CANDY, u, v)) {
      const [s, t] = local(CANDY, u, v);
      const stripe = ((t * 9 + s) % 1 + 1) % 1;
      c = stripe < 0.32 ? [206, 24, 30] : stripe < 0.4 ? [70, 150, 70] : [246, 242, 236];
    } else {
      for (let k = 0; k < WRAPS.length; k++) {
        if (inRect(SIDE(k), u, v)) { const [s, t] = local(SIDE(k), u, v); c = wrapColor(k, s, t, false); break; }
        if (inRect(TOP(k), u, v)) { const [s, t] = local(TOP(k), u, v); c = wrapColor(k, s, t, true); break; }
        if (inRect(SWATCH(k), u, v)) { c = WRAPS[k].ribbon; break; }
      }
    }
    const i = (y * TEX + x) * 4;
    for (let ch = 0; ch < 3; ch++) rgba[i + ch] = Math.max(0, Math.min(255, Math.round(c[ch])));
    rgba[i + 3] = 255;
  }
  return rgba;
}

async function preview(objFile, rgba, pngFile, views) {
  const mesh = loadObj(objFile);
  const ys = mesh.v.map(p => p[1]);
  const lo = Math.min(...ys), k = 0.95 / Math.max(Math.max(...ys) - lo, ...mesh.v.map(p => 1.6 * Math.hypot(p[0], p[2] + 0.3)));
  mesh.v = mesh.v.map(([x, y, z]) => [x * k, (y - lo) * k - 0.17, (z + 0.3) * k]);
  const tiles = views.map(({ yaw, pitch }) => render(mesh, { rgba, width: TEX, height: TEX }, { size: 420, yaw, pitch }));
  const composite = tiles.map((img, i) => ({ input: img, raw: { width: 420, height: 420, channels: 4 }, left: 420 * i, top: 0 }));
  await sharp({ create: { width: 420 * views.length, height: 420, channels: 4, background: { r: 40, g: 44, b: 52, alpha: 1 } } })
    .composite(composite).png().toFile(pngFile);
}

// ── Present inventory icon ───────────────────────────────────────────────────
// The Wrapped Present unique charm (src/lib/randomizer/mutations/krampus.ts): one of
// the sack's red presents, rendered at 4x and scaled to D2R's 1x1 inventory cell
// (98 px; 49 px for the low-end sprite), as a SpA1 sprite.
const SPRITE_HEADER = 40; // matches vanilla 1x1 item sprites (98x98, 38456 bytes)
function spriteFile(rgba, size) {
  const head = Buffer.alloc(SPRITE_HEADER);
  head.write('SpA1', 0, 4, 'ascii');
  head.writeUInt16LE(31, 4);
  head.writeUInt16LE(size, 6);
  head.writeUInt32LE(size, 8);
  head.writeUInt32LE(size, 12);
  head.writeUInt32LE(1, 20);
  return Buffer.concat([head, rgba]);
}
async function presentIcon(rgba) {
  const m = new Mesh();
  giftBox(m, [0, 0, 0], [0.62, 0.5, 0.62], p => rotY(p, 0.18), 0);
  const v = m.v.map(([x, y, z]) => [x * 0.9, y * 0.9 - 0.02, z * 0.9]);
  const mesh = { v, vt: m.vt, vn: m.vn, f: m.f.map(t => t.map(i => [i - 1, i - 1, i - 1])) };
  const S = 392, KEY = [255, 0, 255];
  const img = render(mesh, { rgba, width: TEX, height: TEX }, { size: S, yaw: 0.62, pitch: 0.5, bg: KEY });
  for (let i = 0; i < S * S; i++) {
    if (img[4 * i] === KEY[0] && img[4 * i + 1] === KEY[1] && img[4 * i + 2] === KEY[2]) img.fill(0, 4 * i, 4 * i + 4);
  }
  const out = {};
  for (const [name, size] of [['present', 98], ['present.lowend', 49]]) {
    // Trim, then fit into the cell with a small margin, centred.
    const trimmed = await sharp(img, { raw: { width: S, height: S, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer();
    const inner = Math.round(size * 0.9);
    const fitted = await sharp(trimmed).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const cell = await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: fitted, gravity: 'center' }]).raw().toBuffer();
    out[name] = spriteFile(cell, size);
    if (size === 98) await sharp(cell, { raw: { width: size, height: size, channels: 4 } }).png().toFile(path.join(OUT, 'present_preview.png'));
  }
  fs.writeFileSync(path.join(OUT, 'present.sprite'), out.present);
  fs.writeFileSync(path.join(OUT, 'present.lowend.sprite'), out['present.lowend']);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const mesh = buildSack();
  const objFile = path.join(OUT, 'sack.obj');
  fs.writeFileSync(objFile, mesh.obj('D2RR Krampus sack'));
  const rgba = paint();
  await sharp(rgba, { raw: { width: TEX, height: TEX, channels: 4 } }).png().toFile(path.join(OUT, 'sack_alb.png'));
  // Back three-quarter, side, front three-quarter (Krampus faces +Z).
  await preview(objFile, rgba, path.join(OUT, 'sack_preview.png'), [
    { yaw: Math.PI + 0.6, pitch: 0.45 }, { yaw: Math.PI / 2, pitch: 0.35 }, { yaw: 0.5, pitch: 0.55 },
  ]);
  fs.writeFileSync(path.join(OUT, 'sack_alb.texture'), buildBC3Texture(rgba, TEX, TEX));
  // Roughness has no fine detail worth 1024 px: ship it at 256.
  let orm = { rgba: paintOrm(), width: TEX, height: TEX };
  while (orm.width > 256) orm = halve(orm.rgba, orm.width, orm.height);
  fs.writeFileSync(path.join(OUT, 'sack_orm.texture'), buildBC5Texture(orm.rgba, orm.width, orm.height));
  const r = patchModel(fs.readFileSync(TEMPLATE), fs.readFileSync(objFile, 'utf8'), { alb: SACK_TEXTURE, orm: SACK_ORM });
  fs.writeFileSync(path.join(OUT, 'sack_lod0.model'), r.bytes);
  await presentIcon(rgba);
  console.log(`sack: ${r.verts} verts, ${r.tris} tris, bounds ${r.bmin.map(x => x.toFixed(2))} .. ${r.bmax.map(x => x.toFixed(2))}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e.stack); process.exit(1); });
