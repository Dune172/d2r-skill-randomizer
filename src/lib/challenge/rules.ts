// This file reaches the client bundle via ChallengeGenerator: keep its imports pure.
import type { MonsterSelection } from '@/lib/randomizer/enemy-randomizer';
import type { ItemRandoLevel } from '@/lib/item-rando';
import { DEFAULT_OPEN_ACTS, normalizeOpenActs, type OpenActsSettings } from '@/lib/randomizer/open-acts/options';

/**
 * Challenges played with Open Acts: Krampusnacht (18) opens Acts II and III through the
 * starter characters and shuffles the quest items, with the Generate page's defaults for
 * the rest (bosses can hold items, quest-log hints, spoiler file). Every other challenge
 * keeps Open Acts off.
 */
const CHALLENGE_OPEN_ACTS: Record<number, OpenActsSettings> = {
  18: normalizeOpenActs({ acts: [2, 3], shuffle: true }),
};

/** The Open Acts settings a challenge is played with (DEFAULT_OPEN_ACTS = off). */
export function challengeOpenActs(weekNumber: number): OpenActsSettings {
  return CHALLENGE_OPEN_ACTS[weekNumber] ?? DEFAULT_OPEN_ACTS;
}

/**
 * Challenges played with random item stats: Krampusnacht (18) rerolls every stat on uniques,
 * set items, set bonuses and runewords. Every other challenge keeps vanilla items.
 */
const CHALLENGE_ITEM_RANDO: Record<number, ItemRandoLevel> = {
  18: 2,
};

/** The item stats setting a challenge is played with (0 = vanilla items). */
export function challengeItemRando(weekNumber: number): ItemRandoLevel {
  return CHALLENGE_ITEM_RANDO[weekNumber] ?? 0;
}

// Fixed rollout boundary: never derive this from today's date or rotation slot.
// Challenges 1–14 were published without monster randomization.
export const MONSTER_SHUFFLE_FIRST_CHALLENGE = 15;

// Published challenges keep the selection they launched with so their layouts stay stable:
// 15 used the v3 round-robin, 16–17 the v4 rosters.
export const MONSTER_SHUFFLE_V4_FIRST_CHALLENGE = 16;
export const MONSTER_SHUFFLE_V5_FIRST_CHALLENGE = 18;

/** Monster-shuffle selection version for a challenge (callers check challengeRandomizesMonsters first). */
export function challengeMonsterSelection(weekNumber: number): MonsterSelection {
  if (weekNumber < MONSTER_SHUFFLE_V4_FIRST_CHALLENGE) return 3;
  if (weekNumber < MONSTER_SHUFFLE_V5_FIRST_CHALLENGE) return 4;
  return 5; // keep equal to CURRENT_MONSTER_SELECTION (checked by test:enemies)
}

export function challengeRandomizesMonsters(weekNumber: number): boolean {
  return Number.isInteger(weekNumber) && weekNumber >= MONSTER_SHUFFLE_FIRST_CHALLENGE;
}
