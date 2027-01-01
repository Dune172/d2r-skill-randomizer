import { createRNG, type SeededRNG } from '../seed';
import {
  ITEMS, ONE_ITEM_HANDLER, PLAIN_CHEST_HANDLER, activeLocations, canHost, cainRescued, canReach, fillerItems, gateOf, gateOpen, goalReached, keyItems,
  poolItems,
  type Act, type Gate, type HostModes, type ItemCode, type LocationId, type ObjectLocation, type OpenActsOptions,
  type PoolLocation,
} from './pool';

/** Sub-RNG tag ('OPNA'): the main pipeline's RNG order and every existing seed stay as they were. */
export const OPEN_ACTS_RNG_TAG = 0x4f504e41;
const MAX_TRIES = 500;

export interface ManifestEntry {
  item: ItemCode;
  itemName: string;
  key: boolean;
  location: LocationId;
  locationName: string;
  act: Act;
  kind: 'object' | 'boss';
  /** Playthrough sphere the item is collected in (0 = reachable from the start). */
  sphere: number;
}

export interface OpenActsShuffle {
  /** Item at each filled location. */
  placements: Map<LocationId, ItemCode>;
  /** OperateFn for every object host in the pool, including vacant ones. */
  objectHandlers: Map<string, number>;
  /** Object hosts whose InitFn would leave them unclickable, so it is cleared. */
  clearedInits: Set<string>;
  /** Boss rows that get a guaranteed drop. */
  bossDrops: { location: PoolLocation; item: ItemCode }[];
  manifest: ManifestEntry[];
  /** Fill attempts; 0 for a placement given from outside (Archipelago). */
  tries: number;
}

interface Sweep {
  owned: Set<ItemCode>;
  /** Location ids by sphere. */
  spheres: LocationId[][];
}

/**
 * Collect everything reachable, sphere by sphere: items found in one sphere open gates in the
 * next. `opts` decides which acts start open; without it all three do.
 */
export function sweep(
  locs: PoolLocation[], placed: ReadonlyMap<LocationId, ItemCode>, start: Iterable<ItemCode>,
  opts: OpenActsOptions = { startWithCube: false, bossLocations: true },
): Sweep {
  const owned = new Set(start);
  const visited = new Set<LocationId>();
  const spheres: LocationId[][] = [];
  for (;;) {
    const sphere = locs.filter(l => !visited.has(l.id) && canReach(l, owned, opts)).map(l => l.id);
    if (!sphere.length) break;
    for (const id of sphere) visited.add(id);
    spheres.push(sphere);
    for (const id of sphere) {
      const item = placed.get(id);
      if (item) owned.add(item);
    }
  }
  return { owned, spheres };
}

/**
 * With every act closed (pool 2 on), the Scroll of Inifuss stays on its tree: entering
 * Lut Gholein closes Cain's quest, and the game then refuses the Scroll wherever it lies.
 * Starters with acts open begin with Cain rescued, so they need no pin. Pool 1 keeps its
 * old output for seeds and challenges made before the launch.
 */
export function scrollPinned(opts: OpenActsOptions): boolean {
  return (opts.pool ?? 1) >= 2 && !(opts.openActs ?? [2, 3]).includes(2);
}

function pick<T>(rng: SeededRNG, xs: T[]): T {
  return xs[Math.floor(rng.next() * xs.length)];
}

const RELICS: readonly ItemCode[] = ['qhr', 'qey', 'qbr'];
/** Odds that a gated place holds an item you need (pool version 3). */
const SHAPE_ODDS = { palace: 0.6, palaceStaff: 0.75, duriel: 0.6 } as const;
/** Failed fills before a pool 3 seed rolls another shape. */
const TRIES_PER_SHAPE = 50;

/** Needed items put behind gates before the fill; every other needed item goes to a free spot. */
type Shape = { gate: Gate; item: ItemCode }[];

/**
 * Pool version 3: each gated place rolls whether it holds an item you need, so some seeds
 * run Amulet -> Palace -> Duriel -> Mephisto and others have no chain at all.
 *
 * With Act III open the Cube is never put behind a gate: once the Travincal Council has
 * dropped the Flail, its next kill gives a Cube to a player without one (D2MOO A3Q5), which
 * would walk around the gate.
 *
 * Tristram is never a gate to roll: it is either open from the start or holds nothing needed
 * (tristramSafe).
 */
function rollShape(rng: SeededRNG, opts: OpenActsOptions): Shape {
  const gates = new Set(activeLocations(opts).map(l => gateOf(l, opts)));
  const parts: ItemCode[] = opts.startWithCube || (opts.openActs ?? [2, 3]).includes(3) ? ['msf'] : ['msf', 'box'];
  const left = new Set<ItemCode>([...parts, ...RELICS]);
  const shape: Shape = [];
  const put = (gate: Gate, from: readonly ItemCode[]) => {
    const item = pick(rng, from.filter(k => left.has(k)));
    left.delete(item);
    shape.push({ gate, item });
  };
  if (gates.has('palace') && rng.next() < SHAPE_ODDS.palace) {
    put('palace', parts.some(k => left.has(k)) && rng.next() < SHAPE_ODDS.palaceStaff ? parts : RELICS);
  }
  if (gates.has('duriel') && rng.next() < SHAPE_ODDS.duriel) put('duriel', RELICS);
  return shape;
}

/** `shape` is given from pool version 3 on; without it the older forced chain applies. */
function attempt(
  rng: SeededRNG, opts: OpenActsOptions, modes: HostModes, shape?: Shape,
): Map<LocationId, ItemCode> | null {
  const locs = activeLocations(opts);
  const start: ItemCode[] = opts.startWithCube ? ['box'] : [];
  let keys = rng.shuffle(keyItems(opts));
  const placed = new Map<LocationId, ItemCode>();
  if (scrollPinned(opts)) {
    placed.set('inifuss-tree', 'bks');
    keys = keys.filter(k => k !== 'bks');
  }

  // With bosses in the pool, build the two-step chain up front instead of hoping the
  // fill finds one: a Horadric Staff part behind Tristram, and a Khalim organ on Duriel.
  // Seeds then share an order to discover: scroll -> Tristram -> Duriel -> Mephisto.
  if (shape) {
    for (const { gate, item } of shape) {
      const spots = locs.filter(l => gateOf(l, opts) === gate && !placed.has(l.id) && canHost(l, ITEMS[item], modes));
      if (!spots.length) return null;
      placed.set(pick(rng, spots).id, item);
      keys = keys.filter(k => k !== item);
    }
  } else if (opts.bossLocations) {
    const staffPart = pick(rng, keys.filter(k => k === 'msf' || k === 'box'));
    const tristram = locs.filter(l => l.gate === 'tristram' && canHost(l, ITEMS[staffPart], modes));
    const organ = pick(rng, keys.filter(k => k === 'qhr' || k === 'qey' || k === 'qbr'));
    placed.set(pick(rng, tristram).id, staffPart);
    placed.set('duriel', organ);
    keys = keys.filter(k => k !== staffPart && k !== organ);
  }

  // Keys held to one act go first, while that act still has free spots (none in pool 1).
  keys = [...keys.filter(k => ITEMS[k].onlyAct !== undefined), ...keys.filter(k => ITEMS[k].onlyAct === undefined)];

  // Assumed fill: place each key where it is reachable while holding every key not yet placed.
  for (let i = 0; i < keys.length; i++) {
    const item = ITEMS[keys[i]];
    const { spheres } = sweep(locs, placed, [...start, ...keys.slice(i + 1)], opts);
    const reach = new Set(spheres.flat());
    const candidates = locs.filter(l => reach.has(l.id) && !placed.has(l.id) && canHost(l, item, modes)
      && (!shape || gateOf(l, opts) === 'none'));
    if (!candidates.length) return null;
    placed.set(pick(rng, candidates).id, item.code);
  }

  // Fillers go wherever their item can be given (object-only fillers: object slots); every
  // filler must find a home.
  for (const code of rng.shuffle(fillerItems(opts))) {
    const item = ITEMS[code];
    const candidates = locs.filter(l => !placed.has(l.id) && canHost(l, item, modes));
    if (!candidates.length) return null;
    placed.set(pick(rng, candidates).id, code);
  }
  return placed;
}

/** Rules that make a beatable shuffle also an interesting one. */
export function interesting(placed: ReadonlyMap<LocationId, ItemCode>, opts: OpenActsOptions): boolean {
  const locs = new Map(activeLocations(opts).map(l => [l.id, l]));
  const where = new Map<ItemCode, PoolLocation>();
  for (const [id, item] of placed) where.set(item, locs.get(id)!);
  if ((opts.pool ?? 1) >= 3) return interestingV3(where, opts);
  const keys = keyItems(opts);
  const moved = keys.filter(k => where.get(k)!.act !== ITEMS[k].vanillaAct).length;
  if (moved < Math.min(4, keys.length - 1)) return false;
  if (!keys.some(k => where.get(k)!.gate !== 'none')) return false;
  const staffInAct2 = where.get('msf')!.act === 2;
  if (opts.startWithCube ? staffInAct2 : staffInAct2 && where.get('box')!.act === 2) return false;
  // With bosses in the pool, insist on a two-step chain (a key behind a gate whose own key
  // is behind a gate, e.g. Tristram -> Staff of Kings -> Duriel -> Khalim's Heart), so the
  // seed has a real order to discover. Without bosses, Tristram is the only gate.
  if (opts.bossLocations) {
    const { spheres } = sweep(activeLocations(opts), placed, opts.startWithCube ? ['box'] : [], opts);
    let deepest = -1;
    spheres.forEach((ids, n) => {
      if (ids.some(id => { const item = placed.get(id); return item !== undefined && ITEMS[item].key; })) deepest = n;
    });
    if (deepest < 2) return false;
  }
  return true;
}

/**
 * Pool version 3: at least three of the items that can move really did, the Staff isn't simply
 * assembled in Act II, and an Act III that starts open holds something you need. A part behind
 * the Palace counts as moved and hidden. Gates and depth are rollShape's business, so nothing
 * here asks for them.
 */
function interestingV3(where: ReadonlyMap<ItemCode, PoolLocation>, opts: OpenActsOptions): boolean {
  const keys = keyItems(opts);
  const movable = keys.filter(k => ITEMS[k].onlyAct === undefined);
  const moved = movable.filter(k => where.get(k)!.act !== ITEMS[k].vanillaAct || gateOf(where.get(k)!, opts) !== 'none').length;
  if (moved < Math.min(3, movable.length - 1)) return false;
  if ((opts.openActs ?? [2, 3]).includes(3) && !keys.some(k => where.get(k)!.act === 3)) return false;
  const plain = (k: ItemCode) => where.get(k)!.act === 2 && gateOf(where.get(k)!, opts) === 'none';
  return !(plain('msf') && (opts.startWithCube || plain('box')));
}

/**
 * From pool version 3 on, no needed item lies in a Tristram that can shut. Leaving Act I
 * before freeing Cain closes his quest, and the Scroll and the Cairn Stones then do nothing,
 * so only a starter with Cain rescued is sure to get in.
 */
export function tristramSafe(placed: ReadonlyMap<LocationId, ItemCode>, opts: OpenActsOptions): boolean {
  if ((opts.pool ?? 1) < 3) return true;
  const keys = new Set(keyItems(opts));
  return !activeLocations(opts).some(l => gateOf(l, opts) === 'tristram' && placed.has(l.id) && keys.has(placed.get(l.id)!));
}

/** The shuffle can be finished: Duriel and Mephisto are both reachable from the start. */
export function beatable(placed: ReadonlyMap<LocationId, ItemCode>, opts: OpenActsOptions): boolean {
  if (!tristramSafe(placed, opts)) return false;
  const { owned } = sweep(activeLocations(opts), placed, opts.startWithCube ? ['box'] : [], opts);
  return gateOpen('duriel', owned, opts) && goalReached(owned) && keyItems(opts).every(k => owned.has(k));
}

/**
 * Why a placement made elsewhere (the Archipelago world) can't be used, or null when it
 * can: every spot active, every pool item placed exactly once where it can be given, and
 * the shuffle beatable. Not `interesting`: that only steers our own fill.
 */
export function validatePlacement(
  placed: ReadonlyMap<string, string>, opts: OpenActsOptions, modes: HostModes,
): string | null {
  const locs = new Map(activeLocations(opts).map(l => [l.id as string, l]));
  const pool = new Set<string>([...keyItems(opts), ...fillerItems(opts), ...(scrollPinned(opts) ? ['bks'] : [])]);
  const seen = new Set<string>();
  for (const [id, code] of placed) {
    const loc = locs.get(id);
    if (!loc) return `${id} is not a spot of this shuffle`;
    if (!pool.has(code)) return `${code} is not an item of this shuffle`;
    if (seen.has(code)) return `${code} is placed twice`;
    seen.add(code);
    if (!canHost(loc, ITEMS[code as ItemCode], modes)) return `${loc.id} cannot give ${code}`;
  }
  const missing = [...pool].filter(c => !seen.has(c));
  if (missing.length) return `not placed: ${missing.join(', ')}`;
  if (scrollPinned(opts) && placed.get('inifuss-tree') !== 'bks') return 'with every act closed the Scroll of Inifuss stays on its tree';
  if (!beatable(placed as ReadonlyMap<LocationId, ItemCode>, opts)) return 'the shuffle cannot be finished';
  return null;
}

function vacantHandler(loc: ObjectLocation, opts: OpenActsOptions, modes: HostModes): number {
  // With freeSpots, from pool 3 on, every empty spot gives one ordinary item, so you can see it was searched
  // (found in play 2026-12: an empty tree and the Moldy Tome did nothing, a plain chest comes
  // up empty 4 times in 10, and another item's handler gives a second copy of that item).
  if (opts.freeSpots && (opts.pool ?? 1) >= 3) return ONE_ITEM_HANDLER;
  if (loc.chest) return PLAIN_CHEST_HANDLER;
  if (loc.vacantHandler !== undefined) return loc.vacantHandler;
  if (loc.vanilla === undefined) throw new Error(`open-acts: ${loc.objectClass} has no handler for an empty slot`);
  // With Cain rescued the Scroll's handler only plays the tree's animation.
  if (loc.vanilla === 'bks' && (opts.pool ?? 1) >= 3 && cainRescued(opts)) return ITEMS.bks.handler!;
  // A non-chest host keeps a filler's handler (its own when its vanilla item is a filler).
  // A duplicate filler source is harmless: those handlers skip a player who has the item.
  const own = ITEMS[loc.vanilla];
  if (!own.key && own.handler !== null && canHost(loc, own, modes)) return own.handler;
  const filler = poolItems().filter(i => !i.key).find(i => canHost(loc, i, modes));
  if (!filler || filler.handler === null) throw new Error(`open-acts: no safe handler for vacant ${loc.objectClass}`);
  return filler.handler;
}

/**
 * Whether the spot's InitFn has to go. The hosts that aren't chests ask their own quest whether
 * they are already used, and a used one can't be clicked: the Malus, Lam Esen's Tome and the
 * Gidbinn altar once that quest is rewarded, the Moldy Tome once the Countess is dead, the Viper
 * altar once the Amulet dropped elsewhere, and the Tree of Inifuss (9) in every game of a
 * character whose Cain is rescued, which is every starter (seen in play 2026-12-30). From pool 3
 * on those holding another quest's item lose it. With freeSpots the tree and the empty ones do
 * too, or being clickable would give the item away. Pools 1 and 2 only free the tree, and only
 * with freeSpots.
 */
function clearsInit(loc: ObjectLocation, item: ItemCode | undefined, opts: OpenActsOptions): boolean {
  if ((opts.pool ?? 1) >= 3) {
    if (loc.chest || (item && item === loc.vanilla)) return false;
    return !!opts.freeSpots || (!!item && loc.vanilla !== 'bks');
  }
  return !!opts.freeSpots && loc.vanilla === 'bks' && cainRescued(opts) && !!item;
}

/** The handlers, boss drops and playthrough of a finished placement. */
export function buildShuffle(
  placed: Map<LocationId, ItemCode>, opts: OpenActsOptions, modes: HostModes, tries: number,
): OpenActsShuffle {
  const locs = activeLocations(opts);
  const objectHandlers = new Map<string, number>();
  const clearedInits = new Set<string>();
  const bossDrops: OpenActsShuffle['bossDrops'] = [];
  for (const loc of locs) {
    const item = placed.get(loc.id);
    if (loc.kind === 'object') {
      objectHandlers.set(loc.objectClass, item ? ITEMS[item].handler! : vacantHandler(loc, opts, modes));
      if (clearsInit(loc, item, opts)) clearedInits.add(loc.objectClass);
    }
    else if (item) bossDrops.push({ location: loc, item });
  }

  const { spheres } = sweep(locs, placed, opts.startWithCube ? ['box'] : [], opts);
  const sphereOf = new Map<LocationId, number>();
  spheres.forEach((ids, n) => ids.forEach(id => sphereOf.set(id, n)));
  const needed = new Set(keyItems(opts));
  const manifest: ManifestEntry[] = locs
    .filter(l => placed.has(l.id))
    .map(l => {
      const item = ITEMS[placed.get(l.id)!];
      return {
        item: item.code, itemName: item.name, key: needed.has(item.code), location: l.id, locationName: l.name,
        act: l.act, kind: l.kind, sphere: sphereOf.get(l.id)!,
      };
    })
    .sort((a, b) => a.sphere - b.sphere || Number(b.key) - Number(a.key) || a.act - b.act);
  return { placements: placed, objectHandlers, clearedInits, bossDrops, manifest, tries };
}

/** Build a placement chosen elsewhere (Archipelago); throws when it is not valid. */
export function shuffleFromPlacement(
  placed: ReadonlyMap<string, string>, opts: OpenActsOptions, modes: HostModes,
): OpenActsShuffle {
  const problem = validatePlacement(placed, opts, modes);
  if (problem) throw new Error(`open-acts: invalid placement: ${problem}`);
  return buildShuffle(new Map(placed) as Map<LocationId, ItemCode>, opts, modes, 0);
}

export function shuffleOpenActs(seed: number, opts: OpenActsOptions, modes: HostModes): OpenActsShuffle {
  const rng = createRNG(seed ^ OPEN_ACTS_RNG_TAG);
  const shaped = (opts.pool ?? 1) >= 3;
  let shape: Shape | undefined;
  for (let tries = 1; tries <= MAX_TRIES; tries++) {
    // A shape keeps its tries, so the rules below don't favor the shapes that pass easily.
    if (shaped && (tries - 1) % TRIES_PER_SHAPE === 0) shape = rollShape(rng, opts);
    const placed = attempt(rng, opts, modes, shape);
    if (!placed || !beatable(placed, opts) || !interesting(placed, opts)) continue;
    return buildShuffle(placed, opts, modes, tries);
  }
  throw new Error(`open-acts: no valid shuffle for seed ${seed} in ${MAX_TRIES} tries`);
}
