/**
 * Skills pulled from the shuffle when Glass Cannon is active. Pure data so the Class
 * Builder can check a build against it in the browser.
 *
 * Thorns returns a share of the melee damage you take. With monsters hitting twice as
 * hard and at half life, it kills them on their own swings, for the player and for any
 * merc that rolls it. Removing it from the pool takes it off both: its tree slot gets a
 * substitute (another skill's mechanics in the Thorns row), and merc auras are drawn
 * from the placed paladin auras, so no merc gets real Thorns either.
 *
 * Names are the internal skills.txt identifiers.
 */
export const GLASS_CANNON_EXCLUDED_SKILLS: ReadonlySet<string> = new Set(['Thorns']);

/**
 * The first challenge that removes them. Challenge 17 (Shield Wall) was live with
 * Thorns in its trees when this was added, and earlier challenges keep their trees so
 * archive downloads match the runs played on them. Generate page picks (week 0) always
 * remove them.
 */
export const GLASS_CANNON_EXCLUSION_FROM_CHALLENGE = 18;

/** Whether Glass Cannon removes its skills for this challenge number (0 = not a challenge). */
export function glassCannonExcludesSkills(weekNumber: number): boolean {
  return weekNumber === 0 || weekNumber >= GLASS_CANNON_EXCLUSION_FROM_CHALLENGE;
}
