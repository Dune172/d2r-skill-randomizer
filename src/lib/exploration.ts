/**
 * Exploration options (Generate page and Class Builder): what changes where you go,
 * rather than what your character is.
 *
 * - namedMonsters: ordinary named monsters (Bishibosh, Fangskin, Pindleskin...) trade
 *   places across the acts (src/lib/randomizer/named-monsters.ts).
 *
 * Each rolls its own RNG, so a seed keeps its trees, quest items and monsters whatever is
 * on. The defaults add nothing to any request, share link or cache key, so every existing
 * mod stays byte-for-byte the same. Challenges, Forgotten Arts, Archipelago and Race Mode
 * always use the defaults.
 *
 * Browser-safe: the forms and routes share these.
 */
export interface ExplorationOptions {
  namedMonsters: boolean;
}

export const DEFAULT_EXPLORATION: ExplorationOptions = { namedMonsters: false };

/** From an /api/randomize body: anything but an explicit true is off, and Race Mode turns all of it off. */
export function normalizeExploration(body: { namedMonsters?: unknown } | null | undefined, raceMode: boolean): ExplorationOptions {
  return raceMode ? DEFAULT_EXPLORATION : { namedMonsters: body?.namedMonsters === true };
}

/** From a query string (/api/download, share links). */
export function explorationFromParams(get: (name: string) => string | null, raceMode: boolean): ExplorationOptions {
  return normalizeExploration({ namedMonsters: get('namedMonsters') === '1' }, raceMode);
}

/** Query params without leading '&', default values omitted. */
export function explorationParams(e: ExplorationOptions): string[] {
  return e.namedMonsters ? ['namedMonsters=1'] : [];
}

/** Cache-key segment: empty at the defaults so every existing key is unchanged. */
export const explorationCacheSegment = (e: ExplorationOptions): string => (e.namedMonsters ? ':named' : '');

export const explorationFeatureKeys = (e: ExplorationOptions): string[] => (e.namedMonsters ? ['named-monsters'] : []);
