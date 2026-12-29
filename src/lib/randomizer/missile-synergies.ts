import type { SkillPlacement } from './types';
import type { SynergySubstitution } from './synergy-updater';

/**
 * Make missile damage follow the synergies the shuffled tooltips promise.
 *
 * updateSkillsSynergies rewrites the `skill('X'.blvl)` refs of skills.txt and skilldesc.txt,
 * but a missile's damage is not always read from there (D2MOO MISSILE_CalculateDamageData):
 *
 *   - A missile with no `Skill` (Meteor's fire, Immolation Arrow's fire, the Miasma clouds)
 *     uses its own missiles.txt formulas. Those still named the vanilla synergies, which
 *     the shuffle usually puts on another class, where they are worth nothing.
 *     remapMissileSynergies rewrites them.
 *   - A missile with a `Skill` reads that skill's row, whoever fired it. A substitute (Strafe's
 *     row running Fire Ball) fires a missile that names Fire Ball, so it got the synergies
 *     of Fire Ball's class instead of its own. shareSubstituteSynergies adds them.
 *
 * Several skills can share one formula: a skill and its substitutes, or two skills that use
 * the same missile (Meteor and Flame Wave). Each ref then becomes the max() of every host's
 * synergy. The hosts are on different classes and another class's skill is level 0, so
 * each player gets their own; on one class the better one counts, once.
 *
 * Neither function draws random numbers.
 */

interface Table { headers: string[]; rows: string[][] }

/** The game's text field limit for a formula. */
export const MAX_FORMULA_LENGTH = 255;

const LEVEL_REF = /skill\('([^']+)'\.(blvl|lvl)\)/g;
/** Fields the game works out from the row's own level: a substitute must read its own row. */
const OWN_LEVEL_REF = /skill\('([^']+)'\.(len|rng)\)/g;
const SKILL_NAME_REF = /skill\('([^']+)'\./g;
const MISSILE_LINK = /missile\d?$/i;
/** skills.txt formulas a missile reads through its Skill column. */
const MISSILE_READ_FORMULAS = ['DmgSymPerCalc', 'EDmgSymPerCalc', 'ELenSymPerCalc'];

export interface MissileSynergyInput {
  skills: Table;
  placements: readonly SkillPlacement[];
  /** Row name -> the skill whose mechanics it runs (resolveMechanics); absent = its own. */
  mechanicsOf: ReadonlyMap<string, string>;
  /** updateSkillsSynergies' result: the synergies each skill's formulas were given. */
  formula: ReadonlyMap<string, SynergySubstitution>;
  /** updateSkillDescSynergies' picks for synergies only the tooltip names. */
  displayPicks: ReadonlyMap<string, ReadonlyMap<string, string>>;
}

/** The classmate that stands in for vanilla synergy `ref` on `skill`, if it has one. */
function synergyOf(input: MissileSynergyInput, skill: string, ref: string): string | undefined {
  return input.formula.get(skill)?.refToReplacement.get(ref) ?? input.displayPicks.get(skill)?.get(ref);
}

/** `skill('A'.f)`, or nested max() of several. */
function refTo(names: readonly string[], field: string): string {
  return names.map(n => `skill('${n}'.${field})`).reduce((all, one) => `max(${all},${one})`);
}

/** Missile name (lower case) -> the placed skills that can fire it, directly or in a chain. */
function missileHosts(input: MissileSynergyInput, missiles: Table): Map<string, string[]> {
  const linksIn = (headers: string[]) => headers.flatMap((h, i) => i > 0 && MISSILE_LINK.test(h.trim()) ? [i] : []);
  const missileLinks = linksIn(missiles.headers);
  const byName = new Map(missiles.rows.filter(r => r[0]).map(r => [r[0].toLowerCase(), r]));
  const { headers, rows } = input.skills;
  // srvmissilea..c and cltmissilea..d too, but not useServerMissilesOnRemoteClients.
  const skillLinks = headers.flatMap((h, i) => /^(srv|clt)missile[a-d]?$/i.test(h) ? [i] : []);
  const petLinks = headers.flatMap((h, i) => /^sumskill\d$/i.test(h) ? [i] : []);
  const rowBySkill = new Map(rows.map(r => [r[0], r]));

  const hosts = new Map<string, string[]>();
  for (const { skill: { skill } } of input.placements) {
    const row = rowBySkill.get(skill);
    if (!row) continue;
    const firing = [row, ...petLinks.map(i => rowBySkill.get(row[i])).filter(r => r !== undefined)];
    const queue = firing.flatMap(r => skillLinks.map(i => r[i]));
    const seen = new Set<string>();
    while (queue.length > 0) {
      const name = queue.pop()?.trim().toLowerCase();
      const missile = name && !seen.has(name) ? byName.get(name) : undefined;
      if (!name || !missile) continue;
      seen.add(name);
      for (const i of missileLinks) queue.push(missile[i]);
    }
    for (const name of seen) {
      if (!hosts.has(name)) hosts.set(name, []);
      hosts.get(name)!.push(skill);
    }
  }
  return hosts;
}

/**
 * Rewrite the synergy refs in missiles.txt for this seed's trees. Mutates the rows in place
 * and returns how many cells changed. Refs that no host replaces are left alone, as are
 * coefficient refs (`.par9`), like updateSkillsSynergies does.
 */
export function remapMissileSynergies(missiles: Table, input: MissileSynergyInput): number {
  const hosts = missileHosts(input, missiles);
  const mechanics = (skill: string) => input.mechanicsOf.get(skill) ?? skill;
  let changed = 0;
  for (const row of missiles.rows) {
    for (let col = 1; col < row.length; col++) {
      const cell = row[col];
      if (!cell?.includes("skill('")) continue;
      let firedBy = hosts.get(row[0].toLowerCase()) ?? [];
      if (firedBy.length === 0) {
        // Fired by engine code, not by a column (Miasma Bolt's damage over time). Its own
        // skill is the one whose coefficients the formula reads.
        const named = new Set([...cell.matchAll(SKILL_NAME_REF)].map(m => m[1]));
        const levels = new Set([...cell.matchAll(LEVEL_REF)].map(m => m[1]));
        firedBy = input.placements.map(p => p.skill.skill)
          .filter(s => named.has(mechanics(s)) && !levels.has(mechanics(s)));
      }
      const rewrite = (from: readonly string[]) => cell
        .replace(LEVEL_REF, (whole, ref: string, field: string) => {
          const names = [...new Set(from.map(s => synergyOf(input, s, ref)).filter(n => n !== undefined))];
          return names.length > 0 ? refTo(names, field) : whole;
        })
        .replace(OWN_LEVEL_REF, (whole, ref: string, field: string) => {
          const names = from.filter(s => mechanics(s) === ref);
          return names.length > 0 ? refTo(names, field) : whole;
        });
      let next = rewrite(firedBy);
      for (let n = firedBy.length - 1; n > 0 && next.length > MAX_FORMULA_LENGTH; n--) next = rewrite(firedBy.slice(0, n));
      if (next !== cell && next.length <= MAX_FORMULA_LENGTH) { row[col] = next; changed++; }
    }
  }
  return changed;
}

/**
 * Give each skill that a substitute borrows from the substitute's synergies too, in the
 * formulas a missile reads through its Skill column. Mutates the skills rows in place and
 * returns how many cells changed. Run it after the synergy updaters.
 */
export function shareSubstituteSynergies(input: MissileSynergyInput): number {
  const { headers, rows } = input.skills;
  const cols = MISSILE_READ_FORMULAS.map(h => headers.indexOf(h)).filter(i => i !== -1);
  const rowBySkill = new Map(rows.map(r => [r[0], r]));
  const placed = new Set(input.placements.map(p => p.skill.skill));
  const borrowers = new Map<string, string[]>();
  for (const [skill, source] of input.mechanicsOf) {
    // A source that was itself overwritten later (Race Mode) no longer has these mechanics.
    if (!placed.has(skill) || !placed.has(source) || input.mechanicsOf.has(source)) continue;
    if (!borrowers.has(source)) borrowers.set(source, []);
    borrowers.get(source)!.push(skill);
  }
  let changed = 0;
  for (const [source, skills] of borrowers) {
    const row = rowBySkill.get(source);
    if (!row) continue;
    const vanillaRef = new Map([...(input.formula.get(source)?.refToReplacement ?? [])].map(([ref, now]) => [now, ref]));
    for (const col of cols) {
      const cell = row[col];
      if (!cell?.includes("skill('")) continue;
      const rewrite = (from: readonly string[]) => cell.replace(LEVEL_REF, (whole, now: string, field: string) => {
        const ref = vanillaRef.get(now);
        if (ref === undefined) return whole;
        return refTo([...new Set([now, ...from.map(s => synergyOf(input, s, ref)).filter(n => n !== undefined)])], field);
      });
      let next = rewrite(skills);
      for (let n = skills.length - 1; n > 0 && next.length > MAX_FORMULA_LENGTH; n--) next = rewrite(skills.slice(0, n));
      if (next !== cell && next.length <= MAX_FORMULA_LENGTH) { row[col] = next; changed++; }
    }
  }
  return changed;
}
