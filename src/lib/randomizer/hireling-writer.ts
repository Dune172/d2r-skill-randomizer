import { SkillEntry, SkillPlacement } from './types';
import { SeededRNG } from './seed';

/**
 * Assign randomized attack skills and a random paladin aura to every hireling
 * subtype, tiered by Act and Difficulty.
 *
 * ATTACK SKILLS (Mode=4, 7, 14)
 * Attack pools are built from ALL randomized placements, filtered by weapon type.
 * Skills are tiered by row:
 *   - Normal Acts 1–3 (Diff=1): rows 1–2
 *   - Normal Act 4–5  (Diff=1): rows 2–3
 *   - Nightmare/Hell  (Diff≥2): any row
 *
 * AURA (Mode=1)
 * Tier pools are built from all randomized paladin placements:
 *   - Normal Acts 1–2 (Diff=1): rows 1–2
 *   - Normal Acts 3–4 (Diff=1): rows 3–4
 *   - Normal Act 5    (Diff=1): rows 4–5
 *   - Nightmare/Hell  (Diff≥2): any row
 *
 * Desert Mercenaries already have an aura in Skill2 (Mode=1); we replace it
 * in-place, preserving the existing Level and LvlPerLvl progression values.
 * Every other hireling keeps all its vanilla skills and gets the aura in the
 * first empty slot after them (vanilla uses at most 3 of the 6). Until v79 the
 * aura replaced the last attack skill (a Rogue lost Fire Arrow, a fire Iron Wolf
 * Fire Ball, a Barbarian Frenzy or Stun). Only a row with all six slots filled
 * would still give up its last attack slot.
 *
 * Holy Shield sets a state like an aura but is not one (skills.txt aura=0, and
 * skills-writer.ts clears its aurastate): a roll that lands on it takes a real
 * aura from the same pool instead, with no extra RNG draw, so other rolls stay put.
 *
 * Mode=5 (passive/utility) slots are never touched.
 *
 * ICON DISPLAY
 * D2R's hiring panel uses `equivalentcharclass` from hireling.txt to pick the
 * icon sprite. When empty it falls back to the skill's `charclass` in skills.txt
 * (which after randomization equals the skill's targetClass). We clear
 * `equivalentcharclass` for all rows so the panel always opens the correct
 * targetClass sprite, giving correct icons for any skill from any class.
 *
 * Modifies hireling rows in-place.
 */
export function writeHirelingRows(
  headers: string[],
  rows: string[][],
  placements: SkillPlacement[],
  rng: SeededRNG,
  options: { aura: boolean; skills: boolean } = { aura: true, skills: true },
): Set<string> {
  const assignedSkills = new Set<string>();

  // Clear equivalentcharclass for all rows so D2R uses the skill's own charclass
  // (= targetClass) to pick the icon sprite in the hiring panel.
  const eqCharclassCol = headers.indexOf('equivalentcharclass');
  if (eqCharclassCol >= 0) {
    for (const row of rows) {
      row[eqCharclassCol] = '';
    }
  }

  if (!options.aura && !options.skills) return assignedSkills;

  // ── Helper predicates ─────────────────────────────────────────────────────

  function hasType(skill: SkillEntry, type: string): boolean {
    return skill.itypea1 === type || skill.itypea2 === type || skill.itypea3 === type;
  }

  /** A skill is "attackable" if it is not an aura, not a passive, and not
   *  restricted to shapeshifted form. */
  function isAttackable(skill: SkillEntry): boolean {
    return !skill.aurastate && !skill.passiveitype && skill.restrict !== 2;
  }

  function dedup(names: string[]): string[] {
    return [...new Set(names)];
  }

  const ELEM_TYPES = new Set(['fire', 'cold', 'ltng']);

  // ── Build attack tier maps from ALL placements ────────────────────────────

  function buildRowMap(
    predicate: (skill: SkillEntry) => boolean,
  ): Map<number, string[]> {
    const rowMap = new Map<number, string[]>();
    for (const p of placements) {
      if (!predicate(p.skill)) continue;
      if (!rowMap.has(p.row)) rowMap.set(p.row, []);
      rowMap.get(p.row)!.push(p.skill.skill);
    }
    return rowMap;
  }

  const attackRowMaps: Record<string, Map<number, string[]>> = {
    'Rogue Scout':      buildRowMap(s => isAttackable(s) && hasType(s, 'miss') && s.weapsel !== 3),
    'Desert Mercenary': buildRowMap(s => isAttackable(s) && (hasType(s, 'spea') || hasType(s, 'mele')) && s.weapsel !== 3),
    'Eastern Sorceror': buildRowMap(s => isAttackable(s) && ELEM_TYPES.has(s.etype ?? '') && !s.itypea1 && !s.itypea2 && !s.itypea3 && !s.itypeb1 && s.weapsel !== 3),
    'Barbarian_2hs':    buildRowMap(s => isAttackable(s) && hasType(s, 'mele') && s.weapsel !== 3),
    'Barbarian_1hs':    buildRowMap(s => isAttackable(s) && hasType(s, 'mele')),
  };

  function getAttackRowMap(hireling: string, subType: string): Map<number, string[]> {
    if (hireling === 'Barbarian') {
      return subType.startsWith('1hs') ? attackRowMaps['Barbarian_1hs'] : attackRowMaps['Barbarian_2hs'];
    }
    return attackRowMaps[hireling] ?? new Map();
  }

  // Build a tier pool from a row map using the same act/diff logic as auras.
  function buildTierPool(rowMap: Map<number, string[]>, act: number, diff: number): string[] {
    const allRows = [...rowMap.values()].flat();
    if (allRows.length === 0) return [];

    const getRows = (...rowNums: number[]): string[] => {
      const r = rowNums.flatMap(n => rowMap.get(n) ?? []);
      return r.length > 0 ? r : allRows; // fallback to all rows if tier is empty
    };

    let pool: string[];
    if (diff >= 2)     pool = allRows;
    else if (act >= 4) pool = getRows(2, 3);
    else               pool = getRows(1, 2);

    return pool.length > 0 ? pool : allRows;
  }

  // ── Build aura pools from randomized paladin placements ───────────────────
  // Only include original paladin auras (aurastate non-empty, charclass 'pal').
  // Group by placement.row (1–6) — the row in the randomized skill tree.

  const byRow = new Map<number, string[]>(); // row → [skill names]
  const notAura = new Set<string>(); // Holy Shield (and substitutes carrying it)
  for (const p of placements) {
    if (p.skill.charclass === 'pal' && p.skill.aurastate) {
      if (p.skill.aurastate === 'holyshield') notAura.add(p.skill.skill);
      const row = p.row;
      if (!byRow.has(row)) byRow.set(row, []);
      byRow.get(row)!.push(p.skill.skill);
    }
  }

  const poolAll: string[] = [];
  for (const names of byRow.values()) poolAll.push(...names);

  function buildAuraPool(...auraRows: number[]): string[] {
    const pool: string[] = [];
    for (const r of auraRows) {
      const names = byRow.get(r);
      if (names) pool.push(...names);
    }
    return pool.length > 0 ? pool : poolAll;
  }

  if (poolAll.length === 0) {
    console.warn('hireling-writer: no paladin auras found in placements, skipping hireling aura assignment');
    return assignedSkills;
  }

  // ── Resolve column indices ────────────────────────────────────────────────
  const actCol  = headers.indexOf('Act');
  const diffCol = headers.indexOf('Difficulty');
  const lvlCol  = headers.indexOf('Level');
  const hirCol  = headers.indexOf('Hireling');
  const subCol  = headers.indexOf('*SubType');

  // Skill slot columns: Skill1..6, Mode1..6, Chance1..6, ChancePerLvl1..6, Level1..6, LvlPerLvl1..6
  const slotCols: Array<{
    skill: number; mode: number; chance: number; chancePerLvl: number; level: number; lvlPerLvl: number;
  }> = [];
  for (let i = 1; i <= 6; i++) {
    slotCols.push({
      skill:        headers.indexOf(`Skill${i}`),
      mode:         headers.indexOf(`Mode${i}`),
      chance:       headers.indexOf(`Chance${i}`),
      chancePerLvl: headers.indexOf(`ChancePerLvl${i}`),
      level:        headers.indexOf(`Level${i}`),
      lvlPerLvl:    headers.indexOf(`LvlPerLvl${i}`),
    });
  }

  // Attack mode values that we replace
  const ATTACK_MODES = new Set(['4', '7', '14']);

  // ── Group rows by (Hireling, SubType) ────────────────────────────────────
  const groups = new Map<string, number[]>();
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const key = `${row[hirCol]}||${row[subCol]}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(i);
  }

  // ── Process each group ────────────────────────────────────────────────────
  for (const [, indices] of groups) {
    const firstRow = rows[indices[0]];
    const hireling = firstRow[hirCol];
    const subType  = firstRow[subCol];
    const act      = parseInt(firstRow[actCol]  || '0', 10);
    const diff     = parseInt(firstRow[diffCol] || '1', 10);

    // ── STEP 1: Attack skill assignment (Mode=4/7/14) ─────────────────────
    if (options.skills) {
      const rowMap = getAttackRowMap(hireling, subType);
      const tierPool = dedup(buildTierPool(rowMap, act, diff));

      if (tierPool.length === 0) {
        console.warn(`hireling-writer: no attack pool for hireling "${hireling}" subType "${subType}", skipping attack randomization`);
      } else {
        // Identify which slot indices (0-based) are attack slots in this group.
        // Scan ALL rows in the group so we catch slots that appear only in some
        // rows (e.g. Rogue Scout Skill3 which is absent in lower-level rows).
        const attackSlotSet = new Set<number>();
        for (const ri of indices) {
          const r = rows[ri];
          for (let s = 0; s < slotCols.length; s++) {
            const cols = slotCols[s];
            if (
              cols.skill !== -1 && cols.mode !== -1 &&
              r[cols.skill] &&
              ATTACK_MODES.has(r[cols.mode])
            ) {
              attackSlotSet.add(s);
            }
          }
        }
        const attackSlotIndices = [...attackSlotSet].sort((a, b) => a - b);

        // Pick one skill per attack slot index (independent rolls → varied skills)
        const chosenAttacks = new Map<number, string>();
        for (const s of attackSlotIndices) {
          const chosenSkill = tierPool[rng.randInt(0, tierPool.length - 1)];
          chosenAttacks.set(s, chosenSkill);
        }

        // Apply chosen skills to every row in the group, preserving all other columns.
        // Guard per-row: only write if this particular row actually has that slot filled.
        for (const ri of indices) {
          const row = rows[ri];
          for (const s of attackSlotIndices) {
            const cols = slotCols[s];
            if (row[cols.skill] && ATTACK_MODES.has(row[cols.mode])) {
              const chosen = chosenAttacks.get(s)!;
              row[cols.skill] = chosen;
              assignedSkills.add(chosen);
            }
          }
        }
      }
    } // end options.skills

    // ── STEP 2: Aura assignment (Mode=1) ──────────────────────────────────
    if (options.aura) {
      let auraPool: string[];
      if (diff >= 2) {
        auraPool = poolAll;                  // Nightmare/Hell: any row
      } else if (act >= 5) {
        auraPool = buildAuraPool(4, 5);      // Normal Act 5: rows 4–5 (level req 18, 24)
      } else if (act >= 3) {
        auraPool = buildAuraPool(3, 4);      // Normal Acts 3–4: rows 3–4 (level req 12, 18)
      } else {
        auraPool = buildAuraPool(1, 2);      // Normal Acts 1–2: rows 1–2 (level req 1, 6)
      }

      const roll = rng.randInt(0, auraPool.length - 1);
      let auraName = auraPool[roll];
      if (notAura.has(auraName)) {
        const real = auraPool.filter(n => !notAura.has(n));
        const fallback = real.length > 0 ? real : poolAll.filter(n => !notAura.has(n));
        if (fallback.length > 0) auraName = fallback[roll % fallback.length];
      }
      assignedSkills.add(auraName);

      for (let gi = 0; gi < indices.length; gi++) {
        const ri = indices[gi];
        const row = rows[ri];
        const isLast = gi === indices.length - 1;

        const hiringLevel = parseInt(row[lvlCol] || '1', 10);

        // Try to find an existing always-on aura slot (Mode=1) to replace
        let targetSlotIdx = -1;
        for (let s = 0; s < slotCols.length; s++) {
          const cols = slotCols[s];
          if (cols.mode !== -1 && row[cols.mode] === '1') {
            targetSlotIdx = s;
            break;
          }
        }

        if (targetSlotIdx !== -1) {
          // Replace existing aura slot in-place, preserving Level/LvlPerLvl
          const cols = slotCols[targetSlotIdx];
          row[cols.skill] = auraName;
          // Mode, Chance, ChancePerLvl, Level and LvlPerLvl stay as-is
        } else {
          // The first empty slot after the last filled one: the mercenary keeps every
          // vanilla skill (the game stops reading skills at the first empty slot, so the
          // aura must follow them without a gap).
          let lastFilled = -1;
          for (let s = 0; s < slotCols.length; s++) {
            if (slotCols[s].skill !== -1 && row[slotCols[s].skill]) lastFilled = s;
          }
          const free = lastFilled + 1 < slotCols.length && slotCols[lastFilled + 1].skill !== -1
            ? lastFilled + 1 : -1;
          if (free !== -1 && lastFilled !== -1) {
            const cols = slotCols[free];
            row[cols.skill]        = auraName;
            row[cols.mode]         = '1';
            row[cols.chance]       = '10';
            row[cols.chancePerLvl] = '0';
            row[cols.level]        = String(Math.max(1, Math.floor(hiringLevel / 4)));
            row[cols.lvlPerLvl]    = isLast ? '0' : '10'; // match vanilla Desert Merc LvlPerLvl=10
            continue;
          }
          // All six slots filled: replace the LAST filled attack slot (Mode ∈ {4,7,14}).
          let lastAttackSlotIdx = -1;
          for (let s = slotCols.length - 1; s >= 0; s--) {
            const cols = slotCols[s];
            if (
              cols.skill !== -1 && cols.mode !== -1 &&
              row[cols.skill] &&
              ATTACK_MODES.has(row[cols.mode])
            ) {
              lastAttackSlotIdx = s;
              break;
            }
          }
          if (lastAttackSlotIdx === -1) continue; // no attack slots → skip this row

          const cols = slotCols[lastAttackSlotIdx];
          row[cols.skill]        = auraName;
          row[cols.mode]         = '1';
          row[cols.chance]       = '10';
          row[cols.chancePerLvl] = '0';
          row[cols.level]        = String(Math.max(1, Math.floor(hiringLevel / 4)));
          row[cols.lvlPerLvl]    = isLast ? '0' : '10'; // match vanilla Desert Merc LvlPerLvl=10
        }
      }
    } // end options.aura
  }

  return assignedSkills;
}
