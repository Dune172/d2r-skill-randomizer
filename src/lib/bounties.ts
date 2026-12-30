/**
 * Bounty hunt (exploration option goal=bounty): the seed names seven monsters, and the player
 * kills any five before Baal. The game can't check it, so it is on the honour system.
 *
 * Browser-safe and worked out from the seed alone: the mod (Cain's gossip) and the tracker
 * page list the same names. Never change what a seed gives once this is released.
 */
import { createRNG } from './randomizer/seed';
import { NAMED_MONSTER_SLOTS, type NamedMonsterSlot } from './randomizer/named-slots';

export const BOUNTY_COUNT = 7;
export const BOUNTY_KILLS = 5;
/** At most this many targets that normally live in the same act. */
const PER_ACT = 2;

export function bountyTargets(seed: number): NamedMonsterSlot[] {
  const picked: NamedMonsterSlot[] = [];
  for (const s of createRNG(seed ^ 0x424f554e /* 'BOUN' */).shuffle([...NAMED_MONSTER_SLOTS])) {
    if (picked.length < BOUNTY_COUNT && picked.filter(p => p.act === s.act).length < PER_ACT) picked.push(s);
  }
  return NAMED_MONSTER_SLOTS.filter(s => picked.includes(s));
}
