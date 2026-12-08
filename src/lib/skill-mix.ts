/**
 * Skill mix (Generate page options): how many of a class's own skills it keeps, and
 * which classes' skills are left out of the shuffle entirely.
 *
 * Own-class skills (0–30): each class keeps at least this many of its own skills,
 * counting the ones that never move (HARDCODED_CLASS_SKILLS). Unlike the partial
 * Shuffle amount, they are not pinned to their vanilla slots: they are sorted into the
 * class's random tree pages with the borrowed skills. 0 is the normal full shuffle.
 *
 * Left-out classes (up to MAX_LEFT_OUT): none of their skills appear on any class;
 * each slot they would have filled gets a copy of another class's skill instead
 * (the same substitutes Remove Teleport and No Guard use), spread across all classes.
 *
 * The defaults (0 and none) add nothing to any request, share link or cache key and
 * draw no extra RNG, so every existing seed is byte-for-byte the same.
 *
 * Browser-safe: the forms and routes share these.
 */
import { CLASS_DEFS } from '@/lib/randomizer/config';
import type { ClassCode } from '@/lib/randomizer/types';

export const OWN_CLASS_MAX = 30;
export const MAX_LEFT_OUT = 3;

/** A whole number 0–30; anything else is 0 (full shuffle). */
export function normalizeOwnClassSkills(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(OWN_CLASS_MAX, Math.max(0, Math.trunc(n)));
}

/** Inverse of ownClassSkillsParam: an absent param is 0. */
export const parseOwnClassSkills = (param: string | null): number =>
  param === null ? 0 : normalizeOwnClassSkills(param);

/** "own=N" above 0, else nothing (share links, downloads). */
export const ownClassSkillsParam = (n: number): string => (n > 0 ? `own=${n}` : '');

/** Cache-key segment: empty at 0 so every existing key is unchanged. */
export const ownClassSkillsCacheSegment = (n: number): string => (n > 0 ? `:own${n}` : '');

/**
 * Valid class codes in CLASS_DEFS order, without repeats, at most MAX_LEFT_OUT.
 * Accepts an array or a dot-joined string ("ama.sor"). A base-game mod has no
 * Warlock, so it is dropped there.
 */
export function normalizeLeftOutClasses(value: unknown, baseGame = false): ClassCode[] {
  const raw: unknown[] = Array.isArray(value) ? value : typeof value === 'string' ? value.split('.') : [];
  const wanted = new Set(raw.map(v => String(v)));
  return CLASS_DEFS
    .filter(def => wanted.has(def.code) && !(baseGame && def.code === 'war'))
    .map(def => def.code)
    .slice(0, MAX_LEFT_OUT);
}

/** Inverse of leftOutParam: an absent param is none. */
export const parseLeftOutClasses = (param: string | null, baseGame = false): ClassCode[] =>
  param === null ? [] : normalizeLeftOutClasses(param, baseGame);

/** "leaveOut=ama.sor" when any, else nothing. */
export const leftOutParam = (codes: readonly string[]): string =>
  codes.length > 0 ? `leaveOut=${codes.join('.')}` : '';

/** Cache-key segment: empty when none so every existing key is unchanged. */
export const leftOutCacheSegment = (codes: readonly string[]): string =>
  codes.length > 0 ? `:out-${codes.join('.')}` : '';

/** Usage-stat keys (recordFeatures). */
export function skillMixFeatureKeys(own: number, leftOut: readonly string[]): string[] {
  return [
    ...(own > 0 ? [`own-class:${own}`] : []),
    ...leftOut.map(code => `leave-out:${code}`),
  ];
}
