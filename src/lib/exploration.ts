/**
 * Exploration options (Generate page and Class Builder): what changes where you go,
 * rather than what your character is.
 *
 * - namedMonsters: ordinary named monsters (Bishibosh, Fangskin, Pindleskin...) trade
 *   places across the acts (src/lib/randomizer/named-monsters.ts).
 * - entrances: dungeon doors lead to another dungeon of the same act
 *   (src/lib/randomizer/entrance-shuffle.ts).
 * - crossActs: with entrances, 13 of those dungeons also trade places across Acts I to III, and
 *   two Act V caves are replaced (src/lib/randomizer/dungeon-guests.ts). Nothing without entrances.
 * - clues: the townspeople's gossip says where to go next and what to leave for later, and
 *   Deckard Cain also says which places to skip, where moved doors lead and, with the doors
 *   left alone, where named monsters went (src/lib/randomizer/clues.ts). It adds to the
 *   quest-item hints.
 * - goal: 'baal' as ever, or 'bounty' (kill any five of seven named monsters first;
 *   src/lib/bounties.ts). On the honour system: the game can't check it.
 * - playtest: the mod was made by a playtester, so it has the rules not yet released
 *   (src/lib/playtest.ts). Not a choice on the form.
 *
 * Each rolls its own RNG, so a seed keeps its trees, quest items and monsters whatever is
 * on. The defaults add nothing to any request, share link or cache key, so every existing
 * mod stays byte-for-byte the same. Challenges, Forgotten Arts and Archipelago always use the
 * defaults. A race mod has them too, but never ships exploration.json unless its racers
 * asked for the quest-item spoiler (generate-mod.ts).
 *
 * Browser-safe: the forms and routes share these.
 */
export type Goal = 'baal' | 'bounty';

export interface ExplorationOptions {
  namedMonsters: boolean;
  entrances: boolean;
  crossActs: boolean;
  clues: boolean;
  goal: Goal;
  playtest: boolean;
}

export const DEFAULT_EXPLORATION: ExplorationOptions = { namedMonsters: false, entrances: false, crossActs: false, clues: false, goal: 'baal', playtest: false };

/** Only the exploration options out of a bigger options object. */
export function pickExploration({ namedMonsters, entrances, crossActs, clues, goal, playtest }: ExplorationOptions): ExplorationOptions {
  return { namedMonsters, entrances, crossActs, clues, goal, playtest };
}

export const explorationActive = (e: ExplorationOptions): boolean => explorationParams(e).length > 0;

/** Whether anyone in town has something to tell. `questHints`: the quest items are shuffled with hints on. */
export const hasClues = (e: Pick<ExplorationOptions, 'entrances' | 'namedMonsters'>, questHints: boolean): boolean =>
  questHints || e.entrances || e.namedMonsters;

/** From an /api/randomize body: anything but an explicit true is off. */
export function normalizeExploration(body: { [K in keyof ExplorationOptions]?: unknown } | null | undefined): ExplorationOptions {
  return {
    namedMonsters: body?.namedMonsters === true,
    entrances: body?.entrances === true,
    crossActs: body?.entrances === true && body?.crossActs === true,
    clues: body?.clues === true,
    goal: body?.goal === 'bounty' ? 'bounty' : 'baal',
    playtest: body?.playtest === true,
  };
}

/** From a query string (/api/download, share links). */
export function explorationFromParams(get: (name: string) => string | null): ExplorationOptions {
  return normalizeExploration({
    namedMonsters: get('namedMonsters') === '1', entrances: get('entrances') === '1', crossActs: get('crossActs') === '1', clues: get('clues') === '1', goal: get('goal'), playtest: get('playtest') === '1',
  });
}

const present = (parts: (string | false)[]) => parts.filter((p): p is string => !!p);

/** Query params without leading '&', default values omitted. */
export function explorationParams(e: ExplorationOptions): string[] {
  return present([e.namedMonsters && 'namedMonsters=1', e.entrances && 'entrances=1', e.entrances && e.crossActs && 'crossActs=1', e.clues && 'clues=1', e.goal === 'bounty' && 'goal=bounty', e.playtest && 'playtest=1']);
}

/** Cache-key segment: empty at the defaults so every existing key is unchanged. */
export const explorationCacheSegment = (e: ExplorationOptions): string =>
  present([e.namedMonsters && ':named', e.entrances && ':doors', e.entrances && e.crossActs && ':acts', e.clues && ':clues', e.goal === 'bounty' && ':bounty', e.playtest && ':playtest']).join('');

export const explorationFeatureKeys = (e: ExplorationOptions): string[] =>
  present([e.namedMonsters && 'named-monsters', e.entrances && 'entrances', e.entrances && e.crossActs && 'cross-acts', e.clues && 'clues', e.goal === 'bounty' && 'goal:bounty', e.playtest && 'playtest']);
