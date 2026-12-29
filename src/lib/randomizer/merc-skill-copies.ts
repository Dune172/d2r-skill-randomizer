/**
 * Mercenary skill copies: a mercenary keeps a skill the seed substituted.
 *
 * Substitution overwrites a dropped skill's skills.txt row with another skill's
 * mechanics (the player's tree slot now casts the substitute). hireling.txt names
 * skills by that row, so a mercenary pointed at a substituted Jab would perform the
 * substitute and freeze (v0.355). Stripping the skill (v0.356-v0.357) unfroze it but
 * left the Act II mercenary with nothing but its aura.
 *
 * Instead, each substituted mercenary skill gets a copy of its vanilla row appended
 * to skills.txt ("Mercenary Jab") with a vanilla skilldesc row of its own, and the
 * mercenary's slot names the copy. The copy has no charclass, like the game's own
 * monster copies (Korlic's Bash), so no class tree, save file or +class-skills item
 * sees it, and it sits after every existing row, so no skill id moves. The
 * mercenary panel draws it with HireableIconCel, which the caller points at the
 * vanilla icon.
 *
 * A skill a mercenary uses in sequence mode (hireling Mode 14: the Act II Jab) also
 * needs its animation sequence, which the game takes from the mercenary monster's own
 * monstats.txt slot for that skill (act2hire: Skill1 Jab, Sk1mode seq_act2guardjab).
 * With no slot for the skill, the mercenary picks it and then stands still (v0.360).
 * pointMercenaryMonstatsAtCopies renames that slot to the copy.
 */

type Table = { headers: string[]; rows: string[][] };

export const mercCopyName = (skill: string) => `Mercenary ${skill}`;
export const mercCopyDesc = (skilldesc: string) => `mercenary ${skilldesc}`;

export interface MercSkillCopy {
  /** The vanilla skill name the mercenary used. */
  skill: string;
  /** The appended skills.txt row the mercenary now uses. */
  copy: string;
  /** The vanilla skill's charclass and skilldesc, for the icon. */
  charclass: string;
  skilldesc: string;
  /** The appended skilldesc.txt row. */
  copyDesc: string;
}

/** Copies a row from one table onto another table's columns, by header name. */
function remapRow(from: Table, row: string[], to: Table): string[] {
  return to.headers.map(h => {
    const i = from.headers.indexOf(h);
    return i === -1 ? '' : row[i] ?? '';
  });
}

/**
 * Points every hireling.txt slot naming a substituted skill at a vanilla copy, and
 * appends the copies to skills.txt and skilldesc.txt. Slots `keep` accepts (an aura
 * slot whose substituted row now holds an aura) and skills in `exclude` (a challenge
 * rule bans them everywhere) are left for the caller to keep or strip. Returns the
 * copies made, one per skill.
 */
export function addMercenarySkillCopies(args: {
  hireling: Table;
  skills: Table;
  skilldesc: Table;
  vanillaSkills: Table;
  vanillaSkilldesc: Table;
  substituted: ReadonlySet<string>;
  exclude: ReadonlySet<string>;
  keep: (skill: string, mode: string) => boolean;
}): MercSkillCopy[] {
  const { hireling, skills, skilldesc, vanillaSkills, vanillaSkilldesc, substituted, exclude, keep } = args;
  const copies = new Map<string, MercSkillCopy>();
  const col = (t: Table, name: string) => t.headers.indexOf(name);

  const copyFor = (skill: string): MercSkillCopy | null => {
    const existing = copies.get(skill);
    if (existing) return existing;
    const vRow = vanillaSkills.rows.find(r => r[0] === skill);
    if (!vRow) return null;
    const skilldescName = vRow[col(vanillaSkills, 'skilldesc')] ?? '';
    const vDesc = vanillaSkilldesc.rows.find(r => r[0] === skilldescName);
    if (!vDesc) return null;
    const copy = mercCopyName(skill);
    const copyDesc = mercCopyDesc(skilldescName);
    if (skills.rows.some(r => r[0] === copy) || skilldesc.rows.some(r => r[0] === copyDesc)) return null;

    const row = remapRow(vanillaSkills, vRow, skills);
    const set = (name: string, value: string) => { const i = col(skills, name); if (i !== -1) row[i] = value; };
    row[0] = copy;
    set('*Id', String(skills.rows.length)); // the game reads the physical row; *Id is a label
    set('charclass', '');
    set('skilldesc', copyDesc);
    for (const req of ['reqskill1', 'reqskill2', 'reqskill3']) set(req, '');
    skills.rows.push(row);

    const desc = remapRow(vanillaSkilldesc, vDesc, skilldesc);
    desc[0] = copyDesc;
    for (const name of ['SkillPage', 'SkillRow', 'SkillColumn']) {
      const i = col(skilldesc, name);
      if (i !== -1) desc[i] = '0';
    }
    skilldesc.rows.push(desc);

    const made = { skill, copy, charclass: vRow[col(vanillaSkills, 'charclass')] ?? '', skilldesc: skilldescName, copyDesc };
    copies.set(skill, made);
    return made;
  };

  for (let i = 1; i <= 6; i++) {
    const sCol = col(hireling, `Skill${i}`);
    const mCol = col(hireling, `Mode${i}`);
    if (sCol === -1) continue;
    for (const row of hireling.rows) {
      const name = row[sCol]?.trim();
      if (!name || !substituted.has(name) || exclude.has(name)) continue;
      if (keep(name, mCol === -1 ? '' : row[mCol]?.trim() ?? '')) continue;
      const made = copyFor(name);
      if (made) row[sCol] = made.copy;
    }
  }
  // A copy's formulas (synergies such as Fire Ball's skill('Fire Bolt'.blvl)) read the
  // mercenary's level in a named skill: where that skill is copied too, the mercenary
  // holds the copy, so the formula names the copy.
  const copyRows = new Set([...copies.values()].map(c => c.copy));
  for (const row of skills.rows) {
    if (!copyRows.has(row[0])) continue;
    for (let i = 1; i < row.length; i++) {
      if (!row[i]?.includes("skill('")) continue;
      row[i] = row[i].replace(/skill\('([^']+)'\./g, (m, name: string) => {
        const c = copies.get(name);
        return c ? `skill('${c.copy}'.` : m;
      });
    }
  }
  return [...copies.values()];
}

/**
 * Renames, in each mercenary's monstats.txt row (hireling.txt Class is the row index),
 * every Skill1-8 slot naming a copied skill to the copy, keeping its Sk*mode sequence
 * and Sk*lvl. Without it the strip of substituted monster skills blanks the slot and
 * a sequence-mode skill has no animation to run. Returns the slots renamed.
 */
export function pointMercenaryMonstatsAtCopies(
  monstats: Table,
  hireling: Table,
  copies: readonly MercSkillCopy[],
): number {
  if (copies.length === 0) return 0;
  const copyOf = new Map(copies.map(c => [c.skill, c.copy]));
  const classCol = hireling.headers.indexOf('Class');
  if (classCol === -1) return 0;
  const mercRows = new Set(hireling.rows.map(r => Number(r[classCol])).filter(n => Number.isInteger(n) && n >= 0));
  const skillCols = [1, 2, 3, 4, 5, 6, 7, 8].map(i => monstats.headers.indexOf(`Skill${i}`)).filter(c => c !== -1);
  let renamed = 0;
  for (const index of mercRows) {
    const row = monstats.rows[index];
    if (!row) continue;
    for (const c of skillCols) {
      const copy = copyOf.get(row[c]?.trim() ?? '');
      if (copy) { row[c] = copy; renamed++; }
    }
  }
  return renamed;
}

/**
 * Points every monster that names one of `skills` at its copy, keeping the slot's own
 * sequence and level. For skills whose row was changed but not substituted (SWING_JAB in
 * skills-writer.ts): Duriel, the beetles and the lancers keep the vanilla Jab.
 */
export function pointMonstersAtCopies(monstats: Table, skills: ReadonlySet<string>, copies: readonly MercSkillCopy[]): number {
  const copyOf = new Map(copies.filter(c => skills.has(c.skill)).map(c => [c.skill, c.copy]));
  const skillCols = [1, 2, 3, 4, 5, 6, 7, 8].map(i => monstats.headers.indexOf(`Skill${i}`)).filter(c => c !== -1);
  let renamed = 0;
  for (const row of monstats.rows) for (const c of skillCols) {
    const copy = copyOf.get(row[c]?.trim() ?? '');
    if (copy) { row[c] = copy; renamed++; }
  }
  return renamed;
}

/**
 * Points every missiles.txt row whose Skill names a copied skill at the copy. A missile
 * takes its damage from the skill its Skill column names, at the owner's level in that
 * skill (race-mode.ts), so the copy's missiles would otherwise read the substituted row
 * (another skill's damage) at a level the mercenary does not have: Mercenary Inferno's
 * flames, Mercenary Fire Ball's fireball. The original skill was dropped, so no player
 * skill fires these missiles any more; the monster skills that share them (MonFireArrow,
 * Baal's lightning) took their numbers from the vanilla row, which the copy is. Returns
 * the rows changed.
 */
export function pointMissilesAtCopies(missiles: Table, copies: readonly MercSkillCopy[]): number {
  if (copies.length === 0) return 0;
  const copyOf = new Map(copies.map(c => [c.skill, c.copy]));
  const col = missiles.headers.indexOf('Skill');
  if (col === -1) return 0;
  let changed = 0;
  for (const row of missiles.rows) {
    const copy = copyOf.get(row[col]?.trim() ?? '');
    if (copy) { row[col] = copy; changed++; }
  }
  return changed;
}
