/**
 * Extra Wrapped Presents for early-access testers, so the unwrap recipe can be tried
 * several times in one go. Honored only for a challenge that has not started yet and
 * has Krampus Is Coming, so no live leaderboard run can start with more than one.
 * Pure TypeScript: /api/randomize and /api/download resolve it the same way, so their
 * cache keys agree.
 */
import { getCurrentWeekNumber } from '@/lib/challenge/week';
import { getMutationIds, MUTATIONS } from '@/lib/mutations/registry';

/**
 * How many presents the tester page asks for. 10 while the unwrap recipe was being tested
 * (confirmed in game 2026-11-29); back to 1 so testers play what the public will.
 */
export const EARLY_ACCESS_PRESENTS = 1;
const MAX_PRESENTS = 10;

const KRAMPUS_ID = Number(Object.keys(MUTATIONS).find(id => MUTATIONS[Number(id)].id === 'krampus'));

/** Presents each new character starts with: 1 unless an upcoming Krampus challenge asks for more. */
export function resolveStartingPresents(requested: unknown, weekNumber: number, now: Date = new Date()): number {
  const n = Math.trunc(Number(requested));
  if (!Number.isFinite(n) || n <= 1) return 1;
  if (weekNumber <= getCurrentWeekNumber(now) || !getMutationIds(weekNumber).includes(KRAMPUS_ID)) return 1;
  return Math.min(MAX_PRESENTS, n);
}

export const startingPresentsCacheSegment = (n: number): string => (n > 1 ? `:gifts${n}` : '');
