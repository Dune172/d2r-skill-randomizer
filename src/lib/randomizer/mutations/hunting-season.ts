import type { MutationContext } from './index';
import { EXP_COLS, TC_COL, monsterAct } from '../players-scaler';
import { scaleIntCell } from './util';
import { COW_CLONE_PREFIX } from './holy-cow';

/**
 * Hunting Season — bows, crossbows and throwing weapons hit much harder, and
 * the wild beasts of Sanctuary are bigger game: tougher, worth twice the
 * experience, and dropping champion-grade loot.
 *
 * Weapons: bows and crossbows keep their damage in the two-handed columns;
 * javelins and throwing knives/axes have both a melee and a thrown (mis)
 * range, and both are scaled. Beasts are matched by MonType — animals and
 * vermin, not beast-folk (goatmen, cat-women) or demons. Bosses and uniques
 * keep their own loot tables; only a beast's normal TreasureClass is upgraded
 * to its champion table.
 */

const RANGED_TYPES = new Set(['bow', 'xbow', 'abow', 'jave', 'ajav', 'tkni', 'taxe']);
const WEAPON_DAMAGE_COLS = ['mindam', 'maxdam', '2handmindam', '2handmaxdam', 'minmisdam', 'maxmisdam'];
const WEAPON_DMG_MULT = 1.5;

export const BEAST_TYPES = new Set([
  'quillrat', 'baboon', 'sandleaper', 'clawviper', 'arach', 'scarab', 'sandmaggot', 'mosquito', 'swarm',
  'foulcrow', 'vulture', 'snowyeti', 'batdemon', 'brute', 'bovine',
]);
const HP_COLS = ['minHP', 'maxHP', 'MinHP(N)', 'MaxHP(N)', 'MinHP(H)', 'MaxHP(H)'];
const BEAST_HP_MULT = 1.5;
const BEAST_XP_MULT = 2;
const TC_UPGRADES: [string, string][] = [
  ['TreasureClass', 'TreasureClassChamp'],
  ['TreasureClass(N)', 'TreasureClassChamp(N)'],
  ['TreasureClass(H)', 'TreasureClassChamp(H)'],
];

export function applyHuntingSeason(ctx: MutationContext): void {
  const { headers: wh, rows: wr } = ctx.weapons;
  const typeIdx = wh.indexOf('type');
  const dmgIdxs = WEAPON_DAMAGE_COLS.map(c => wh.indexOf(c)).filter(i => i !== -1);
  for (const row of wr) {
    if (!RANGED_TYPES.has(row[typeIdx])) continue;
    for (const i of dmgIdxs) scaleIntCell(row, i, WEAPON_DMG_MULT);
  }

  const { headers: mh, rows: mr } = ctx.monstats;
  const typeCol = mh.indexOf('MonType');
  const bossIdx = mh.indexOf('boss');
  const tcIdx = mh.indexOf(TC_COL);
  const hpIdxs = HP_COLS.map(c => mh.indexOf(c)).filter(i => i !== -1);
  const expIdxs = EXP_COLS.map(c => mh.indexOf(c)).filter(i => i !== -1);
  const tcPairs = TC_UPGRADES.map(([n, c]) => [mh.indexOf(n), mh.indexOf(c)]).filter(([n, c]) => n !== -1 && c !== -1);
  for (const row of mr) {
    const id = row[0];
    if (!id || !BEAST_TYPES.has(row[typeCol])) continue;
    // Summons, NPCs and critters without an act are not game.
    // Holy Cow's clones take the act of the class they came from.
    if (monsterAct(id.replace(COW_CLONE_PREFIX, ''), row[tcIdx] ?? '', ctx.monsterDestinationActs) === null) continue;
    for (const i of hpIdxs) scaleIntCell(row, i, BEAST_HP_MULT);
    for (const i of expIdxs) scaleIntCell(row, i, BEAST_XP_MULT);
    if (row[bossIdx] === '1') continue;
    for (const [n, c] of tcPairs) if (row[n] && row[c]) row[n] = row[c];
  }
}
