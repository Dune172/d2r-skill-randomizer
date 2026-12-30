/**
 * Exploration options (Generate page and Class Builder): what changes where you go,
 * rather than what your character is.
 *
 * - namedMonsters: ordinary named monsters (Bishibosh, Fangskin, Pindleskin...) trade
 *   places across the acts (src/lib/randomizer/named-monsters.ts).
 * - entrances: dungeon doors lead to another dungeon of the same act
 *   (src/lib/randomizer/entrance-shuffle.ts).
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
  entrances: boolean;
}

export const DEFAULT_EXPLORATION: ExplorationOptions = { namedMonsters: false, entrances: false };

/** From an /api/randomize body: anything but an explicit true is off, and Race Mode turns all of it off. */
export function normalizeExploration(body: { namedMonsters?: unknown; entrances?: unknown } | null | undefined, raceMode: boolean): ExplorationOptions {
  return raceMode ? DEFAULT_EXPLORATION : { namedMonsters: body?.namedMonsters === true, entrances: body?.entrances === true };
}

/** From a query string (/api/download, share links). */
export function explorationFromParams(get: (name: string) => string | null, raceMode: boolean): ExplorationOptions {
  return normalizeExploration({ namedMonsters: get('namedMonsters') === '1', entrances: get('entrances') === '1' }, raceMode);
}

/** Query params without leading '&', default values omitted. */
export function explorationParams(e: ExplorationOptions): string[] {
  return [e.namedMonsters && 'namedMonsters=1', e.entrances && 'entrances=1'].filter((p): p is string => !!p);
}

/** Cache-key segment: empty at the defaults so every existing key is unchanged. */
export const explorationCacheSegment = (e: ExplorationOptions): string =>
  `${e.namedMonsters ? ':named' : ''}${e.entrances ? ':doors' : ''}`;

export const explorationFeatureKeys = (e: ExplorationOptions): string[] =>
  [e.namedMonsters && 'named-monsters', e.entrances && 'entrances'].filter((k): k is string => !!k);
