import type { MutationContext } from './index';

const STAT_PER_LEVEL = 3;      // vanilla: 5
const NODROP_MULT = 0.5;       // halve NoDrop → items drop more often
const QUALITY_COLS = ['Unique', 'Set', 'Rare'];

/**
 * Treasure-class Unique/Set/Rare value. The game cuts each item's quality roll to
 * (1 − value/1024) of its size, so higher values mean better odds, and 1024 is the top
 * of the scale. A blank cell is 0: no cut.
 *
 * Vanilla champion and unique-monster item classes (Act N Citem/Uitem) use 800 (a level-30
 * unique ≈ 1.2% per item); 950 ≈ 3.5% (about 3×). Rows already above 950 (boss drops,
 * 983–1024) keep their value, so no drop gets worse.
 *
 * Challenges before 18 used 1200 on every row that had a value. That is past the 1024
 * scale, so the roll goes negative and the result depends on how the game handles it;
 * those challenges keep it so their archive downloads match the runs played on them.
 */
export const DEAD_RECKONING_QUALITY = 950;
const LEGACY_QUALITY = 1200;
export const DEAD_RECKONING_QUALITY_FROM_CHALLENGE = 18;

/**
 * Regular monsters' item classes (Act N H2H A and the like) have no value at all, so the
 * rule above, which only raises rows that have one, left them at base-game odds. 683 cuts
 * the roll to a third: uniques, set items and rares about 3× as likely, as for champions.
 * Only a class no chain below reaches a row with a value gets it (see regularMonsterTcs).
 */
export const DEAD_RECKONING_REGULAR_QUALITY = 683;
export const DEAD_RECKONING_REGULAR_FROM_CHALLENGE = 19;

/** The quality value for a challenge number (0 = a Generate page pick). */
export function deadReckoningQuality(weekNumber: number): number {
  return weekNumber === 0 || weekNumber >= DEAD_RECKONING_QUALITY_FROM_CHALLENGE
    ? DEAD_RECKONING_QUALITY : LEGACY_QUALITY;
}

/** Whether regular monsters get a quality value for a challenge number (0 = Generate). */
export function deadReckoningBoostsRegular(weekNumber: number): boolean {
  return weekNumber === 0 || weekNumber >= DEAD_RECKONING_REGULAR_FROM_CHALLENGE;
}

const MONSTER_TC_COLS = ['TreasureClass', 'TreasureClass(N)', 'TreasureClass(H)'];

/**
 * Names of the treasure classes regular monsters drop from (monstats TreasureClass,
 * TreasureClass(N), TreasureClass(H)) that have no Unique/Set/Rare value and from which
 * no chain reaches a row that has one. That keeps out Duriel, the Smith, Griswold and the
 * like, whose drops lead to a 983 or 800 row: a value at their top could only lower them.
 */
export function regularMonsterTcs(
  monstats: { headers: string[]; rows: string[][] },
  treasureclass: { headers: string[]; rows: string[][] },
): Set<string> {
  const th = treasureclass.headers;
  const qualityIdxs = QUALITY_COLS.map(c => th.indexOf(c)).filter(i => i !== -1);
  const itemIdxs = th.map((h, i) => (/^Item\d+$/.test(h) ? i : -1)).filter(i => i !== -1);
  const byName = new Map(treasureclass.rows.map(r => [r[0], r]));
  const hasValue = (r: string[]) => qualityIdxs.some(i => parseInt(r[i], 10) > 0);

  const memo = new Map<string, boolean>();
  const reachesValue = (name: string): boolean => {
    const known = memo.get(name);
    if (known !== undefined) return known;
    memo.set(name, false); // a cycle adds nothing
    const row = byName.get(name);
    let found = false;
    if (row) {
      if (hasValue(row)) found = true;
      for (const i of itemIdxs) {
        if (found) break;
        const item = (row[i] ?? '').replace(/^"|"$/g, '').split(',')[0];
        if (item && reachesValue(item)) found = true;
      }
    }
    memo.set(name, found);
    return found;
  };

  const out = new Set<string>();
  for (const col of MONSTER_TC_COLS) {
    const idx = monstats.headers.indexOf(col);
    if (idx === -1) continue;
    for (const r of monstats.rows) {
      const name = r[idx];
      if (name && byName.has(name) && !reachesValue(name)) out.add(name);
    }
  }
  return out;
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
  // Found before any row changes, from the tables as the lineup hands them over.
  const regular = deadReckoningBoostsRegular(ctx.weekNumber ?? 0)
    ? regularMonsterTcs(ctx.monstats, ctx.treasureclass) : new Set<string>();

  for (const row of tr) {
    // Halve NoDrop so items drop more frequently
    if (noDropIdx !== -1) {
      const noDrop = parseInt(row[noDropIdx], 10);
      if (!isNaN(noDrop) && noDrop > 0)
        row[noDropIdx] = String(Math.max(1, Math.round(noDrop * NODROP_MULT)));
    }

    // Regular monsters' classes had no value: give them one (and not the 950 below)
    if (regular.has(row[0])) {
      for (const idx of qualityIdxs) row[idx] = String(DEAD_RECKONING_REGULAR_QUALITY);
      continue;
    }

    // Raise Unique/Set/Rare to the quality value (legacy: overwrite every row)
    for (const idx of qualityIdxs) {
      const val = parseInt(row[idx], 10);
      if (!isNaN(val) && val > 0 && (legacy || val < quality))
        row[idx] = String(quality);
    }
  }
}
