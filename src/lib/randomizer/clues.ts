/**
 * Cain's clues and the bounty list: what the exploration options (src/lib/exploration.ts) put
 * in Deckard Cain's gossip. The quest shuffle's own hint text (open-acts/hints.ts) is frozen;
 * these lines replace some of his gossip after it, and only when an option is on.
 *
 *  path      the dungeon a door leads to now, when that dungeon left its own field
 *  skip      a dungeon that holds nothing you need, nor anyone with a bounty
 *  sighting  where a bounty target that moved is now; with the doors left alone, there are no
 *            paths to tell of, so any other named monster that moved fills his spare lines
 *
 * In each act the first line keeps the quest shuffle's count and the next lists the bounties;
 * the rest are clues about that act (Cain never gossips in Act V, so Act III has its clues).
 * Where a needed item lies is left to the townspeople.
 *
 * The other townspeople (gossip-lines.ts) say where to go next. They name regions, never the
 * dungeon or the item, and compare places without numbers:
 *
 *  nudge     the region that holds something you need
 *  order     one such region before another whose enemies are clearly stronger
 *  danger    a dungeon that is much stronger or weaker than in the base game
 *  skip      a dungeon with nothing you need, for whoever has little else to say
 *
 * No two people in a town share a hint, Cain included.
 *
 * Cain ends every line with where to begin and what to leave for last. The game draws gossip
 * at random and the text can't change during a run, so any line of his has to give that much.
 */
import type { Danger, DangerMap } from './danger';
import type { EntranceLink } from './entrance-shuffle';
import { ENTRANCES } from './entrance-shuffle';
import { SAYINGS, TOWNSPEOPLE, type RetiringQuest, type Townsperson } from './gossip-lines';
import { BOUNTY_KILLS } from '../bounties';
import { NAMED_MONSTER_SLOTS } from './named-slots';
import { sweep } from './open-acts/fill';
import { CAIN_GOSSIP_KEYS } from './open-acts/hints';
import {
  activeLocations, cainRescued, canReach, goalReached, keyItems,
  type ItemCode, type LocationId, type OpenActsOptions, type PoolLocation,
} from './open-acts/pool';
import { createRNG } from './seed';

/** Where a quest spot is, for the spots that aren't one of NAMED_MONSTER_SLOTS. */
const SPOT_PLACES: Partial<Record<LocationId, string>> = {
  'inifuss-tree': 'the Dark Wood', malus: 'the Barracks', wirt: 'Tristram', 'cube-chest': 'the Halls of the Dead',
  'staff-chest': 'the Maggot Lair', 'lam-esen': 'the Ruined Temple', 'heart-chest': 'the Kurast Sewers',
  'eye-chest': 'the Spider Cavern', 'brain-chest': 'the Flayer Dungeon', 'blood-raven': 'the Burial Grounds',
  andariel: 'the Catacombs', griswold: 'Tristram', radament: "Radament's Lair", summoner: 'the Arcane Sanctuary',
  duriel: "Duriel's Lair", icehawk: 'the Kurast Sewers', 'viper-altar': 'the Claw Viper Temple',
  'gidbinn-altar': 'the Flayer Jungle', countess: 'the Forgotten Tower', coldworm: 'the Maggot Lair',
  'scroll-chest': "Radament's Lair", 'tower-tome': 'the Stony Field', smith: 'the Barracks',
};

export function spotPlace(loc: PoolLocation): string {
  const place = SPOT_PLACES[loc.id]
    ?? (loc.kind === 'boss' ? NAMED_MONSTER_SLOTS.find(s => s.superunique === loc.superunique)?.place : undefined);
  if (!place) throw new Error(`clues: no place for ${loc.id}`);
  return place;
}

/** Dead ends: a player loses nothing by leaving them out. Every other quest spot is on the way. */
const SKIPPABLE = new Set([...ENTRANCES.map(e => e.dungeonName), 'Tristram', "Radament's Lair", 'the Kurast Sewers']);

export interface QuestPlacement {
  placements: ReadonlyMap<LocationId, ItemCode>;
  opts: OpenActsOptions;
  /** Another monster has Radament's quest (book.ts), so the quest's end says nothing about his lair. */
  bookMoved?: boolean;
}

/** With Cain rescued his stones are open, and the Scroll's spot drops nothing. */
const startItems = (opts: OpenActsOptions): ItemCode[] =>
  [...(opts.startWithCube ? ['box' as const] : []), ...(cainRescued(opts) ? ['bks' as const] : [])];

/**
 * The items this seed can't reach Mephisto without. Fewer than keyItems when
 * acts start open: the Staff of Kings, say, matters only if Duriel or Act III is behind it.
 */
export function requiredItems({ placements, opts }: QuestPlacement): Set<ItemCode> {
  const start = startItems(opts);
  return new Set(keyItems(opts).filter(k => !start.includes(k)
    && !goalReached(sweep(activeLocations(opts), new Map([...placements].filter(([, item]) => item !== k)), start, opts).owned)));
}

export interface PlaceVerdict { act: 1 | 2 | 3; place: string; verdict: 'needed' | 'skip' | 'other' }

/** Every place with a quest spot: needed, safe to skip, or neither (say, only a spare key item). */
export function placeVerdicts(quest: QuestPlacement): PlaceVerdict[] {
  const { placements, opts } = quest;
  const required = requiredItems(quest);
  const keys = new Set(keyItems(opts));
  const places = new Map<string, PlaceVerdict>();
  for (const loc of activeLocations(opts)) {
    const place = spotPlace(loc);
    const entry = places.get(place) ?? { act: loc.act, place, verdict: SKIPPABLE.has(place) ? 'skip' as const : 'other' as const };
    const item = placements.get(loc.id);
    if (item && required.has(item)) entry.verdict = 'needed';
    else if (item && keys.has(item) && entry.verdict === 'skip') entry.verdict = 'other';
    places.set(place, entry);
  }
  // Pool version 1 leaves the Amulet of the Viper on its altar.
  const temple = places.get('the Claw Viper Temple');
  if ((opts.pool ?? 1) < 2 && temple?.verdict === 'skip') temple.verdict = 'other';
  return [...places.values()];
}

export interface MovedMonster { name: string; act: number; place: string }
export interface BountySpot extends MovedMonster { moved: boolean }

export interface ClueInput {
  seed: number;
  /** Cain's clues are on; without them only the bounty list is written. */
  clues: boolean;
  /** The bounty targets and where each is now; empty without a bounty hunt. */
  bounty: readonly BountySpot[];
  /** Every named monster that changed place; empty without that shuffle. */
  moved: readonly MovedMonster[];
  /** The entrance shuffle's links, or null. */
  doors: readonly EntranceLink[] | null;
  /** The quest shuffle, or null when it is off or its hints are. */
  quest: QuestPlacement | null;
}

type Kind = 'path' | 'skip' | 'sighting';
export interface Clue { kind: Kind; act: number; subject: string; text: string }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const sighting = ({ name, act, place }: MovedMonster): Clue =>
  ({ kind: 'sighting', act, subject: name, text: `Travelers speak of ${name}. The fiend now haunts ${place}.` });

/** Every clue that is true of this seed, before any is chosen. */
export function allClues({ bounty, doors, quest }: ClueInput): Clue[] {
  const verdicts = quest ? placeVerdicts(quest) : [];
  const hunted = new Set(bounty.map(b => b.place));
  const twoDoors = (field: number) => ENTRANCES.filter(e => e.field === field).length > 1;
  return [
    ...verdicts.filter(v => v.verdict === 'skip' && !hunted.has(v.place)).map(v => ({
      kind: 'skip' as const, act: v.act, subject: v.place, text: `Do not waste your strength, my friend. There is nothing you need in ${v.place}.` })),
    ...(doors ?? []).filter(d => d.entrance.field !== d.inside.field).map(({ entrance: e, inside }) => ({
      kind: 'path' as const, act: e.act, subject: inside.dungeonName,
      text: twoDoors(e.field)
        ? `The old paths have shifted. A door in ${e.fieldName} now leads to ${inside.dungeonName}.`
        : `The old paths have shifted. The dungeon door in ${e.fieldName} now leads to ${inside.dungeonName}.` })),
    ...bounty.filter(b => b.moved).map(sighting),
  ];
}

export function bountyLine(bounty: readonly BountySpot[]): string {
  const names = bounty.map(b => b.name);
  return `${cap(NUMBERS[names.length])} fiends have a price on their heads: ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}. `
    + `Slay any ${NUMBERS[BOUNTY_KILLS]} of them before you face Baal.`;
}
const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** vo.json key → line, for the gossip these options change. */
export function cainClues(input: ClueInput): Record<string, string> {
  const { seed, clues, bounty, moved, doors, quest } = input;
  const out: Record<string, string> = {};
  if (!clues && !bounty.length) return out;
  const rng = createRNG(seed ^ 0x434c5545); // 'CLUE'
  // Doors to dungeons with a quest spot come first: those are the ones players look for.
  const wanted = new Set(quest ? placeVerdicts(quest).map(v => v.place) : []);
  const pool = clues ? rng.shuffle(allClues(input)) : [];
  pool.sort((a, b) => Number(b.kind === 'path' && wanted.has(b.subject)) - Number(a.kind === 'path' && wanted.has(a.subject)));
  // Without moved doors he runs short, and would only repeat how many items lie in each act.
  const others = clues && !doors ? rng.shuffle(moved.filter(m => !bounty.some(b => b.name === m.name)).map(sighting)) : [];
  for (const act of [1, 2, 3]) {
    const keys: string[] = CAIN_GOSSIP_KEYS.filter(k => k.startsWith(act === 1 ? 'CainGossip' : `CainAct${act}Gossip`));
    if (quest) keys.shift(); // how many items lie in each act (hints.ts)
    if (bounty.length) out[keys.shift()!] = bountyLine(bounty);
    const here = (c: Clue) => c.act === act || (act === 3 && c.act > 3);
    const mine = (kind: Kind) => pool.filter(c => c.kind === kind && here(c));
    const queues: Clue[][] = [mine('path'), mine('skip'), mine('sighting')];
    while (keys.length && queues.some(q => q.length)) {
      for (const q of queues) if (keys.length && q.length) out[keys.shift()!] = q.shift()!.text;
    }
    for (const c of others.filter(here).slice(0, keys.length)) out[keys.shift()!] = c.text;
  }
  return out;
}

/** Where a needed place is, as the townspeople put it. */
interface Region {
  /** "the Dry Hills" */
  name: string;
  /** "behind a door in the Dry Hills" */
  where: string;
  /** The part of the world, for Cain's road. */
  part: string;
}

const WILDS = 'the Rogue wilderness', MONASTERY = 'the Rogue Monastery', DESERT = 'the desert of Lut Gholein';
const PALACE = "Jerhyn's palace", TOMB = "Tal Rasha's tomb", JUNGLE = 'the Kurast jungles', CITY = 'the city of Kurast';
const region = (name: string, part: string, where = `in ${name}`): Region => ({ name, where, part });
const INSIDE_MONASTERY = region(MONASTERY, MONASTERY, `inside ${MONASTERY}`);
const INSIDE_PALACE = region(PALACE, PALACE, `beyond the doors of ${PALACE}`);

/** Places that aren't behind a shuffled door. */
const REGIONS: Readonly<Record<string, Region>> = {
  'the Cold Plains': region('the Cold Plains', WILDS), 'the Stony Field': region('the Stony Field', WILDS),
  'the Dark Wood': region('the Dark Wood', WILDS), 'the Burial Grounds': region('the Burial Grounds', WILDS),
  Tristram: region('Tristram', WILDS),
  'the Barracks': INSIDE_MONASTERY, 'the Jail': INSIDE_MONASTERY, 'the Cathedral': INSIDE_MONASTERY, 'the Catacombs': INSIDE_MONASTERY,
  "Radament's Lair": region('the sewers of Lut Gholein', DESERT, 'in the sewers beneath Lut Gholein'),
  'the Far Oasis': region('the Far Oasis', DESERT), 'the Lost City': region('the Lost City', DESERT),
  'the Palace Cellar': INSIDE_PALACE, 'the Arcane Sanctuary': INSIDE_PALACE, "Duriel's Lair": region(TOMB, TOMB),
  'the Flayer Jungle': region('the Flayer Jungle', JUNGLE), 'Lower Kurast': region('Lower Kurast', CITY),
  'the Kurast Sewers': region('the sewers of Kurast', CITY, 'in the sewers beneath Kurast'),
};
const JUNGLE_FIELDS: ReadonlySet<string> = new Set(['the Spider Forest', 'the Flayer Jungle']);

export function regionOf(place: string, doors: readonly EntranceLink[] | null): Region {
  // Act V only ever holds a copy, so the dungeon itself is in the first three acts.
  const link = doors?.find(d => d.entrance.act !== 5 && d.inside.dungeonName === place);
  const door = link?.entrance ?? ENTRANCES.find(e => e.dungeonName === place);
  if (door) {
    const part = door.act === 1 ? WILDS : door.act === 2 ? DESERT : JUNGLE_FIELDS.has(door.fieldName) ? JUNGLE : CITY;
    return region(door.fieldName, part, `behind a door in ${door.fieldName}`);
  }
  const known = REGIONS[place];
  if (!known) throw new Error(`clues: no region for ${place}`);
  return known;
}

export interface Stop { loc: PoolLocation; item: ItemCode; act: 1 | 2 | 3; place: string; region: Region; danger: Danger }

/** How much stronger the next stop may be before Cain sends you to another part of the world. */
const STAY_NEARBY = 2;

/** Every spot that holds something you need, weakest enemies first as far as the gates allow. */
export function road(quest: QuestPlacement, doors: readonly EntranceLink[] | null, danger: DangerMap): Stop[] {
  const { placements, opts } = quest;
  const required = requiredItems(quest), owned = new Set(startItems(opts));
  const left = activeLocations(opts).flatMap((loc): Stop[] => {
    const item = placements.get(loc.id);
    if (!item || !required.has(item)) return [];
    const place = spotPlace(loc);
    return [{ loc, item, act: loc.act, place, region: regionOf(place, doors), danger: danger.spot(loc, place) }];
  });
  const stops: Stop[] = [];
  while (left.length) {
    const open = left.filter(s => canReach(s.loc, owned, opts)).sort((a, b) => a.danger[0] - b.danger[0]);
    if (!open.length) throw new Error('clues: a needed item is out of reach');
    const here = stops[stops.length - 1]?.region.part;
    const next = open.find(s => s.region.part === here && s.danger[0] <= open[0].danger[0] + STAY_NEARBY) ?? open[0];
    left.splice(left.indexOf(next), 1);
    stops.push(next);
    owned.add(next.item);
  }
  return stops;
}

/** What Cain ends every line with: only where to begin and what to leave for last. The whole
 *  order gave the run away (Andrew's play test); the townspeople hint at what lies between. */
export function roadLine(stops: readonly Stop[]): string {
  const parts = stops.map(s => s.region.part).filter((p, i, all) => p !== all[i - 1]);
  if (!parts.length) return '';
  const last = parts[parts.length - 1];
  // A part you pass through earlier as well can't be left for last.
  return `I would begin in ${parts[0]}${parts.indexOf(last) === parts.length - 1 && parts.length > 1 ? `, and leave ${last} for last` : ''}.`;
}

/** Levels apart before one region counts as clearly stronger than another, or than it used to be. */
export const ORDER_GAP = 4;
export const CHANGED_GAP = 5;

/** Region names, weaker first, where the first should come before the second. */
export function orderPairs(stops: readonly Stop[]): { easy: Stop; hard: Stop }[] {
  const names = [...new Set(stops.map(s => s.region.name))];
  const at = (name: string) => stops.filter(s => s.region.name === name);
  return names.flatMap(a => names.filter(b => b !== a && at(a).every(x => at(b).every(y =>
    y.danger[0] - x.danger[0] >= ORDER_GAP && y.danger[1] >= x.danger[1] && y.danger[2] >= x.danger[2]
    && stops.indexOf(x) < stops.indexOf(y),
  ))).map(b => ({ easy: at(a)[0], hard: at(b)[0] })));
}

/** Dungeons of Acts I to III that are much stronger or weaker than the base game's, by the act they are in now. */
export function changedDungeons(doors: readonly EntranceLink[] | null, now: DangerMap, before: DangerMap): { act: number; text: string }[] {
  return (doors ?? []).filter(d => d.entrance.act !== 5).flatMap(({ entrance, inside }) => {
    const name = inside.dungeonName, a = before.place(name), b = now.place(name);
    const by = (sign: 1 | -1) => sign * (b[0] - a[0]) >= CHANGED_GAP && sign * (b[1] - a[1]) >= 0 && sign * (b[2] - a[2]) >= 0;
    if (by(1)) return [{ act: entrance.act, text: `Beware of ${name}. What lives there now is far deadlier than the old tales say.` }];
    if (by(-1)) return [{ act: entrance.act, text: `Do not fear ${name} as the old tales do. What lives there now is far weaker.` }];
    return [];
  });
}

const NOTHING_HERE: Readonly<Record<1 | 2 | 3, string>> = {
  1: 'Nothing you need to stop the Prime Evils lies near our camp. Look to other lands.',
  2: 'Nothing you need to stop the Prime Evils lies in these deserts. Look to other lands.',
  3: 'Nothing you need to stop the Prime Evils lies around Kurast. Look to other lands.',
};
/** Which item or place each retiring line is about. */
const RETIRES: Readonly<Record<RetiringQuest, (s: Stop) => boolean>> = {
  radament: s => s.loc.id === 'radament', taintedSun: s => s.item === 'vip', duriel: s => s.loc.id === 'duriel',
};
const skipLine = (place: string) => `Save your strength. There is nothing you need in ${place}.`;
const SKIP_LINE = /There is nothing you need in (.+)\.$/;
/** Hints per person: few enough that each is heard often. */
const HINTS_EACH = 3;

export interface TownInput {
  seed: number;
  /** The quest shuffle, or null when it is off or its hints are: then only changed dungeons are told. */
  quest: QuestPlacement | null;
  doors: readonly EntranceLink[] | null;
  /** The finished seed, and the base game. */
  danger: DangerMap;
  vanilla: DangerMap;
  /** Cain's own lines and the bounty, so nobody repeats him or waves you past a target. */
  cain: Readonly<Record<string, string>>;
  bounty: readonly BountySpot[];
}

/** vo.json key → line, for everyone in town but Cain, plus the sentence Cain ends his lines with. */
export function townGossip({ seed, quest, doors, danger, vanilla, cain, bounty }: TownInput): { lines: Record<string, string>; cainRoad: string } {
  const rng = createRNG(seed ^ 0x54414c4b); // 'TALK'
  const stops = quest ? road(quest, doors, danger) : [];
  const pairs = rng.shuffle(orderPairs(stops));
  const changed = rng.shuffle(changedDungeons(doors, danger, vanilla));
  const say = (template: string, words: Record<string, string>) =>
    template.replace(/\{(\w+)\}/g, (_, w: string) => (w === 'Easy' ? cap(words.easy) : words[w]));
  type Hint = (p: Townsperson) => string;
  const nudge = (s: Stop): Hint => p => say(SAYINGS[p.who].nudge, { where: s.region.where });
  const order = ({ easy, hard }: { easy: Stop; hard: Stop }): Hint => p => say(SAYINGS[p.who].order, { easy: easy.region.name, hard: hard.region.name });
  const wheres = stops.filter((s, i) => stops.findIndex(o => o.region.where === s.region.where) === i);
  // Places Cain already tells you to skip are his, and one with a bounty target is no place to skip.
  const taken = new Set([...bounty.map(b => b.place), ...Object.values(cain).map(line => SKIP_LINE.exec(line)?.[1])]);
  const skips = rng.shuffle((quest ? placeVerdicts(quest) : []).filter(v => v.verdict === 'skip' && !taken.has(v.place)));

  const lines: Record<string, string> = {};
  for (const act of [1, 2, 3] as const) {
    const people = TOWNSPEOPLE.filter(p => p.act === act);
    const hints = new Map(people.map(p => [p, [] as Hint[]]));
    /**
     * Deals each hint to one person, whoever has the fewest, and returns the ones left over. No
     * hint is dealt twice in a town: hearing it from three people in a row is noise (Andrew's
     * play test). The same hint can come up again in another town.
     */
    const deal = (to: readonly Townsperson[], from: readonly Hint[], upTo: number) => from.filter(hint => {
      const p = to.filter(x => hints.get(x)!.length < upTo).sort((a, b) => hints.get(a)!.length - hints.get(b)!.length)[0];
      if (p) hints.get(p)!.push(hint);
      return !p;
    });
    const nudgers = rng.shuffle(people.filter(p => p.role === 'nudge')), warners = rng.shuffle(people.filter(p => p.role === 'warn'));

    // Everyone's own act first; the first stops elsewhere come after.
    const near = rng.shuffle(wheres.filter(s => s.act === act)).map(nudge), far = wheres.filter(s => s.act !== act).map(nudge);
    deal(nudgers, [...(stops.length && !near.length ? [() => NOTHING_HERE[act]] : near), ...far], HINTS_EACH);

    const nearby = (x: { easy: Stop; hard: Stop }) => x.easy.act === act || x.hard.act === act;
    const strange = deal(warners, changed.filter(c => c.act === act).map(c => () => c.text), 1);
    deal(warners, [...pairs.filter(nearby), ...pairs.filter(x => !nearby(x))].map(order), HINTS_EACH);
    // Whoever has little to say gets a dungeon that changed, or one you can skip.
    deal([...warners, ...nudgers], [...strange, ...skips.filter(v => v.act === act).map(v => () => skipLine(v.place))], HINTS_EACH - 1);

    for (const p of people) {
      const mine = hints.get(p)!;
      // With nothing left that is new, they keep the game's own gossip.
      if (!mine.length) continue;
      const texts = mine.map(hint => hint(p)), keys = [...p.keys];
      // A line that goes away with a quest suits the hint about that quest's place, for whoever has it.
      for (const [ends, own] of Object.entries(p.untilDone) as [RetiringQuest, readonly string[]][]) {
        const stop = ends === 'radament' && quest?.bookMoved ? undefined : stops.find(RETIRES[ends]), text = stop && nudge(stop)(p);
        if (text && texts.includes(text)) for (const key of own) lines[key] = text;
        else keys.push(...own);
      }
      rng.shuffle(keys).forEach((key, i) => { lines[key] = texts[i % texts.length]; });
    }
  }
  return { lines, cainRoad: roadLine(stops) };
}
