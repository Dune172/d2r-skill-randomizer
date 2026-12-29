import type { SkillSubstitute } from './skill-placer';

/**
 * What each substituted skills.txt row really runs: dropped skill name -> the skill whose
 * mechanics its row carries. Rows that were not substituted are absent.
 *
 * Replays generateMod's in-place row overwrite, in list order: each dropped row copies its
 * source row as it stands at that moment. A source that was itself overwritten EARLIER
 * passes on what it received; one overwritten LATER (Race Mode turns a kept substitute's
 * source into Prayer afterwards) does not.
 */
export function resolveMechanics(substitutes: readonly SkillSubstitute[]): Map<string, string> {
  const mechanicsOf = new Map<string, string>();
  for (const sub of substitutes) {
    const source = sub.sourceSkill.skill;
    mechanicsOf.set(sub.droppedSkill.skill, mechanicsOf.get(source) ?? source);
  }
  return mechanicsOf;
}
