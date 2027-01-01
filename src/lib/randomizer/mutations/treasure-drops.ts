import type { MutationContext } from './index';

/**
 * Adds one extra item to what monsters drop, at a chosen chance per kill, without moving
 * anything they already drop. Shared by Krampus Is Coming (Wrapped Presents) and
 * Heartbreaker (Hearts).
 */

type Table = { headers: string[]; rows: string[][] };

const column = (t: Table, who: string) => (name: string) => {
  const i = t.headers.indexOf(name);
  if (i === -1) throw new Error(`${who}: treasureclassex.txt has no ${name} column`);
  return i;
};

/**
 * Inserts treasure classes at the top of the file (after the first row, whose id 0 the
 * game treats as no treasure class). The game resolves an entry's name while reading the
 * file from top to bottom (D2MOO DATATBLS_LoadTreasureClassExTxt), so it silently ignores
 * an entry naming a class defined further down; vanilla never has one.
 */
export function insertTreasureClasses(t: Table, who: string, classes: readonly (readonly [string, Record<string, string>])[]): void {
  const col = column(t, who);
  let at = 1;
  for (const [name, cells] of classes) {
    if (t.rows.some(r => r[0] === name)) throw new Error(`${who}: applied twice`);
    const row = t.headers.map(() => '');
    row[0] = name;
    for (const [c, v] of Object.entries(cells)) row[col(c)] = v;
    if (t.headers.includes('*eol')) row[col('*eol')] = '0';
    t.rows.splice(at++, 0, row);
  }
}

export interface ExtraDrop {
  /** For error messages. */
  who: string;
  /** What a weighted class lists: an item code, or a treasure class that always drops the item. */
  item: string;
  /** The "1 in N" treasure class a fixed-pick class lists (insertTreasureClasses). */
  chanceTc: (n: number) => string;
  /** 1 in N for a monstats treasure class column, or null to leave that column's class alone. */
  monster: (id: string, column: string) => number | null;
  /** 1 in N for a superunique's treasure class column. */
  superunique: (column: string) => number;
  /**
   * Multiplies every weight in a class by this, so the chance lands close to 1 in N.
   * Absent: the smallest whole-number weights, which can be a third off (December's mod).
   */
  scale?: number;
  /** Treasure classes to leave alone. */
  skip: (tc: string) => boolean;
}

/**
 * The drop goes into every treasure class a monster or superunique names, and the rest of
 * its upgrade group. A class named at two chances gets the better one.
 */
export function addExtraDrop(ctx: Pick<MutationContext, 'treasureclass' | 'monstats' | 'superuniques'>, drop: ExtraDrop): void {
  const { rows: tr } = ctx.treasureclass;
  const col = column(ctx.treasureclass, drop.who);
  const byName = new Map(tr.map(r => [r[0], r]));
  const odds = new Map<string, number>(); // treasure class -> 1 in N (smallest N wins)
  const want = (tc: string, n: number | null) => {
    if (!tc || n === null || drop.skip(tc)) return;
    if (!byName.has(tc)) throw new Error(`${drop.who}: treasure class ${tc} not found`);
    odds.set(tc, Math.min(odds.get(tc) ?? Infinity, n));
  };
  const { headers: mh, rows: mr } = ctx.monstats;
  const tcCols = mh.filter(h => /^TreasureClass/.test(h));
  for (const row of mr) for (const c of tcCols) want(row[mh.indexOf(c)], drop.monster(row[0], c));
  const { headers: sh, rows: sr } = ctx.superuniques;
  for (const row of sr) for (const c of sh.filter(h => /^TC/.test(h))) want(row[sh.indexOf(c)], drop.superunique(c));

  // A monster above its treasure class's level is upgraded within the group, so the
  // whole group gets the same odds.
  const groupOf = (r: string[]) => r[col('group')];
  for (const [tc, n] of [...odds]) {
    const g = groupOf(byName.get(tc)!);
    if (!g) continue;
    for (const r of tr) if (groupOf(r) === g) want(r[0], n);
  }

  const slots = Array.from({ length: 10 }, (_, i) => i + 1);
  for (const [tc, n] of odds) {
    const row = byName.get(tc)!;
    const used = slots.filter(i => row[col(`Item${i}`)]);
    if (used.length >= slots.length) throw new Error(`${drop.who}: treasure class ${tc} has no free item slot`);
    const picks = Number(row[col('Picks')]) || 0;
    if (picks < 0) {
      // Each entry drops Prob times, in order, until |Picks| drops: insert the extra one
      // first and count it, so every original entry still drops as before.
      for (let i = used.length; i >= 1; i--) {
        row[col(`Item${i + 1}`)] = row[col(`Item${i}`)];
        row[col(`Prob${i + 1}`)] = row[col(`Prob${i}`)];
      }
      row[col('Item1')] = drop.chanceTc(n);
      row[col('Prob1')] = '1';
      row[col('Picks')] = String(picks - 1);
    } else {
      // Weighted picks. With total weight W (items + NoDrop) scaled by k and the extra item
      // at weight m, one pick finds it with m / (kW + m), a kill with about Picks times
      // that. Scale up (m = 1) when Picks / W is above the target, else raise m.
      const weight = (Number(row[col('NoDrop')]) || 0) + used.reduce((t, i) => t + (Number(row[col(`Prob${i}`)]) || 0), 0);
      const p = Math.max(1, picks), target = 1 / n;
      let k = 1, m = 1;
      if (drop.scale) {
        k = drop.scale;
        const perPick = 1 - (1 - target) ** (1 / p);
        m = Math.max(1, Math.round((perPick * k * weight) / (1 - perPick)));
      } else if (p / weight >= target) k = Math.max(1, Math.round(p / (target * weight)));
      else m = Math.max(1, Math.round((target * weight) / p));
      if (k > 1) {
        if (row[col('NoDrop')]) row[col('NoDrop')] = String(Number(row[col('NoDrop')]) * k);
        for (const i of used) row[col(`Prob${i}`)] = String((Number(row[col(`Prob${i}`)]) || 0) * k);
      }
      row[col(`Item${used.length + 1}`)] = drop.item;
      row[col(`Prob${used.length + 1}`)] = String(m);
    }
  }
}
