import fs from 'fs';
import path from 'path';

/**
 * data/hd/missiles/missiles.json maps missile names to HD models. Monster shuffle's private
 * quill projectiles (enemy-randomizer.ts isolateProjectile) are new missiles.txt rows, so
 * without an entry of their own they have no HD model: the hit lands, nothing flies.
 *
 * The game's keys are the missiles.txt names in lower case with spaces as `_` and a `_`
 * between a letter and the digit after it (`spike1` is `spike_1`). `d2rr_spike1` has a digit
 * inside its prefix, so every spelling that rule could give is added; unused ones are ignored.
 */
const VANILLA_PATH = path.join(process.cwd(), 'data', 'hd', 'missiles', 'missiles.json');

const normalize = (name: string) => name.toLowerCase().replace(/ /g, '_');
const splitDigits = (name: string) => normalize(name).replace(/([a-z])(\d)/g, '$1_$2');
const splitLastDigits = (name: string) => normalize(name).replace(/([a-z])(\d+)$/, '$1_$2');

export function buildMissileGraphics(projectiles: readonly { id: string; source: string }[]): string {
  const graphics = JSON.parse(fs.readFileSync(VANILLA_PATH, 'utf8').replace(/^\uFEFF/, '')) as Record<string, unknown>;
  for (const { id, source } of projectiles) {
    const model = graphics[splitDigits(source)];
    if (typeof model !== 'string') throw new Error(`missiles.json: no HD model for ${source}`);
    for (const key of new Set([normalize(id), splitDigits(id), splitLastDigits(id)])) graphics[key] = model;
  }
  return JSON.stringify(graphics, null, 2);
}
