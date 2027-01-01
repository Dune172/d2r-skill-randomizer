/**
 * Early-access links for testers: /early/<key> lets whoever holds the key generate an
 * upcoming challenge before it starts, or opens the page for the options still in playtest
 * (src/lib/playtest.ts). Only the SHA-256 of each key is kept here,
 * because the repository is public; the key itself is handed out privately.
 *
 * To add one: pick a random key (node -e "console.log(require('crypto').randomBytes(16).toString('base64url'))"),
 * put its SHA-256 hex digest here with the challenge number or 'playtest', and share
 * https://d2rrandomizer.com/early/<key>.
 */
import { createHash } from 'crypto';
import { getCurrentWeekNumber } from '@/lib/challenge/week';
import { PLAYTEST_RELEASED } from '@/lib/playtest';

const EARLY_ACCESS: Record<string, number | 'playtest'> = {
  // Challenge 18, Krampusnacht (December 2026): testers, from November 28.
  '727b00993b31753db9f63229a0567e22f96de4ec715ef5c96b30611de04383f4': 18,
  // Expedition and the new rules: testers, from January 2027.
  'c0902075ba105d3683be12ecea22318eff94b8f2cff136a6aa1dae2cd3abe924': 'playtest',
};

export type EarlyAccess =
  | { status: 'upcoming'; challenge: number }
  | { status: 'started'; challenge: number }
  | { status: 'playtest' }
  | { status: 'released' }
  | { status: 'invalid' };

/** What an early-access key unlocks at `now`. */
export function earlyAccess(key: string, now: Date = new Date()): EarlyAccess {
  const challenge = EARLY_ACCESS[createHash('sha256').update(key).digest('hex')];
  if (!challenge) return { status: 'invalid' };
  if (challenge === 'playtest') return { status: PLAYTEST_RELEASED ? 'released' : 'playtest' };
  return challenge > getCurrentWeekNumber(now) ? { status: 'upcoming', challenge } : { status: 'started', challenge };
}
