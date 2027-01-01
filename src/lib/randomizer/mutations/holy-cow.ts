import type { MutationContext } from './index';

/**
 * Holy Cow — the act bosses and the super uniques become Hell Bovines.
 *
 * ACT BOSSES keep their own AI, stats and every skill, so each fight still
 * feels like itself: Andariel's poison spray, Duriel's charge and Holy Freeze,
 * Mephisto's novas, Diablo's fire and lightning, Baal's tentacles. Only the
 * body changes (Code EC / MonStatsEx hellbovine / HD 'cowking', which is the
 * Pumpkin King during Autumn Towns). The cow model has just A1/A2/WL/NU/GH/DT
 * animations, so:
 *   - every skill cast in a mode the cow lacks (S1–S4, SC, BL) is moved onto A2/A1.
 *     Spells fire on the cow's attack event; vanilla already casts spells from
 *     A1 (Andariel's poison bolt, Baal's cold missiles);
 *   - their scripted sequences (seq_* in monseq.txt: Duriel's charge, jab and smite,
 *     Andariel's spray, Diablo's run and firewall, Baal's inferno) are
 *     rewritten onto cow modes with frames wrapped into the cow's frame counts;
 *   - skill SLOTS are never reordered or removed: boss AIs address skills by slot.
 * Quest, seal and portal scripts key on the boss's monstats row or the superunique's
 * hcIdx, and neither changes.
 * All five kits were playtested on a cow body (Sept 2026).
 *
 * SUPER UNIQUES outside the quest scripts become cow CLONES of their own
 * class row: they keep that row's level, life, damage, resistances and loot
 * (pointing Class straight at hellbovine would put a cow-level monster in Act 1
 * Normal), keep their superunique enchantments, and fight as cows (cow melee
 * AI; only aura skills, which need no animation, are kept). Their packs share
 * the clone class, so each one leads a herd. The clones also take the cow's
 * creature type (bovine), so Hunting Season treats the herds as beasts.
 */

const COW = 'hellbovine';
/** Id prefix of the superunique clones: d2rr_cow_<class>. */
export const COW_CLONE_PREFIX = 'd2rr_cow_';
// Hell Bovine (token EC) modes and frames per direction, from animdata.d2.
const COW_FRAMES: Record<string, number> = { A1: 19, A2: 19, WL: 8, NU: 10, GH: 5, DT: 14, DD: 1, KB: 1 };
const MODE_MAP: Record<string, string> = { SC: 'A2', S1: 'A2', S2: 'A2', S3: 'A2', S4: 'A2', SQ: 'A2', BL: 'A1', RN: 'WL' };

export const COW_BOSSES = ['andariel', 'duriel', 'mephisto', 'diablo', 'baalcrab', 'baalclone'];

/**
 * Super uniques whose quest or scripted role depends on their own class. The Countess is
 * here because the game gives her a special AI state of her own when she spawns.
 */
export const QUEST_SUPERUNIQUES = new Set([
  'The Countess', 'Griswold', 'Radament', 'The Summoner', 'The Smith', 'The Feature Creep',
  'Ismail Vilehand', 'Geleb Flamefinger', 'Bremm Sparkfist', 'Toorc Icefist', 'Wyand Voidfinger', 'Maffer Dragonhand',
  'Siege Boss', 'Ancient Barbarian 1', 'Ancient Barbarian 2', 'Ancient Barbarian 3', 'Nihlathak Boss',
  'The Cow King', 'Baal Subject 1', 'Baal Subject 2', 'Baal Subject 3', 'Baal Subject 4', 'Baal Subject 5',
]);

// Hardcoded special behaviours tied to the original body/animations.
const SPECIAL_COLS = ['SplEndDeath', 'SplGetModeChart', 'SplEndGeneric', 'SplClientEnd'];
const AI_COLS = ['AI', ...['aip1', 'aip2', 'aip3', 'aip4', 'aip5', 'aip6', 'aip7', 'aip8'].flatMap(c => [c, `${c}(N)`, `${c}(H)`])];
const TYPE_COLS = ['MonType', 'lUndead', 'hUndead', 'demon'];
const MISSILE_COLS = ['MissA1', 'MissA2', 'MissS1', 'MissS2', 'MissS3', 'MissS4', 'MissC', 'MissSQ'];

export function applyHolyCow(ctx: MutationContext): void {
  const { headers: h, rows } = ctx.monstats;
  const col = (name: string) => h.indexOf(name);
  const byId = new Map(rows.map(r => [r[0], r]));
  const cow = byId.get(COW);
  if (!cow) throw new Error('Holy Cow: monstats has no hellbovine row');

  const setFromCow = (row: string[], names: string[]) => {
    for (const n of names) { const i = col(n); if (i !== -1) row[i] = cow[i]; }
  };
  // Body and animation set of the cow; every stat column stays.
  const cowBody = (row: string[]) => {
    setFromCow(row, ['Code', 'MonStatsEx']);
    for (const n of SPECIAL_COLS) { const i = col(n); if (i !== -1) row[i] = cow[i]; }
  };

  // ── Act bosses: cow body, own AI and full kit ──────────────────────────────
  const sequences = new Set<string>();
  for (const id of COW_BOSSES) {
    const row = byId.get(id);
    if (!row) continue;
    cowBody(row);
    for (let k = 1; k <= 8; k++) {
      const i = col(`Sk${k}mode`);
      const mode = row[i];
      if (!mode) continue;
      if (mode.startsWith('seq_')) sequences.add(mode);
      else if (!(mode in COW_FRAMES)) row[i] = MODE_MAP[mode] ?? 'A2';
    }
    if (ctx.monsterGraphics) ctx.monsterGraphics[id] = 'cowking';
  }

  if (ctx.monseq) {
    const [s, m, f] = ['sequence', 'mode', 'frame'].map(n => ctx.monseq!.headers.indexOf(n));
    for (const r of ctx.monseq.rows) {
      if (!sequences.has(r[s])) continue;
      const mode = r[m] in COW_FRAMES ? r[m] : (MODE_MAP[r[m]] ?? 'A2');
      r[m] = mode;
      r[f] = String(Number(r[f]) % COW_FRAMES[mode]);
    }
  }

  // ── Super uniques: cow clones of their own class ───────────────────────────
  const { headers: sh, rows: srows } = ctx.superuniques;
  const [sName, sClass] = [sh.indexOf('Superunique'), sh.indexOf('Class')];
  let nextHcIdx = Math.max(...rows.map(r => Number(r[1]) || 0)) + 1;
  const clones = new Map<string, string>();
  for (const su of srows) {
    const cls = su[sClass];
    const source = byId.get(cls);
    if (!source || QUEST_SUPERUNIQUES.has(su[sName])) continue;
    let cloneId = clones.get(cls);
    if (!cloneId) {
      cloneId = COW_CLONE_PREFIX + cls;
      const clone = [...source];
      clone[0] = cloneId;
      clone[1] = String(nextHcIdx++);
      clone[col('BaseId')] = cloneId;
      clone[col('NextInClass')] = '';
      for (const n of ['minion1', 'minion2']) {
        const i = col(n);
        if (i !== -1 && clone[i] === cls) clone[i] = cloneId;
      }
      cowBody(clone);
      // They are cows now: cow AI, and the cow's creature type, so Hunting
      // Season counts the herds as game and undead/demon bonuses no longer apply.
      setFromCow(clone, [...AI_COLS, ...MISSILE_COLS, 'rangedtype', ...TYPE_COLS]);
      // Cow melee AI drives it; keep only auras (mode NU needs no animation).
      for (let k = 1; k <= 8; k++) {
        const [si, mi, li] = [col(`Skill${k}`), col(`Sk${k}mode`), col(`Sk${k}lvl`)];
        if (clone[si] && clone[mi] !== 'NU') { clone[si] = ''; clone[mi] = ''; clone[li] = ''; }
      }
      rows.push(clone);
      byId.set(cloneId, clone);
      clones.set(cls, cloneId);
      if (ctx.monsterGraphics) ctx.monsterGraphics[cloneId] = COW;
    }
    su[sClass] = cloneId;
  }
}
