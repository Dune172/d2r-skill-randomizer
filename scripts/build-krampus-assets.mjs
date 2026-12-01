#!/usr/bin/env node
// Krampus (offline): the HD unit for the Krampus Is Coming mutation. Writes data/krampus/.
//
//   node scripts/build-krampus-assets.mjs [--src D:/D2RModding/data/data]
//
// --src is a CASC extraction holding data/hd/character/enemy/goatman1.json
// (scripts/extract-casc.ps1 -Files "data:data\hd\character\enemy\goatman1.json"), its
// goatman1/goatman1_variant.json and hd/global/palette/randtransforms.json.
// No d2rpp or Python: nothing here touches a model file.
//
// - d2rr_krampus.json: goatman1.json (the Moon Clan goat-demon) under a new token,
//   enlarged with a root TransformDefinitionComponent (vanilla act2hire.json scales
//   its root the same way, to 0.95), carrying a sack of presents on its back.
//   The sack is a UnitAttachmentComponent on a skeleton bone, the mechanism weapons
//   use and the Pumpkin King's head proved in game, so it follows every animation.
// - krampus_sack.json: the attachment's UnitDefinition, a single model entity.
//   The model is data/krampus/assets/sack_lod0.model (scripts/build-krampus-sack.mjs),
//   shipped by src/lib/krampus-assets.ts in the unused vanilla test slot
//   hd/bvt/models/skin_sphere (the seasons use blend_sphere, glass_sphere and
//   detail_normal_sphere). Its material points at data/hd/d2rr/krampus/sack_alb.texture
//   and sack_orm.texture, so those ship too.
// - manifest.json: the DataVersionBuild and the SHA-1 of goatman1.json it was built
//   from. The server ships these files only while data/dataversionbuild.txt matches
//   (Krampus then falls back to the plain goatman model).
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const args = process.argv.slice(2);
const arg = (name, fallback) => { const i = args.indexOf(`--${name}`); return i === -1 ? fallback : args[i + 1]; };
const SRC = arg('src', 'D:/D2RModding/data/data');
const OUT = 'data/krampus';

export const KRAMPUS_TOKEN = 'd2rr_krampus';
export const SACK_JSON = 'data/hd/d2rr/krampus/krampus_sack.json';
export const SACK_MODEL = 'data/hd/bvt/models/skin_sphere.model';
export const SACK_TEXTURES = ['data/hd/d2rr/krampus/sack_alb.texture', 'data/hd/d2rr/krampus/sack_orm.texture'];
export const GOATMAN_VARIANT = 'data/hd/character/enemy/goatman1/goatman1_variant.json';
export const KRAMPUS_VARIANT = 'data/hd/d2rr/krampus/d2rr_krampus_variant.json';

/**
 * Frost-white. A goat-man's clan colour is a VariantColorTransform picked by its
 * monstats TransLvl (0-4 -> level0-level4) in goatman1_variant.json. Each has three
 * ColorTransforms for the channels of the ktint masks: Red covers the whole body
 * (fur, skin, horns), Green the lighter mottled patches (face, chest, fur
 * highlights), Blue is unused (the masks are two-channel BC5) and set neutral. Vanilla's grey clan
 * (level4) desaturates Red toward a grey tint; Krampus does the same toward an icy
 * white-blue, brightened, with whiter patches. Every level gets it, so he is white
 * whichever clan his donor was. Not enough alone: see FROST_UNIQUE.
 */
const FROST = {
  Red: { colorAdjustment: { x: 0, y: -1, z: 0.55, w: 1 }, colorTint: { x: 0.84, y: 0.93, z: 1, w: 1 } },
  Green: { colorAdjustment: { x: 0, y: -1, z: 0.8, w: 1 }, colorTint: { x: 0.95, y: 0.98, z: 1, w: 1 } },
  // Unused by the masks; neutral, so no clan colour can leak through.
  Blue: { colorAdjustment: { x: 0, y: 0, z: 0, w: 1 }, colorTint: { x: 0, y: 0, z: 0, w: 0 } },
};

/**
 * Superuniques are coloured over their clan colour by entry Utrans of the game's
 * randtransforms.json (one transform for the whole body), so in play he was the replaced
 * superunique's green, cyan or blue. Entry KRAMPUS_UTRANS (src/lib/randomizer/mutations/
 * krampus.ts) is plain in vanilla and frost-white here. Ordinary unique monsters roll an
 * entry at random, so now and then one is frost-white too. The goat-man's fur and skin
 * are dark (median luminance 58 of 255), hence the strong brightness (z). NOT SEEN IN GAME yet.
 */
export const RANDTRANSFORMS = 'data/hd/global/palette/randtransforms.json';
export const KRAMPUS_UTRANS = 28;
const FROST_UNIQUE = { colorAdjustment: { x: 0, y: -1, z: 2, w: 1 }, colorTint: { x: 0.9, y: 0.96, z: 1, w: 1 } };

/** The game's randtransforms.json with the frost-white entry. */
export function krampusRandTransforms(vanilla) {
  const table = structuredClone(vanilla);
  const entry = table.transforms[KRAMPUS_UTRANS];
  const { x, y, z } = entry?.colorAdjustment ?? {};
  if (table.transforms.length !== 30 || x || y || z || entry.colorTint.w) throw new Error(`randtransforms.json: entry ${KRAMPUS_UTRANS} is not the plain one expected`);
  Object.assign(entry, structuredClone(FROST_UNIQUE));
  return table;
}

/** goatman1_variant.json -> Krampus's own table, every clan level frost-white. */
export function krampusVariant(goatmanVariant) {
  const variant = structuredClone(goatmanVariant);
  let levels = 0;
  for (const entry of variant.entries) {
    if (!/^level\d$/.test(entry.name)) continue;
    levels++;
    entry.transforms.forEach((t, i) => {
      const frost = FROST[['Red', 'Green', 'Blue'][i]];
      if (frost) Object.assign(t, structuredClone(frost));
    });
  }
  if (levels !== 5) throw new Error(`goatman1_variant.json: expected level0-level4, found ${levels}`);
  return variant;
}

/**
 * Whole-body scale. Collision (monstats2 SizeX/SizeY) is unchanged. 1.45 at first;
 * 15% smaller once he carried the sack (it made him look too big).
 */
export const KRAMPUS_SCALE = 1.23;
/**
 * Sack on the back, in neck_bind_jnt space (goatman1 body ~6.6 units tall; in the
 * bind pose the neck sits at y 5.3, its frame tilted ~23° forward and scaled 0.82,
 * body facing +z). Measured against the body offline (bind pose) and checked in
 * town (idle, walking): at scale 4 and (0, −0.6, −0.25) the sack's front half sat
 * inside his back and shoulders; at (0, 0.3, −2) it floated off his idle hunch;
 * scale 3.2 at (0, 0, −1.0) rests it on his back, and (0, 0, −1.3) keeps a margin
 * for the walk and attack swings without floating. See docs/krampus.md.
 */
export const SACK_ATTACH = {
  bone: 'neck_bind_jnt',
  translation: { x: 0, y: 0, z: -1.3 },
  rotation: { x: 0, y: 0, z: 0 },
  scale: 3.2,
};

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const sha1 = (buf) => crypto.createHash('sha1').update(buf).digest('hex');

export function sackUnit() {
  return {
    dependencies: {
      particles: [], models: [{ path: SACK_MODEL }], skeletons: [], animations: [],
      textures: SACK_TEXTURES.map(p => ({ path: p })), physics: [], json: [], variantdata: [], objecteffects: [], other: [],
    },
    type: 'UnitDefinition', name: 'd2rr_krampus_sack',
    entities: [
      { type: 'Entity', name: 'root_entity', id: 3910000000, components: [
        { type: 'UnitRootComponent', name: 'root_entity_UnitRootComponent', state_machine_filename: '',
          doNotInheritRotation: false, rotationOverride: { x: 0, y: 0, z: 0, w: 1 }, doNotUseHDHeight: false,
          hideAllMeshWhenInOpenedMode: false, onCreateEventName: '', animations: [] }] },
      { type: 'Entity', name: 'model_entity', id: 3910000001, components: [
        { type: 'ModelDefinitionComponent', name: 'model_entity_ModelDefinitionComponent', filename: SACK_MODEL,
          visibleLayers: 1, lightMask: 19, shadowMask: 3, ghostShadows: false, floorModel: false,
          terrainBlendEnableYUpBlend: false, terrainBlendMode: 1 }] },
    ],
  };
}

/** goatman1.json → the Krampus unit. `attach` and `scale` are parameters so test builds can try variants. */
export function krampusUnit(goatman, { attach = SACK_ATTACH, scale = KRAMPUS_SCALE, name = KRAMPUS_TOKEN, sackJson = SACK_JSON } = {}) {
  const unit = structuredClone(goatman);
  unit.name = name;
  const deps = unit.dependencies;
  const addDep = (kind, p) => { if (!deps[kind].some(d => d.path === p)) deps[kind].push({ path: p }); };
  // His own colour table (frost-white); the goat-men keep the vanilla one.
  deps.variantdata = deps.variantdata.map(d => (d.path === GOATMAN_VARIANT ? { path: KRAMPUS_VARIANT } : d));
  const variantDef = unit.entities.flatMap(e => e.components).find(c => c.type === 'VariantDefinitionComponent');
  if (!variantDef || variantDef.filename !== GOATMAN_VARIANT) throw new Error('goatman1.json: no goatman1 VariantDefinitionComponent');
  variantDef.filename = KRAMPUS_VARIANT;
  addDep('json', sackJson);
  addDep('models', SACK_MODEL);
  for (const t of SACK_TEXTURES) addDep('textures', t);

  const root = unit.entities.find(e => e.components.some(c => c.type === 'UnitRootComponent'));
  if (!root) throw new Error('goatman1.json has no root entity');
  if (root.components.some(c => c.type === 'TransformDefinitionComponent')) throw new Error('goatman1.json root already has a transform');
  root.components.push({
    type: 'TransformDefinitionComponent', name: 'entity_root_TransformDefinition',
    position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: scale, y: scale, z: scale }, inheritOnlyPosition: false,
  });

  const torso = unit.entities.find(e => e.name === 'entity_torso');
  const variant = torso?.components.find(c => c.type === 'UnitPartComponent')?.variant ?? 'lit';
  const s = attach.scale;
  unit.entities.push({ type: 'Entity', name: 'entity_d2rr_krampus_sack', id: 3910000010, components: [
    { type: 'UnitPartComponent', name: 'entity_d2rr_krampus_sack_UnitPart', part: 'torso', variant },
    { type: 'UnitAttachmentComponent', name: 'entity_d2rr_krampus_sack_UnitAttachment', filename: sackJson,
      overrideBoneName: attach.bone, orientTowardBoneName: '',
      attachmentTransform: { type: 'Transform', name: 'entity_d2rr_krampus_sack_attachmentTransform',
        translation: attach.translation, rotation: attach.rotation, scale: { x: s, y: s, z: s } },
      attachmentStateMachineFilename: '', part: 'torso', variant },
  ] });
  return unit;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/').replace(/^\//, '')}`) {
  const srcPath = `${SRC}/hd/character/enemy/goatman1.json`;
  const raw = fs.readFileSync(srcPath);
  const goatman = readJson(srcPath);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${KRAMPUS_TOKEN}.json`), JSON.stringify(krampusUnit(goatman)));
  fs.writeFileSync(path.join(OUT, 'krampus_sack.json'), JSON.stringify(sackUnit()));
  const variantPath = `${SRC}/hd/character/enemy/goatman1/goatman1_variant.json`;
  const variantRaw = fs.readFileSync(variantPath);
  fs.writeFileSync(path.join(OUT, 'd2rr_krampus_variant.json'), JSON.stringify(krampusVariant(readJson(variantPath))));
  const randPath = `${SRC}/hd/global/palette/randtransforms.json`;
  const randRaw = fs.readFileSync(randPath);
  fs.writeFileSync(path.join(OUT, 'randtransforms.json'), JSON.stringify(krampusRandTransforms(readJson(randPath))));
  const dataVersionBuild = fs.readFileSync('data/dataversionbuild.txt', 'utf8').trim();
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({
    dataVersionBuild,
    sources: { 'data/hd/character/enemy/goatman1.json': sha1(raw), [GOATMAN_VARIANT]: sha1(variantRaw), [RANDTRANSFORMS]: sha1(randRaw) },
    attach: SACK_ATTACH, scale: KRAMPUS_SCALE,
  }, null, 2) + '\n');
  console.log(`Wrote ${OUT}/${KRAMPUS_TOKEN}.json, krampus_sack.json, d2rr_krampus_variant.json, randtransforms.json, manifest.json (build ${dataVersionBuild})`);
}
