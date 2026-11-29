import type { MutationContext } from './index';

const STAT_PER_LEVEL = 3;      // vanilla: 5
const NODROP_MULT = 0.5;       // halve NoDrop → items drop more often
const QUALITY_COLS = ['Unique', 'Set', 'Rare'];

/**
 * Treasure-class Unique/Set/Rare value. The game cuts each item's quality roll to
 * (1 − value/1024) of its size, so higher values mean better odds, and 1024 is the top
 * of the scale. Vanilla monsters use 800 (a level-30 unique ≈ 1.2% per item).
 *
 * 950 ≈ 3.5% for that item (about 3× vanilla). Rows already above 950 (boss drops,
 * 983–1024) keep their value, so no drop gets worse.
 *
 * Challenges before 18 used 1200 on every row. That is past the 1024 scale, so the roll
 * goes negative and the result depends on how the game handles it; those challenges
 * keep it so their archive downloads match the runs played on them.
 */
export const DEAD_RECKONING_QUALITY = 950;
const LEGACY_QUALITY = 1200;
export const DEAD_RECKONING_QUALITY_FROM_CHALLENGE = 18;

/** The quality value for a challenge number (0 = a Generate page pick). */
export function deadReckoningQuality(weekNumber: number): number {
  return weekNumber === 0 || weekNumber >= DEAD_RECKONING_QUALITY_FROM_CHALLENGE
    ? DEAD_RECKONING_QUALITY : LEGACY_QUALITY;
}

export function applyDeadReckoning(ctx: MutationContext): void {
  // Reduce stat points per level (vanilla 5 → 3)
  const { headers: ch, rows: cr } = ctx.charstats;
  const statIdx = ch.indexOf('StatPerLevel');
  if (statIdx !== -1) {
    for (const row of cr) {
      const val = parseInt(row[statIdx], 10);
      if (!isNaN(val) && val > 0)
        row[statIdx] = String(STAT_PER_LEVEL);
    }
  }

  // Treasure class modifications
  const { headers: th, rows: tr } = ctx.treasureclass;
  const noDropIdx = th.indexOf('NoDrop');
  const qualityIdxs = QUALITY_COLS.map(c => th.indexOf(c)).filter(i => i !== -1);
  const quality = deadReckoningQuality(ctx.weekNumber ?? 0);
  const legacy = quality === LEGACY_QUALITY;

  for (const row of tr) {
    // Halve NoDrop so items drop more frequently
    if (noDropIdx !== -1) {
      const noDrop = parseInt(row[noDropIdx], 10);
      if (!isNaN(noDrop) && noDrop > 0)
        row[noDropIdx] = String(Math.max(1, Math.round(noDrop * NODROP_MULT)));
    }

    // Raise Unique/Set/Rare to the quality value (legacy: overwrite every row)
    for (const idx of qualityIdxs) {
      const val = parseInt(row[idx], 10);
      if (!isNaN(val) && val > 0 && (legacy || val < quality))
        row[idx] = String(quality);
    }
  }
}
