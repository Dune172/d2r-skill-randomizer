import type { MutationContext } from './index';
import { QUEST_SUPERUNIQUES } from './holy-cow';

/**
 * Soulmates — a boss no longer leads a crowd. It comes with more bosses.
 *
 * HOW A BOSS PACK SPAWNS (D2MOO MONSTERUNIQUE_SpawnMinions; d2rAI-toolkit agrees for D2R):
 * a random unique gets 3–6 followers of its monstats minion1, or of its own class when
 * that is blank; a superunique gets superuniques MinGrp–MaxGrp, plus 1 in Nightmare and
 * 2 in Hell. The 3–6 is fixed in code. Followers already run the boss's own list of
 * modifiers. They are weaker for two reasons, both in data:
 *  - monumod.txt's constants column has separate, lower follower values for life, damage,
 *    attack rating and elemental damage. They are set to the boss's values here;
 *  - they drop an ordinary monster's treasure class. So each monster that can lead a pack
 *    gets a partner row, a copy whose ordinary treasure classes are its boss ones, and
 *    minion1 points at it.
 * Champion packs (the other 20% of random specials) are already 2–4 specials with no
 * followers, take no minions, and are left alone.
 *
 * WHAT A PARTNER LACKS. These belong to the pack's leader in code: a random boss name
 * (partners get one of PARTNER_NAMES), the modifiers' immunities, Multiple Shots,
 * Teleportation, Spectral Hit, and the sparks and death bursts of the enchanted
 * modifiers. Partners do take Extra Strong, Extra Fast and the elemental damage.
 *
 * MONSTERS WITH A PARTY. Fallen, shamans, overseers, mummies and the like use minion1 for
 * the followers ORDINARY ones spawn with (PartyMin–PartyMax), so changing it would put
 * boss loot in every ordinary group. They get a leader row as well: a copy with no party
 * whose minion1 is the partner. Superuniques take it in every difficulty. Random bosses
 * take it from levels.txt umon*, which the game reads on Normal only; in Nightmare and
 * Hell those leaders keep their usual followers, at boss strength but with their usual loot.
 *
 * FETISH SHAMANS turn into their minion1 when they die: the fetish under the rider
 * (SplEndDeath 1, D2MOO MONSTERMODE_EndDeath). A leader's minion1 is its partner, so it
 * would rise again as another boss; leaders simply die. Partners keep the vanilla fetish.
 *
 * QUEST SUPERUNIQUES keep their own rows; only their follower count and the follower
 * strength change. NOT SEEN IN GAME yet.
 */

export const PARTNER_PREFIX = 'd2rr_mate_';
export const LEADER_PREFIX = 'd2rr_lead_';

/** Partners of a superunique that had a crowd, before the game adds 1 (Nightmare) or 2 (Hell). */
export const PARTNER_COUNT = { min: 2, max: 3 } as const;

/** Monster string key → name. One per partner row, handed out in order. */
export const PARTNER_NAMES: readonly { key: string; name: string }[] = [
  'Soulmate', 'Old Flame', 'Secret Admirer', 'Better Half', 'Jilted Lover',
  'Sweetheart', 'Heartbreaker', 'Significant Other', 'Blind Date', 'Childhood Crush',
].map((name, i) => ({ key: `D2RR_Partner${i}`, name }));

/** monumod.txt ids: follower constant ← boss constant. */
export const FOLLOWER_CONSTANTS: readonly (readonly [follower: number, boss: number])[] = [
  [1, 7], [2, 8], [3, 9],       // life, per difficulty
  [12, 13], [14, 15],           // attack rating; damage (Extra Strong)
  [16, 28], [17, 29], [18, 30], // elemental minimum damage, per difficulty
  [19, 31], [20, 32], [21, 33], // elemental maximum damage, per difficulty
];

const DIFFS = ['', '(N)', '(H)'];
/** monstats SplEndDeath: on death the monster becomes its minion1. */
const TURNS_INTO_MINION = '1';
const LOOT: readonly (readonly [to: string, from: string])[] = DIFFS.flatMap(d => [
  [`TreasureClass${d}`, `TreasureClassUnique${d}`],
  [`TreasureClassDesecrated${d}`, `TreasureClassDesecratedUnique${d}`],
] as const);

export function applySoulmates(ctx: MutationContext): void {
  const { headers: h, rows } = ctx.monstats;
  const column = (headers: string[], name: string, file: string) => {
    const i = headers.indexOf(name);
    if (i === -1) throw new Error(`Soulmates: ${file} has no ${name} column`);
    return i;
  };
  const col = (name: string) => column(h, name, 'monstats.txt');
  const [idCol, hcCol, nextCol, nameCol, minion1, minion2, partyMin, partyMax] =
    ['Id', '*hcIdx', 'NextInClass', 'NameStr', 'minion1', 'minion2', 'PartyMin', 'PartyMax'].map(col);
  const splEndDeath = col('SplEndDeath');
  const loot = LOOT.map(([to, from]) => [col(to), col(from)] as const);

  // ── Followers as strong as their boss ──────────────────────────────────────
  const { headers: uh, rows: ur } = ctx.monumod;
  const [umodId, constants] = ['id', 'constants'].map(n => column(uh, n, 'monumod.txt'));
  const umod = (id: number) => {
    const row = ur.find(r => r[umodId] === String(id));
    if (!row) throw new Error(`Soulmates: monumod.txt has no row ${id}`);
    return row;
  };
  for (const [follower, boss] of FOLLOWER_CONSTANTS) umod(follower)[constants] = umod(boss)[constants];

  // ── Partner and leader rows ────────────────────────────────────────────────
  const byId = new Map(rows.map(r => [r[idCol], r]));
  let nextHcIdx = Math.max(...rows.map(r => Number(r[hcCol]) || 0)) + 1;
  let partners = 0;
  const copy = (source: string[], id: string) => {
    const row = [...source];
    row[idCol] = id;
    row[hcCol] = String(nextHcIdx++);
    row[nextCol] = '';
    for (const c of [minion1, minion2, partyMin, partyMax, col('SetBoss'), col('BossXfer')]) row[c] = '';
    rows.push(row);
    byId.set(id, row);
    if (ctx.monsterGraphics) ctx.monsterGraphics[id] = ctx.monsterGraphics[source[idCol]] ?? source[idCol];
    ctx.monsterCopies?.push({ id, source: source[idCol] });
    return row;
  };

  /** monster id → the row that leads its boss packs (itself, unless it has a party). */
  const leaders = new Map<string, string>();
  const leaderOf = (id: string): string => {
    const known = leaders.get(id);
    if (known) return known;
    const row = byId.get(id);
    // No boss treasure class: a scripted monster (the Ancients, Baal's lackeys), not a pack leader.
    if (!row || !row[col('TreasureClassUnique')]) { leaders.set(id, id); return id; }
    const hasParty = Boolean(row[minion1]);
    const leader = hasParty ? copy(row, LEADER_PREFIX + id) : row;
    const partner = copy(row, PARTNER_PREFIX + id);
    for (const [to, from] of loot) partner[to] = row[from] || row[to];
    partner[nameCol] = PARTNER_NAMES[partners++ % PARTNER_NAMES.length].key;
    if (row[splEndDeath] === TURNS_INTO_MINION) {
      partner[minion1] = row[minion1];
      leader[splEndDeath] = '';
    }
    leader[minion1] = partner[idCol];
    leaders.set(id, leader[idCol]);
    return leader[idCol];
  };

  // ── Random bosses: everything the areas can spawn ──────────────────────────
  const { headers: lh, rows: lr } = ctx.levels;
  const ordinary = lh.flatMap((c, i) => /^n?mon\d+$/.test(c) ? [i] : []);
  const unique = lh.flatMap((c, i) => /^umon\d+$/.test(c) ? [i] : []);
  if (!ordinary.length || !unique.length) throw new Error('Soulmates: levels.txt is not loaded');
  const [placespawn, spawn] = ['placespawn', 'spawn'].map(col);
  for (const area of lr) {
    for (const i of ordinary) {
      const row = byId.get(area[i]);
      if (!row) continue;
      // A nest (Foul Crow Nest) is replaced by the monster it spawns most of the time.
      for (const id of row[placespawn] === '1' && row[spawn] ? [area[i], row[spawn]] : [area[i]]) leaderOf(id);
    }
    for (const i of unique) if (byId.has(area[i])) area[i] = leaderOf(area[i]);
  }

  // ── Superuniques ───────────────────────────────────────────────────────────
  const { headers: sh, rows: sr } = ctx.superuniques;
  const [suName, suClass, minGrp, maxGrp] = ['Superunique', 'Class', 'MinGrp', 'MaxGrp'].map(n => column(sh, n, 'superuniques.txt'));
  for (const su of sr) {
    // 0 followers: a boss that fights alone, or whose helpers the game scripts.
    if (!su[suClass] || !(Number(su[maxGrp]) > 0)) continue;
    su[minGrp] = String(PARTNER_COUNT.min);
    su[maxGrp] = String(PARTNER_COUNT.max);
    if (!QUEST_SUPERUNIQUES.has(su[suName])) su[suClass] = leaderOf(su[suClass]);
  }
}
