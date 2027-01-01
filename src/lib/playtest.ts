/**
 * What only playtesters get for now (?playtest=1 on the Generate page, handed out on the
 * private page /early/<key>, src/lib/challenge/early-access.ts):
 *
 * - the Expedition preset and the Exploration options (src/lib/exploration.ts), and the
 *   link to the seed tracker
 * - the new rules (newRules): no class gets a skill it can't use or the same skill twice,
 *   items keep their buff procs, every quest spot drops something and none can lock, and the
 *   Book of Skill moves
 *
 * The param is part of every share link, download and cache key, so a tester's link makes the
 * tester's mod, and a mod without it is what it was before.
 *
 * To release it to everyone: set PLAYTEST_RELEASED, put the entries of
 * src/lib/changelog/expedition.ts into the changelog, bump PIPELINE_VERSION (every
 * Generate page tree changes), and close the tester page.
 */
export const PLAYTEST_RELEASED: boolean = false;

/**
 * The first challenge with the new rules. Earlier ones keep their mods: challenge 19 is being
 * played. Challenges don't wait for the release above.
 */
export const NEW_RULES_FROM_CHALLENGE = 20;

/** Whether a mod gets the new rules (week 0 = not a challenge). */
export function newRules(weekNumber: number, archipelago = false, playtest = false): boolean {
  if (archipelago) return false;
  return weekNumber === 0 ? PLAYTEST_RELEASED || playtest : weekNumber >= NEW_RULES_FROM_CHALLENGE;
}

/** Whether the forms offer the options still in playtest. */
export const showsPlaytest = (playtest: boolean): boolean => PLAYTEST_RELEASED || playtest;
