// OBJ mesh -> D2R .model by template transplant, in JavaScript (offline tooling).
//
// The same transplant as scripts/lib/gr2patch.py + d2rpp (model-transplant.mjs),
// without either: the template (any single-mesh static prop, compressed or not)
// is unpacked by gr2.mjs, the new vertices and indices are appended to its
// section and the array pointers re-aimed at them (so the mesh may be larger
// than the template's), the albedo texture path is re-pointed the same way, and
// the file is written back uncompressed. Every other structural byte stays as
// the game shipped it.
//
// Vertex layout (all vanilla static props): Position Int16x4 (xyz = coord /
// template VertexScale * 32767, w = template constant), Normal Int8x4, Tangent
// Int8x4 (w = handedness), TextureCoordinates0 Real16x2 with V top-down.
import fs from 'fs';
import { Gr2 } from './gr2.mjs';

const VERTEX_KEYS = ['Position', 'Normal', 'Tangent', 'TextureCoordinates0'];

export function loadObjMesh(text) {
  const v = [], vt = [], vn = [], faces = [];
  for (const line of text.split(/\r?\n/)) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') v.push(p.slice(1, 4).map(Number));
    else if (p[0] === 'vt') vt.push(p.slice(1, 3).map(Number));
    else if (p[0] === 'vn') vn.push(p.slice(1, 4).map(Number));
    else if (p[0] === 'f') faces.push(p.slice(1, 4).map(c => c.split('/').map(x => Number(x) - 1)));
  }
  const index = new Map(), verts = [], tris = [];
  for (const f of faces) {
    tris.push(f.map(([a, b, c]) => {
      const key = `${a}/${b}/${c}`;
      if (!index.has(key)) { index.set(key, verts.length); verts.push({ p: v[a], uv: vt[b], n: vn[c] }); }
      return index.get(key);
    }));
  }
  return { verts, tris };
}

function tangents(verts, tris) {
  const tan = verts.map(() => [0, 0, 0]), bit = verts.map(() => [0, 0, 0]);
  for (const [a, b, c] of tris) {
    const [A, B, C] = [verts[a], verts[b], verts[c]];
    const e1 = [0, 1, 2].map(i => B.p[i] - A.p[i]), e2 = [0, 1, 2].map(i => C.p[i] - A.p[i]);
    const du1 = B.uv[0] - A.uv[0], dv1 = B.uv[1] - A.uv[1], du2 = C.uv[0] - A.uv[0], dv2 = C.uv[1] - A.uv[1];
    const det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-12) continue;
    const r = 1 / det;
    for (const k of [a, b, c]) for (let i = 0; i < 3; i++) {
      tan[k][i] += (dv2 * e1[i] - dv1 * e2[i]) * r;
      bit[k][i] += (du1 * e2[i] - du2 * e1[i]) * r;
    }
  }
  return verts.map(({ n }, k) => {
    const dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
    const ortho = t => { const d = dot(n, t); return t.map((x, i) => x - n[i] * d); };
    let t = ortho(tan[k]);
    if (Math.hypot(...t) < 1e-9) t = ortho(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1]);
    const l = Math.hypot(...t);
    t = t.map(x => x / l);
    const cr = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    return { t, w: dot(cr, bit[k]) < 0 ? -1 : 1 };
  });
}

const clamp8 = x => Math.max(-127, Math.min(127, Math.round(x * 127)));

/**
 * Write `obj` (OBJ text) into the template model and point its texture slots at
 * `textures`: an albedo path, or { alb, orm?, nrm? } (slots left out keep the
 * template's texture). Returns the new model bytes and a summary.
 */
export function patchModel(templateBytes, objText, textures) {
  const paths = typeof textures === 'string' ? { alb: textures } : textures;
  const g = new Gr2(templateBytes);
  const { verts, tris } = loadObjMesh(objText);
  if (verts.length > 65535) throw new Error(`${verts.length} vertices do not fit 16-bit indices`);
  const tans = tangents(verts, tris);

  const meshes = g.field(g.rootType, g.root, 'Meshes');
  if (g.u32(meshes.addr) !== 1) throw new Error('template must have exactly one mesh');
  const [mdef, mesh] = g.element(meshes, 0);

  // Vertices: RefVarArray { typeDef ptr, u32 count, data ptr }.
  const [vddef, vd] = g.ref(g.field(mdef, mesh, 'PrimaryVertexData'));
  const va = g.field(vddef, vd, 'Vertices').addr;
  const vtype = g.p(va), oldData = g.p(va + 12);
  if (g.members(vtype).map(m => m.name).join() !== VERTEX_KEYS.join()) throw new Error('unexpected vertex layout');
  const stride = g.size(vtype);
  if (stride !== 20) throw new Error(`unexpected vertex stride ${stride}`);
  const posW = g.i16(oldData + 6);

  const [edef, ext] = g.ref(g.field(mdef, mesh, 'ExtendedData'));
  const scale = g.f32(g.field(edef, ext, 'VertexScale').addr);
  const bmin = [0, 1, 2].map(i => Math.min(...verts.map(v => v.p[i])));
  const bmax = [0, 1, 2].map(i => Math.max(...verts.map(v => v.p[i])));
  if (Math.max(...bmin.map(Math.abs), ...bmax.map(Math.abs)) > scale) throw new Error(`mesh extent exceeds template VertexScale ${scale.toFixed(3)}`);

  const vbuf = Buffer.alloc(verts.length * stride);
  verts.forEach(({ p, uv, n }, i) => {
    const o = i * stride;
    p.forEach((c, k) => vbuf.writeInt16LE(Math.round((c / scale) * 32767), o + 2 * k));
    vbuf.writeInt16LE(posW, o + 6);
    const ln = Math.hypot(...n) || 1;
    n.forEach((c, k) => vbuf.writeInt8(clamp8(c / ln), o + 8 + k));
    tans[i].t.forEach((c, k) => vbuf.writeInt8(clamp8(c), o + 12 + k));
    vbuf.writeInt8(127 * tans[i].w, o + 15);
    // Stored V runs top-down (DirectX); OBJ V runs bottom-up.
    vbuf.writeUInt16LE(f16(uv[0]), o + 16);
    vbuf.writeUInt16LE(f16(1 - uv[1]), o + 18);
  });
  const newData = g.append(g.secOf(oldData), vbuf, 16);
  g.setPtr(va + 12, newData);
  g.setU32(va + 8, verts.length);
  // The marshalling entry describing the vertex array follows it.
  for (const s of g.sections) {
    for (let k = 0; k < s.mixed.length / 16; k++) {
      if (s.mixed.readUInt32LE(16 * k + 4) === oldData % 0x1000000 && s === g.sections[g.secOf(oldData)]) {
        s.mixed.writeUInt32LE(verts.length, 16 * k);
        s.mixed.writeUInt32LE(newData % 0x1000000, 16 * k + 4);
      }
    }
  }

  // Topology: one triangle group, 16-bit indices.
  const [tdef, topo] = g.ref(g.field(mdef, mesh, 'PrimaryTopology'));
  const groups = g.field(tdef, topo, 'Groups');
  if (g.u32(groups.addr) !== 1) throw new Error('template must have one triangle group');
  const [gdef, grp] = g.element(groups, 0);
  const ia = g.field(tdef, topo, 'Indices16').addr;
  const ibuf = Buffer.alloc(tris.length * 6);
  tris.forEach((t, i) => t.forEach((x, k) => ibuf.writeUInt16LE(x, 6 * i + 2 * k)));
  g.setPtr(ia + 4, g.append(g.secOf(g.p(ia + 4)), ibuf, 16));
  g.setU32(ia, tris.length * 3);
  g.setU32(g.field(gdef, grp, 'TriFirst').addr, 0);
  g.setU32(g.field(gdef, grp, 'TriCount').addr, tris.length);
  // Side tables would describe the template's old topology; drop them.
  for (const name of ['Indices', 'VertexToVertexMap', 'VertexToTriangleMap', 'SideToNeighborMap', 'PolygonIndexStarts',
    'PolygonIndices', 'BonesForTriangle', 'TriangleToBoneIndices']) {
    try { g.setU32(g.field(tdef, topo, name).addr, 0); } catch { /* not in this template */ }
  }

  // Bounds (VertexScale deliberately kept: see gr2patch.py).
  const put3 = (a, vals) => vals.forEach((v, k) => g.setF32(a + 4 * k, v));
  put3(g.field(edef, ext, 'bbMin').addr, bmin);
  put3(g.field(edef, ext, 'bbMax').addr, bmax);
  const [bdef, bb] = g.element(g.field(mdef, mesh, 'BoneBindings'), 0);
  put3(g.field(bdef, bb, 'OBBMin').addr, bmin);
  put3(g.field(bdef, bb, 'OBBMax').addr, bmax);
  g.setU32(g.field(bdef, bb, 'TriangleIndices').addr, 0);

  // Texture paths, by slot suffix (the vanilla order varies between models).
  const slots = g.field(g.rootType, g.root, 'Textures');
  const seen = {};
  for (let i = 0; i < g.u32(slots.addr); i++) {
    const [d, a] = g.element(slots, i);
    const slot = g.field(d, a, 'FromFileName').addr;
    const kind = /_(alb|orm|nrm)\.texture$/i.exec(g.cstr(g.p(slot)))?.[1].toLowerCase();
    if (!kind) continue;
    seen[kind] = (seen[kind] ?? 0) + 1;
    if (paths[kind]) g.setPtr(slot, g.append(g.secOf(g.p(slot)), Buffer.from(`${paths[kind]}\0`, 'latin1'), 8));
  }
  for (const kind of Object.keys(paths)) if (seen[kind] !== 1) throw new Error(`expected one ${kind} texture slot, found ${seen[kind] ?? 0}`);

  return { bytes: g.write(), verts: verts.length, tris: tris.length, scale, bmin, bmax };
}

// IEEE half from a JS number (round to nearest).
function f16(x) {
  const f = new Float32Array([x]), u = new Uint32Array(f.buffer)[0];
  const sign = (u >>> 16) & 0x8000, exp = ((u >>> 23) & 0xff) - 127 + 15, mant = u & 0x7fffff;
  if (exp <= 0) return sign | Math.round((mant | 0x800000) / 2 ** (14 - exp));
  if (exp >= 31) return sign | 0x7c00;
  const h = sign | (exp << 10) | (mant >> 13);
  return (mant & 0x1fff) > 0x1000 || ((mant & 0x1fff) === 0x1000 && (h & 1)) ? h + 1 : h;
}

export function patchModelFile(template, objFile, textures, outFile) {
  const r = patchModel(fs.readFileSync(template), fs.readFileSync(objFile, 'utf8'), textures);
  fs.writeFileSync(outFile, r.bytes);
  return r;
}
