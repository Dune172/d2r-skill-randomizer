/**
 * Superunique auras that survive the skill shuffle.
 *
 * The Aura Enchanted modifier (monumod 30) gives a boss one of seven Paladin auras BY
 * SKILL ID, fixed in the game's code (D2MOO MONSTERUNIQUE_UMod30_AuraEnchanted: Might,
 * Holy Fire, Blessed Aim, Holy Freeze, Conviction, Fanaticism, and Holy Shock from
 * monster level 20; Lord De Seis always Fanaticism). reorderSkillsRows moves class
 * skills to new rows on every seed, so those ids name whatever skill sits there now:
 * on challenge 18 they held Vigor, Mace Mastery and five non-aura skills. Lord De Seis,
 * Bremm Sparkfist, The Feature Creep (Hephasto) and every random boss that rolled the
 * modifier got a random skill instead of an aura.
 *
 * So the modifier goes, and the superuniques that had it get a real aura another way:
 * a monprop.txt "aura" property naming the aura's row in THIS seed's skills.txt (as
 * Krampus's Holy Freeze does). monprop is per monstats row, and Bremm's and De Seis's
 * rows are every Council member's and every Oblivion Knight's, so each gets its own copy
 * of its row to carry the property. Hephasto keeps his row (the game starts the Hellforge
 * quest by his row, D2MOO MONSTERSPAWN case MONSTER_HEPHASTO), which only he uses.
 * Random bosses can no longer roll Aura Enchanted (monumod enabled 0): no aura, but no
 * stray skill either.
 *
 * Archipelago tells super-unique kills apart by monstats row (tools/ap-client
 * ids.SuperUniqueFor), so there the copies are not made: Bremm and De Seis keep the
 * modifier as before.
 */
import { createRNG } from '@/lib/randomizer/seed';

interface Table { headers: string[]; rows: string[][] }

export const AURA_ENCHANTED_UMOD = '30';

/** The modifier's auras, with its level formula (monster level / divisor, 1–99). */
export const AURA_ENCHANTED_SKILLS: readonly { skill: string; minLevel: number; divisor: number }[] = [
  { skill: 'Might', minLevel: 0, divisor: 6 },
  { skill: 'Holy Fire', minLevel: 0, divisor: 6 },
  { skill: 'Blessed Aim', minLevel: 0, divisor: 5 },
  { skill: 'Holy Freeze', minLevel: 0, divisor: 7 },
  { skill: 'Conviction', minLevel: 0, divisor: 8 },
  { skill: 'Fanaticism', minLevel: 0, divisor: 8 },
  { skill: 'Holy Shock', minLevel: 20, divisor: 8 },
];

/** Superuniques whose aura the game fixes (D2MOO: De Seis takes index 5). */
const FIXED_AURA: Readonly<Record<string, string>> = { 'Lord De Seis': 'Fanaticism' };

/** Rows the game recognises by row, and that only this superunique uses: no copy. */
const OWN_ROW = new Set(['hephasto']);

const LEVEL_COLS = ['Level', 'Level(N)', 'Level(H)'];
const MONPROP_DIFFS = ['', ' (N)', ' (H)'];
const MOD_COLS = ['Mod1', 'Mod2', 'Mod3'];

export const auraMonsterId = (superunique: string) => `d2rr_aura_${superunique.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

/** `copyOf`: the monstats row the superunique's own copy was made from (none for OWN_ROW). */
export interface SuperuniqueAura { superunique: string; monster: string; aura: string; levels: number[]; copyOf?: string }

/**
 * Applies the above. Run after the mutations (Krampus takes over superunique slots) and
 * after the skill rows have their final order. `graphics` (monster id → HD token) gets an
 * entry per copy. Returns what each superunique now carries.
 */
export function applySuperuniqueAuras(t: {
  seed: number;
  monstats: Table;
  superuniques: Table;
  monumod: Table;
  monprop: Table;
  skills: Table;
  graphics: Record<string, string>;
  /** Skills whose rows hold another skill's mechanics this seed. */
  substituted: ReadonlySet<string>;
  archipelago: boolean;
}): SuperuniqueAura[] {
  const col = (tb: Table, name: string, file: string) => {
    const i = tb.headers.indexOf(name);
    if (i === -1) throw new Error(`monster auras: ${file} has no ${name} column`);
    return i;
  };

  // Random bosses stop rolling the modifier.
  const umodId = col(t.monumod, 'id', 'monumod.txt'), enabled = col(t.monumod, 'enabled', 'monumod.txt');
  const umod = t.monumod.rows.find(r => r[umodId] === AURA_ENCHANTED_UMOD);
  if (!umod) throw new Error('monster auras: monumod.txt has no Aura Enchanted row');
  umod[enabled] = '0';

  const auraCol = col(t.skills, 'aura', 'skills.txt');
  const skillRow = new Map(t.skills.rows.map((r, i) => [r[0], i]));
  const usable = (name: string) => {
    const i = skillRow.get(name);
    return i !== undefined && t.skills.rows[i][auraCol] === '1' && !t.substituted.has(name);
  };


  const [mId, mHc, mNext, mMinion, mProp] = ['Id', '*hcIdx', 'NextInClass', 'minion1', 'MonProp'].map(c => col(t.monstats, c, 'monstats.txt'));
  const levelCols = LEVEL_COLS.map(c => col(t.monstats, c, 'monstats.txt'));
  const [suKey, suClass] = ['Superunique', 'Class'].map(c => col(t.superuniques, c, 'superuniques.txt'));
  const modCols = MOD_COLS.map(c => col(t.superuniques, c, 'superuniques.txt'));
  const pIdCol = 0;
  const pCol = (name: string) => col(t.monprop, name, 'monprop.txt');
  const propSlots = t.monprop.headers.filter(h => /^prop\d+$/.test(h)).length;

  const rng = createRNG(t.seed ^ 0x41555241); // 'AURA'
  let nextHc = Math.max(...t.monstats.rows.map(r => Number(r[mHc]) || 0)) + 1;
  const out: SuperuniqueAura[] = [];

  for (const su of t.superuniques.rows) {
    const mods = modCols.filter(c => su[c] === AURA_ENCHANTED_UMOD);
    if (!mods.length) continue;
    const name = su[suKey];
    const classRow = t.monstats.rows.find(r => r[mId] === su[suClass]);
    if (!classRow) throw new Error(`monster auras: ${name}'s class ${su[suClass]} not found`);
    const ownRow = OWN_ROW.has(classRow[mId]);
    if (!ownRow && t.archipelago) continue;

    // Rolled whether or not it is used, so one superunique's choice never moves another's.
    const roll = rng.randInt(0, AURA_ENCHANTED_SKILLS.length - 1);
    const fixed = FIXED_AURA[name];
    const level = Number(classRow[levelCols[0]]) || 1;
    const candidates = AURA_ENCHANTED_SKILLS.filter(a => a.minLevel <= level && usable(a.skill));
    const pick = fixed && usable(fixed)
      ? AURA_ENCHANTED_SKILLS.find(a => a.skill === fixed)!
      : candidates.length ? candidates[roll % candidates.length] : undefined;
    for (const c of mods) su[c] = '0';
    if (!pick) continue; // no aura left un-substituted: no modifier rather than a stray skill

    let target = classRow;
    if (!ownRow) {
      target = [...classRow];
      target[mId] = auraMonsterId(name);
      target[mHc] = String(nextHc++);
      target[mNext] = '';
      // Its minions stay ordinary members of the class (vanilla spawns the class itself).
      target[mMinion] = classRow[mMinion] || classRow[mId];
      t.monstats.rows.push(target);
      t.graphics[target[mId]] = t.graphics[classRow[mId]] ?? classRow[mId];
      su[suClass] = target[mId];
    }

    const levels = levelCols.map(c => Math.min(99, Math.max(1, Math.floor((Number(target[c]) || 1) / pick.divisor))));
    const propId = auraMonsterId(name);
    const base = t.monprop.rows.find(r => r[pIdCol] === target[mProp]);
    const row = base ? [...base] : t.monprop.headers.map(() => '');
    row[pIdCol] = propId;
    if (!base && t.monprop.headers.includes('*eol')) row[pCol('*eol')] = '0';
    MONPROP_DIFFS.forEach((d, k) => {
      let slot = 1;
      while (slot <= propSlots && row[pCol(`prop${slot}${d}`)]) slot++;
      if (slot > propSlots) throw new Error(`monster auras: no free monprop slot for ${name}`);
      row[pCol(`prop${slot}${d}`)] = 'aura';
      row[pCol(`chance${slot}${d}`)] = '100';
      row[pCol(`par${slot}${d}`)] = String(skillRow.get(pick.skill));
      row[pCol(`min${slot}${d}`)] = String(levels[k]);
      row[pCol(`max${slot}${d}`)] = String(levels[k]);
    });
    t.monprop.rows.push(row);
    target[mProp] = propId;
    out.push({ superunique: name, monster: target[mId], aura: pick.skill, levels, ...(ownRow ? {} : { copyOf: classRow[mId] }) });
  }
  return out;
}
