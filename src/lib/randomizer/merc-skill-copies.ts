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
  return [...copies.values()];
}
