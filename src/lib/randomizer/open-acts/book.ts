/**
 * The Book of Skill (Radament's Lair, +1 skill point) in the quest-item shuffle.
 *
 * It can't move the way the other items do. The game drops it in code for whoever carries
 * Radament's quest, once per difficulty, and nobody can pick one up before that kill (D2MOO
 * ACT2Q1_Callback08_MonsterKilled, ITEMMODE_CanPickUpItem). A book in a treasure class would
 * lie there unusable, or give a skill point on every kill.
 *
 * So the quest moves instead. The game gives it to every monster whose monstats BaseId is
 * radament (D2MOO MONSTERSPAWN_SetupBossMods). One named monster gets a row of its own with
 * that BaseId, and Radament takes the Unravelers': same walk, and nothing in the game's code
 * asks for it. His special rules go by his class, so he fights as before. Neither the kill,
 * the drop nor the book looks at the act or level.
 *
 * Only the leader may carry it, or every pack member's death would count: his pack is made of
 * the row he was copied from.
 *
 * It takes a boss spot the shuffle left empty, so a spot never holds two quest items. It is no
 * pool item: Archipelago rooms and pool versions are as they were.
 *
 * Read from classic source (1.10f), with D2R's use of BaseId for walking confirmed by the
 * d2rAI-toolkit notes. Not yet seen in game.
 */
import { NAMED_MONSTER_SLOTS } from '../named-slots';
import { createRNG } from '../seed';
import type { Table } from './apply';
import { sweep, type OpenActsShuffle } from './fill';
import { ITEMS, activeLocations, type BossLocation, type ItemCode, type OpenActsOptions } from './pool';

export const BOOK = { code: 'ass', name: 'Book of Skill' } as const;
/** What a quest spot can hold: a pool item, or the Book. */
export type SpotItem = ItemCode | typeof BOOK.code;
export const spotItemName = (code: string): string | undefined => (code === BOOK.code ? BOOK.name : ITEMS[code as ItemCode]?.name);

/** Radament's own family while someone else has his quest. */
export const RADAMENT_STAND_IN = 'unraveler1';

/**
 * Families (BaseId) that can carry it. A carrier walks with the timing of Radament's
 * animation, so these keep within about twice their own pace, and no rule in the game's code
 * asks for them by BaseId, beyond a shaman raising its own dead, which never raises a boss.
 */
export const CARRIERS: ReadonlySet<string> = new Set([
  'zombie1', 'fallenshaman1', 'brute2', 'scarab1', 'mummy1', 'sandraider1', 'darkelder', 'unraveler1', 'thornhulk1', 'frozenhorror1',
]);
/** The same, at up to three times their pace: only when no spot has one of the above. */
export const SPARE_CARRIERS: ReadonlySet<string> = new Set(['cr_archer1', 'fallen1', 'pantherwoman1', 'corruptrogue1', 'snowyeti1', 'fetishshaman1']);

/** Whether the Book moves with these options: a boss has to carry it, and pools 1 and 2 are frozen. */
export const bookMoves = (opts: Pick<OpenActsOptions, 'pool' | 'bossLocations'>): boolean => (opts.pool ?? 1) >= 3 && opts.bossLocations;

export interface BookSpot {
  location: BossLocation;
  /** Playthrough sphere, as in the manifest. */
  sphere: number;
  /** The carrier's new monstats row, and the row it was copied from. */
  id: string;
  source: string;
}

/**
 * Picks the carrier and writes it into the tables. Run after the quest items are placed and
 * the monstats passes are done: the new row is a copy of a finished one. Null when no spot
 * has a suitable monster, which leaves the Book with Radament.
 */
export function moveBook(
  seed: number, shuffle: OpenActsShuffle, opts: OpenActsOptions,
  t: { monstats: Table; superuniques: Table; graphics: Record<string, string> },
): BookSpot | null {
  if (!bookMoves(opts)) return null;
  const at = (tb: Table, name: string) => {
    const i = tb.headers.indexOf(name);
    if (i < 0) throw new Error(`book of skill: no ${name} column`);
    return i;
  };
  const [id, hc, base, next, minion] = ['Id', '*hcIdx', 'BaseId', 'NextInClass', 'minion1'].map(c => at(t.monstats, c));
  const [key, cls] = ['Superunique', 'Class'].map(c => at(t.superuniques, c));
  const monster = (name: string) => t.monstats.rows.find(r => r[id] === name);

  const locations = activeLocations(opts);
  const free = locations.flatMap(location => {
    if (location.kind !== 'boss' || shuffle.placements.has(location.id)) return [];
    // Quest monsters stay out: they carry a quest of their own, or are told apart by class.
    const index = NAMED_MONSTER_SLOTS.findIndex(s => s.superunique === location.superunique);
    const su = index < 0 ? undefined : t.superuniques.rows.find(r => r[key] === location.superunique);
    const source = su && monster(su[cls]);
    return source ? [{ location, index, su, source }] : [];
  });
  const first = free.filter(f => CARRIERS.has(f.source[base]));
  const choices = first.length ? first : free.filter(f => SPARE_CARRIERS.has(f.source[base]));
  if (!choices.length) return null;
  const { location, index, su, source } = choices[createRNG(seed ^ 0x424f4f4b).randInt(0, choices.length - 1)]; // 'BOOK'

  const radament = monster('radament');
  if (!radament || !monster(RADAMENT_STAND_IN)) throw new Error('book of skill: monstats.txt has no Radament or Unraveler');
  radament[base] = RADAMENT_STAND_IN;

  const carrier = [...source];
  carrier[id] = `d2rr_b${index}`;
  // A comment; the game goes by row position, without the Expansion divider.
  carrier[hc] = String(t.monstats.rows.filter(r => r[id] !== 'Expansion').length);
  carrier[base] = 'radament';
  carrier[next] = '';
  carrier[minion] = source[minion] || source[id];
  if (monster(carrier[id])) throw new Error(`book of skill: ${carrier[id]} already exists`);
  t.monstats.rows.push(carrier);
  t.graphics[carrier[id]] = t.graphics[source[id]] ?? source[id];
  su[cls] = carrier[id];

  const { spheres } = sweep(locations, shuffle.placements, opts.startWithCube ? ['box'] : [], opts);
  return { location, sphere: spheres.findIndex(s => s.includes(location.id)), id: carrier[id], source: source[id] };
}

const ACT_NAMES = { 1: 'Act I', 2: 'Act II', 3: 'Act III' } as const;

/** Quest-log lines for the moved quest (the vanilla ones send you to Radament). */
export function bookQuestLines({ location }: BookSpot, hints: boolean): Record<string, string> {
  const where = hints ? `It is somewhere in ${ACT_NAMES[location.act]}.` : 'Its lair is unknown.';
  return {
    qstsa2q11: `Radament no longer has the Book of Skill. Find the named monster that carries it. ${where}`,
    qstsa2q12: `Kill the named monster that carries the Book of Skill. ${where}`,
  };
}

/** Atma's request (vo.json), which is now about the monster with the Book. */
export function bookDialogue({ location }: BookSpot, hints: boolean): Record<string, string> {
  return {
    A2Q1InitAtma:
      "I don't expect this of you, but if you want to help me, I would be grateful.\n\n"
      + 'In the sewers below our city, there lurks a horrid creature that hungers for human flesh. The creature has killed many, '
      + 'including my son and my husband. But it serves another fiend, one that carries its Book of Skill. '
      + `That one hides ${hints ? `somewhere in ${ACT_NAMES[location.act]}` : 'somewhere in these lands'}.\n\n`
      + 'If you destroy the one with the book, I will reward you. Please be careful though, they have taken enough from us already.',
  };
}
