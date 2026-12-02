/**
 * Remap numeric skill IDs in monstats.txt Skill1–8 columns.
 *
 * Required after reorderSkillsRows() physically moves skill rows in skills.txt:
 * the engine resolves monster skills by row position, so any stored numeric ID
 * that was shifted must be updated to its new position.
 *
 * Skill IDs not present in idMapping (non-class skills that didn't move) are
 * left unchanged.
 */
export function remapMonstatsSkillIds(
  headers: string[],
  rows: string[][],
  idMapping: Map<number, number>,
): string[][] {
  const skillCols: number[] = [];
  for (let i = 1; i <= 8; i++) {
    const idx = headers.indexOf(`Skill${i}`);
    if (idx !== -1) skillCols.push(idx);
  }
  if (skillCols.length === 0) return rows;

  return rows.map(row => {
    const updated = [...row];
    for (const col of skillCols) {
      const val = updated[col]?.trim();
      if (!val) continue;
      const id = parseInt(val, 10);
      if (isNaN(id)) continue;
      const newId = idMapping.get(id);
      if (newId !== undefined) updated[col] = String(newId);
    }
    return updated;
  });
}

/**
 * Strip from EVERY monster's Skill1-8 any slot whose skill was substituted this
 * seed (its skills.txt row now holds a different skill's mechanics — see the
 * substitute logic in api/randomize/route.ts). Monsters resolve their skills by
 * name and perform them under a hardcoded monster sequence (Sk*mode, e.g.
 * seq_ancientwhirlwind / seq_durieljab / seq_swtigerfist); running a repurposed
 * row's foreign client/server funcs under that sequence crashes the game. This is
 * why fighting the Ancients (Korlic/Whirlwind), Duriel (Jab), or summoning the
 * Assassin's Shadow Warrior/Master could hard-crash on certain seeds.
 *
 * Doing this monster-side keeps player skill trees byte-identical to vanilla
 * generation — placement and the coin-flip/substitute RNG are untouched, so a
 * given seed produces the exact same trees; only the affected monster rows lose a
 * skill. A monster whose only listed skill was substituted simply falls back to
 * its basic attack on that seed.
 *
 * Only substituted skills are removed: a skill that kept its coin flip (or was
 * dropped without a substitute) still has real, monster-castable mechanics and is
 * left in place.
 *
 * Removed slots are blanked IN PLACE; the other skills keep their slot numbers.
 * Monster AIs pick skills by slot (D2MOO AITHINK_Fn044_Duriel: nSkill[0] charge,
 * [1] jab, [2] smite, [3] the Holy Freeze aura it turns on itself), and they skip a
 * slot that is empty (nSkill < 0). Until v77 the survivors were packed to the front,
 * so a seed that substituted Jab left Duriel with Smite as his jab, MonHolyFreeze as
 * his smite and nothing in slot 4: no aura.
 */
export function stripSubstitutedMonsterSkills(
  headers: string[],
  rows: string[][],
  substitutedSkillNames: ReadonlySet<string>,
): string[][] {
  if (substitutedSkillNames.size === 0) return rows;

  // Each skill occupies a (Skill{i}, Sk{i}mode, Sk{i}lvl) triple.
  const slots: { skill: number; mode: number; lvl: number }[] = [];
  for (let i = 1; i <= 8; i++) {
    const skill = headers.indexOf(`Skill${i}`);
    const mode = headers.indexOf(`Sk${i}mode`);
    const lvl = headers.indexOf(`Sk${i}lvl`);
    if (skill !== -1 && mode !== -1 && lvl !== -1) slots.push({ skill, mode, lvl });
  }
  if (slots.length === 0) return rows;

  return rows.map(row => {
    let updated: string[] | null = null;
    for (const s of slots) {
      const name = row[s.skill]?.trim();
      if (!name || !substitutedSkillNames.has(name)) continue;
      updated ??= [...row];
      updated[s.skill] = '';
      updated[s.mode] = '';
      updated[s.lvl] = '';
    }
    return updated ?? row;
  });
}

/**
 * Remove from hireling.txt every mercenary skill whose skills.txt row was substituted
 * this seed. hireling.txt names skills, and a substituted row keeps the name but holds
 * another skill's mechanics (Jab carrying Concentration, Inferno carrying Strafe on
 * challenge 18), which the mercenary then performs under its own attack or cast mode
 * and freezes. The slot is blanked in place, as for monsters (AIs read skills by slot
 * and skip empty ones), so the mercenary's other skills keep their slots. A mercenary
 * whose only attack skill goes (the Act II Jab) uses its normal attack.
 *
 * Returns how many slots were removed.
 */
export function stripSubstitutedHirelingSkills(
  headers: string[],
  rows: string[][],
  substitutedSkillNames: ReadonlySet<string>,
): number {
  const fields = ['Skill', 'Mode', 'Chance', 'ChancePerLvl', 'Level', 'LvlPerLvl'];
  const slots: number[][] = [];
  for (let i = 1; i <= 6; i++) {
    const cols = fields.map(f => headers.indexOf(`${f}${i}`));
    if (cols.includes(-1)) throw new Error(`hireling.txt is missing slot ${i} columns`);
    slots.push(cols);
  }
  let removed = 0;
  for (const row of rows) {
    for (const cols of slots) {
      const name = row[cols[0]]?.trim();
      if (!name || !substitutedSkillNames.has(name)) continue;
      for (const c of cols) row[c] = '';
      removed++;
    }
  }
  return removed;
}
