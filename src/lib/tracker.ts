/**
 * The tracker page's options (src/app/tracker). They travel after the # of /tracker, in the
 * same words as a share link: the server never sees them, and the static page stays cached
 * (a query string would miss Cloudflare's copy). A pasted share link reads the same way.
 *
 * The page never works out an answer. The only thing taken from the seed is the bounty list,
 * which Cain tells every player.
 */
import { bountyTargets } from './bounties';
import { showsPlaytest } from './playtest';
import { explorationFromParams, explorationParams, pickExploration, type ExplorationOptions } from './exploration';
import { ACT5_GUESTS, ACT5_HOSTS, GUESTS, SPOTS_CLOSED_BY_GUESTS } from './randomizer/dungeon-guests';
import { ENTRANCES, type Entrance } from './randomizer/entrance-shuffle';
import { NAMED_MONSTER_SLOTS, type NamedMonsterSlot } from './randomizer/named-slots';
import { BOOK, bookMoves, type SpotItem } from './randomizer/open-acts/book';
import { scrollPinned } from './randomizer/open-acts/fill';
import { DEFAULT_OPEN_ACTS, launchedPool, openActsFromParams, openActsToParams, withLaunchedPool, type OpenActsSettings } from './randomizer/open-acts/options';
import { POOL_VERSIONS, activeLocations, cainRescued, fillerItems, keyItems, type ItemCode, type OpenActsOptions, type PoolLocation } from './randomizer/open-acts/pool';
import { seedFromString } from './randomizer/seed';

export interface TrackerOptions extends ExplorationOptions {
  openActs: OpenActsSettings;
  /** The character starts with the Cube, so it isn't hidden. */
  startWithCube: boolean;
}

export interface TrackerConfig extends TrackerOptions { seed: number }

/** Whether these options hide anything worth tracking. */
export const trackable = (o: TrackerOptions): boolean => o.openActs.shuffle || o.namedMonsters || o.entrances || o.goal === 'bounty';

/** Only what the tracker needs, in share-link params: starter names and the rest stay out. */
export function trackerParams(c: TrackerConfig): string {
  const { shuffle, bosses, acts } = c.openActs;
  // Which spots exist depends on when the mod was made (QUEST_SHUFFLE_LAUNCH), not on today.
  const pool = shuffle ? `&pool=${c.openActs.pool ?? launchedPool()}` : '';
  const extra = [...explorationParams(pickExploration(c)), c.startWithCube && 'cube=1'].filter(Boolean).map(p => `&${p}`).join('');
  return `seed=${c.seed}${extra}${openActsToParams({ ...DEFAULT_OPEN_ACTS, shuffle, bosses, acts })}${pool}`;
}

export const trackerHref = (c: TrackerConfig): string => `/tracker#${trackerParams(c)}`;

/** Reads a tracker hash or a whole share link; null when it has no seed. */
export function parseTracker(text: string): TrackerConfig | null {
  const p = new URLSearchParams(text.trim().replace(/^[^?#]*[?#]/, ''));
  const raw = p.get('seed')?.trim();
  if (!raw) return null;
  const get = (name: string) => p.get(name);
  const settings = p.get('baseGame') === '1' ? DEFAULT_OPEN_ACTS : withLaunchedPool(openActsFromParams(get));
  const pool = POOL_VERSIONS.find(v => String(v) === p.get('pool'));
  const openActs = settings.shuffle && pool ? { ...settings, pool } : settings;
  return {
    seed: Number.isNaN(Number(raw)) ? seedFromString(raw) : Number(raw),
    ...explorationFromParams(get), openActs, startWithCube: p.get('cube') === '1',
  };
}

export const questOptions = (c: TrackerConfig): OpenActsOptions => ({
  startWithCube: c.startWithCube, bossLocations: c.openActs.bosses, openActs: c.openActs.acts, pool: c.openActs.pool ?? 1,
});

/** The quest spots of these options, the items worth ticking off, and what else a spot can hold. Null without the shuffle. */
export function questTracked(c: TrackerConfig): { spots: PoolLocation[]; needed: ItemCode[]; others: SpotItem[] } | null {
  if (!c.openActs.shuffle) return null;
  const opts = questOptions(c), keys = keyItems(opts);
  return {
    spots: activeLocations(opts),
    // With Cain rescued the Scroll of Inifuss never drops, so it isn't worth looking for.
    needed: keys.filter(k => !(k === 'bks' && cainRescued(opts))),
    others: [...[...fillerItems(opts), ...(scrollPinned(opts) ? ['bks' as const] : [])].filter(i => !keys.includes(i)), ...(showsPlaytest(c.playtest) && bookMoves(opts) ? [BOOK.code] : [])],
  };
}

/** The bounty targets; empty without a bounty hunt. */
export const bountyTracked = (c: TrackerConfig): NamedMonsterSlot[] => (c.goal === 'bounty' ? bountyTargets(c.seed, c.crossActs) : []);

/** Every dungeon that can be behind a door with these options, whatever the seed. */
export function doorChoices(door: Entrance, { crossActs }: Pick<ExplorationOptions, 'crossActs'>): Entrance[] {
  if (!crossActs) return ENTRANCES.filter(d => d.act === door.act);
  const visits = (id: number) => (door.act === 5 ? ACT5_GUESTS.includes(id) : GUESTS.has(id));
  const stays = (d: Entrance) => d.act === door.act && !GUESTS.has(d.dungeon) && !ACT5_HOSTS.includes(d.dungeon);
  return ENTRANCES.filter(d => visits(d.dungeon) || stays(d));
}

/** The named monsters in play: dungeons from other acts leave four of them without a home. */
export const monstersInPlay = ({ crossActs }: Pick<ExplorationOptions, 'crossActs'>): NamedMonsterSlot[] =>
  NAMED_MONSTER_SLOTS.filter(s => !crossActs || !SPOTS_CLOSED_BY_GUESTS.has(s.superunique));

/**
 * The door to a dungeon: the base game's when the entrances aren't shuffled, or else the one
 * the player noted. Undefined for a place without such a door, or one not found yet.
 */
export function doorOf(place: string, { entrances }: Pick<ExplorationOptions, 'entrances'>, { doors }: Pick<TrackerNotes, 'doors'>): Entrance | undefined {
  const dungeon = ENTRANCES.find(e => e.dungeonName === place);
  if (!dungeon || !entrances) return dungeon;
  return ENTRANCES.find(e => Number(doors[e.dungeon]) === dungeon.dungeon);
}

export interface TrackerNotes {
  /** Quest spot id → item code, or EMPTY. */
  spots: Record<string, string>;
  /** Door (its vanilla dungeon's id) → dungeon id. */
  doors: Record<string, string>;
  /** Named monster spot → who is there (superuniques.txt key). */
  monsters: Record<string, string>;
  kills: string[];
  /** Item codes in hand. */
  have: string[];
  text: string;
  /** Time of the last game event filled in (game link only), so each is filled in once. */
  linked: number;
}
export const EMPTY = '-';
export const NO_NOTES: TrackerNotes = { spots: {}, doors: {}, monsters: {}, kills: [], have: [], text: '', linked: 0 };

export const notesKey = (c: TrackerConfig): string => `d2rr-tracker:${trackerParams(c)}`;

/** Saved notes, or empty ones for anything missing or damaged. */
export function readNotes(saved: string | null): TrackerNotes {
  let raw: Partial<Record<keyof TrackerNotes, unknown>>;
  try { raw = JSON.parse(saved ?? '{}') ?? {}; } catch { return NO_NOTES; }
  const map = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string')) : {});
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  return {
    spots: map(raw.spots), doors: map(raw.doors), monsters: map(raw.monsters), kills: list(raw.kills), have: list(raw.have),
    text: typeof raw.text === 'string' ? raw.text : '',
    linked: typeof raw.linked === 'number' ? raw.linked : 0,
  };
}

/**
 * The game link: scripts/tracker-link.mjs, running on the player's own PC, passes on what
 * just happened in the game. Only with live=1 after the #, and never part of the notes key.
 */
export const LINK_URL = 'http://127.0.0.1:3211/';
export const wantsLink = (hash: string): boolean => new URLSearchParams(hash.replace(/^#/, '')).get('live') === '1';

export interface GameFact { at: number; kind: 'door' | 'spot' | 'monster' | 'kill' | 'have'; key: string; value: string }
export interface LinkState { seed: number | null; playing: boolean; facts: GameFact[] }

/** Only what the page has a place for: the helper reports every door, monster, spot and item, hidden in this seed or not. */
export function relevantFacts(c: TrackerConfig, facts: readonly GameFact[]): GameFact[] {
  const quest = questTracked(c);
  const tracked: Record<GameFact['kind'], ReadonlySet<string>> = {
    door: new Set(c.entrances ? ENTRANCES.map(e => String(e.dungeon)) : []),
    monster: new Set(c.namedMonsters ? monstersInPlay(c).map(s => s.superunique) : []),
    kill: new Set(bountyTracked(c).map(s => s.superunique)),
    spot: new Set<string>(quest?.spots.map(l => l.id)),
    have: new Set<string>(quest?.needed),
  };
  return facts.filter(f => tracked[f.kind].has(f.key));
}

/** Fills in what is new since last time. The player's later corrections stay as they made them. */
export function applyFacts(notes: TrackerNotes, facts: readonly GameFact[]): TrackerNotes {
  const fresh = facts.filter(f => f.at > notes.linked);
  if (!fresh.length) return notes;
  const next: TrackerNotes = {
    ...notes, spots: { ...notes.spots }, doors: { ...notes.doors }, monsters: { ...notes.monsters },
    kills: [...notes.kills], have: [...notes.have], linked: Math.max(...fresh.map(f => f.at)),
  };
  const add = (list: string[], key: string) => { if (!list.includes(key)) list.push(key); };
  for (const { kind, key, value } of fresh) {
    if (kind === 'door') next.doors[key] = value;
    else if (kind === 'monster') next.monsters[key] = value;
    // A chest gives nothing while you hold its item, so nothing never replaces an item.
    else if (kind === 'spot') next.spots[key] = value === EMPTY ? next.spots[key] ?? EMPTY : value;
    else add(kind === 'kill' ? next.kills : next.have, key);
  }
  return next;
}
