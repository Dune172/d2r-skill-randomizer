/**
 * Open Acts: the items and locations of the cross-act key-item shuffle.
 *
 * Acts I–III are open from the start (a patched starter save sets the act-access quest
 * flags and town waypoints). Progress is then gated only by items:
 *   - Tristram needs the Key to the Cairn Stones (Inifuss scroll decoded by Akara), unless
 *     Cain starts rescued: then the stones open the portal by themselves
 *   - the Palace needs Tainted Sun, which is done where the Viper amulet is found
 *   - Duriel needs the Horadric Staff = Cube + Staff of Kings + Viper amulet
 *   - Mephisto needs Khalim's Will = Cube + Flail (fixed) + Heart + Eye + Brain
 *
 * Object items move by giving a host object the item's quest handler (objects.txt
 * OperateFn). The handlers never check the act or level they run in, and re-drop when the
 * player lacks the item. Boss items are a guaranteed extra pick wrapped around every
 * treasure-class column of the monster.
 *
 * Fixed in vanilla places: Khalim's Flail (a Council drop coded to that monster), and in
 * pool version 1 the Viper amulet.
 *
 * Pool versions. A version's items and locations never change once released: seeds,
 * challenges and Archipelago rooms rebuild from them. Add new ones under a new version.
 * LocationId and ItemCode strings are a contract with running Archipelago rooms (their
 * placement is sent back to the site): add, never rename.
 *   1  the original nine items and seventeen spots (challenge 18, seeds made before 2027)
 *   2  adds the Viper amulet (Act II spots only: D2MOO A2Q3's altar handler works on any
 *      object, but sets Tainted Sun done only for a player in Act II), the Gidbinn (a boss
 *      drop: A3Q3's pickup and Ormus check only that the player holds it), the Tainted Sun
 *      and Gidbinn altars as spots, and twelve more boss spots.
 *   3  the gates as the game has them. With Act II open from the start Cain is rescued, so
 *      the Scroll of Inifuss is out of the pool (its handler then drops nothing) and Tristram
 *      is free; the Summoner and Fire Eye sit behind the Palace. Adds the Horadric Scroll,
 *      the Jade Figurine (a boss drop, a second source beside Act III's random one), the
 *      Horadric Scroll's chest, the Moldy Tome, Bone Ash and the Smith. fill.ts rolls which
 *      gated places hold a needed item instead of forcing them.
 */

export type Act = 1 | 2 | 3;

export type PoolVersion = 1 | 2 | 3;
export const POOL_VERSIONS: readonly PoolVersion[] = [1, 2, 3];
export const LATEST_POOL: PoolVersion = 3;

export type ItemCode = 'box' | 'msf' | 'bks' | 'qhr' | 'qey' | 'qbr' | 'hdm' | 'bbb' | 'leg' | 'vip' | 'g33'
  | 'tr1' | 'j34';

export interface PoolItem {
  code: ItemCode;
  name: string;
  /** objects.txt OperateFn that drops this item; null for an item only a boss can drop. */
  handler: number | null;
  /** Key items gate progress and are placed by logic; fillers fill the spots left. */
  key: boolean;
  vanillaAct: Act;
  /** Only object hosts can give it (its quest state is set by the handler itself). */
  objectOnly: boolean;
  /** The handler forces the OPERATING animation, so the host needs Mode1 frames. */
  needsOperatingMode: boolean;
  /** First pool version with this item. */
  since: PoolVersion;
  /** Only spots in this act can hold it. */
  onlyAct?: Act;
}

export const ITEMS: Record<ItemCode, PoolItem> = {
  box: { code: 'box', name: 'Horadric Cube', handler: 39, key: true, vanillaAct: 2, objectOnly: false, needsOperatingMode: false, since: 1 },
  msf: { code: 'msf', name: 'Staff of Kings', handler: 41, key: true, vanillaAct: 2, objectOnly: false, needsOperatingMode: false, since: 1 },
  // Akara decodes the scroll only if the Inifuss handler started the quest step, so it
  // never comes from a treasure class.
  bks: { code: 'bks', name: 'Scroll of Inifuss', handler: 12, key: true, vanillaAct: 1, objectOnly: true, needsOperatingMode: true, since: 1 },
  qhr: { code: 'qhr', name: "Khalim's Heart", handler: 57, key: true, vanillaAct: 3, objectOnly: false, needsOperatingMode: false, since: 1 },
  qey: { code: 'qey', name: "Khalim's Eye", handler: 58, key: true, vanillaAct: 3, objectOnly: false, needsOperatingMode: false, since: 1 },
  qbr: { code: 'qbr', name: "Khalim's Brain", handler: 59, key: true, vanillaAct: 3, objectOnly: false, needsOperatingMode: false, since: 1 },
  hdm: { code: 'hdm', name: 'Horadric Malus', handler: 21, key: false, vanillaAct: 1, objectOnly: true, needsOperatingMode: false, since: 1 },
  bbb: { code: 'bbb', name: "Lam Esen's Tome", handler: 28, key: false, vanillaAct: 3, objectOnly: true, needsOperatingMode: true, since: 1 },
  leg: { code: 'leg', name: "Wirt's Leg", handler: 33, key: false, vanillaAct: 1, objectOnly: true, needsOperatingMode: true, since: 1 },
  // The altar handler drops the amulet and ends the eclipse wherever it runs, but sets
  // Tainted Sun done only for a player in Act II, and that quest opens the Palace.
  vip: { code: 'vip', name: 'Amulet of the Viper', handler: 24, key: true, vanillaAct: 2, objectOnly: true, needsOperatingMode: true, since: 2, onlyAct: 2 },
  // No handler drops it (the vanilla altar spawns a Fetish boss that does), so it comes
  // from a boss. It gates only Blade of the Old Religion.
  g33: { code: 'g33', name: 'The Gidbinn', handler: null, key: false, vanillaAct: 3, objectOnly: false, needsOperatingMode: false, since: 2 },
  // Cain reads it in Act II, which starts the Horadric Staff quest; the handler checks no
  // act and stops once he has. Nothing needs it.
  tr1: { code: 'tr1', name: 'Horadric Scroll', handler: 40, key: false, vanillaAct: 2, objectOnly: true, needsOperatingMode: false, since: 3 },
  // Picking it up starts The Golden Bird, whose reward comes once (A3Q4). The game's own
  // drop from a random Act III unique stays as a second source.
  j34: { code: 'j34', name: 'Jade Figurine', handler: null, key: false, vanillaAct: 3, objectOnly: false, needsOperatingMode: false, since: 3 },
};

/** Handler used for an object slot left without a pool item (a plain chest). */
export const PLAIN_CHEST_HANDLER = 4;

/**
 * An armor stand's handler: always drops one piece of armor, then shows the object used up. It
 * asks nothing of the object or the quests. Chests come up empty about four times in ten.
 */
export const ONE_ITEM_HANDLER = 19;

/** 'palace' counts only from pool version 3: gateOf gives the gate that applies. */
export type Gate = 'none' | 'tristram' | 'palace' | 'duriel';

export type LocationId =
  | 'inifuss-tree' | 'malus' | 'wirt' | 'cube-chest' | 'staff-chest'
  | 'lam-esen' | 'heart-chest' | 'eye-chest' | 'brain-chest'
  | 'blood-raven' | 'andariel' | 'griswold' | 'radament' | 'summoner' | 'duriel'
  | 'sarina' | 'icehawk'
  // Pool version 2
  | 'viper-altar' | 'gidbinn-altar'
  | 'corpsefire' | 'bishibosh' | 'rakanishu' | 'treehead' | 'countess'
  | 'bloodwitch' | 'fangskin' | 'beetleburst' | 'coldworm' | 'fire-eye'
  | 'endugu' | 'stormtree'
  // Pool version 3
  | 'scroll-chest' | 'tower-tome' | 'bone-ash' | 'smith';

interface LocationBase {
  id: LocationId;
  /** Where the player finds it, in player-facing words. */
  name: string;
  act: Act;
  gate: Gate;
  /** First pool version with this spot (absent: 1). */
  since?: PoolVersion;
  /** Used only when bosses hold items (the Gidbinn altar: the Gidbinn moves only then). */
  withBosses?: boolean;
}

export interface ObjectLocation extends LocationBase {
  kind: 'object';
  /** objects.txt Class of the host row. */
  objectClass: string;
  /** objects.txt Name is "chest": a vacant slot becomes a plain chest. */
  chest: boolean;
  /** The pool item this host gives in vanilla (none: the Moldy Tome). */
  vanilla?: ItemCode;
  /** OperateFn of the slot when it holds nothing, for a host with no item of its own. */
  vacantHandler?: number;
  /**
   * The host's InitFn is cleared while it holds an item. The Moldy Tome's puts it in a mode
   * no handler accepts once the Forgotten Tower quest is done, which would strand the item.
   * The Tree of Inifuss has its own rule: fill.ts clearsInit.
   */
  clearInit?: boolean;
}

export interface BossLocation extends LocationBase {
  kind: 'boss';
  /** Rows whose treasure-class columns get the wrapper (all difficulties). */
  monstats?: string;
  superunique?: string;
}

export type PoolLocation = ObjectLocation | BossLocation;

export const LOCATIONS: PoolLocation[] = [
  { id: 'inifuss-tree', kind: 'object', name: 'the Tree of Inifuss in the Dark Wood', act: 1, gate: 'none', objectClass: 'InifussTree', chest: false, vanilla: 'bks' },
  { id: 'malus', kind: 'object', name: 'the Barracks', act: 1, gate: 'none', objectClass: 'Malus', chest: false, vanilla: 'hdm' },
  { id: 'wirt', kind: 'object', name: "Wirt's body in Tristram", act: 1, gate: 'tristram', objectClass: 'Wirt', chest: false, vanilla: 'leg' },
  { id: 'cube-chest', kind: 'object', name: 'the Halls of the Dead', act: 2, gate: 'none', objectClass: 'HoradricCubeChest', chest: true, vanilla: 'box' },
  { id: 'staff-chest', kind: 'object', name: 'the Maggot Lair', act: 2, gate: 'none', objectClass: 'StaffOfKingsChest', chest: true, vanilla: 'msf' },
  { id: 'lam-esen', kind: 'object', name: 'the Ruined Temple', act: 3, gate: 'none', objectClass: 'LamEsensTome', chest: false, vanilla: 'bbb' },
  { id: 'heart-chest', kind: 'object', name: 'the Kurast Sewers', act: 3, gate: 'none', objectClass: 'KhalimHeartChest', chest: true, vanilla: 'qhr' },
  { id: 'eye-chest', kind: 'object', name: 'the Spider Cavern', act: 3, gate: 'none', objectClass: 'KhalimEyeChest', chest: true, vanilla: 'qey' },
  { id: 'brain-chest', kind: 'object', name: 'the Flayer Dungeon', act: 3, gate: 'none', objectClass: 'KhalimBrainChest', chest: true, vanilla: 'qbr' },
  { id: 'blood-raven', kind: 'boss', name: 'Blood Raven', act: 1, gate: 'none', monstats: 'bloodraven' },
  { id: 'andariel', kind: 'boss', name: 'Andariel', act: 1, gate: 'none', monstats: 'andariel' },
  { id: 'griswold', kind: 'boss', name: 'Griswold', act: 1, gate: 'tristram', superunique: 'Griswold' },
  { id: 'radament', kind: 'boss', name: 'Radament', act: 2, gate: 'none', monstats: 'radament', superunique: 'Radament' },
  { id: 'summoner', kind: 'boss', name: 'the Summoner', act: 2, gate: 'palace', monstats: 'summoner', superunique: 'The Summoner' },
  { id: 'duriel', kind: 'boss', name: 'Duriel', act: 2, gate: 'duriel', monstats: 'duriel' },
  { id: 'sarina', kind: 'boss', name: 'Battlemaid Sarina', act: 3, gate: 'none', superunique: 'Sarina the Battlemaid' },
  { id: 'icehawk', kind: 'boss', name: 'Icehawk Riftwing', act: 3, gate: 'none', superunique: 'Icehawk Riftwing' },
  // Pool version 2. The boss spots are superuniques the Archipelago kill checks already
  // place reliably (plus the Countess, whose kill is a quest).
  { id: 'viper-altar', kind: 'object', name: 'the Claw Viper Temple', act: 2, gate: 'none', objectClass: 'TaintedSunShrine', chest: false, vanilla: 'vip', since: 2 },
  { id: 'gidbinn-altar', kind: 'object', name: 'the Flayer Jungle', act: 3, gate: 'none', objectClass: 'GidBInnDecoy', chest: false, vanilla: 'g33', since: 2, withBosses: true },
  { id: 'corpsefire', kind: 'boss', name: 'Corpsefire', act: 1, gate: 'none', superunique: 'Corpsefire', since: 2 },
  { id: 'bishibosh', kind: 'boss', name: 'Bishibosh', act: 1, gate: 'none', superunique: 'Bishibosh', since: 2 },
  { id: 'rakanishu', kind: 'boss', name: 'Rakanishu', act: 1, gate: 'none', superunique: 'Rakanishu', since: 2 },
  { id: 'treehead', kind: 'boss', name: 'Treehead WoodFist', act: 1, gate: 'none', superunique: 'Treehead WoodFist', since: 2 },
  { id: 'countess', kind: 'boss', name: 'the Countess', act: 1, gate: 'none', superunique: 'The Countess', since: 2 },
  { id: 'bloodwitch', kind: 'boss', name: 'Bloodwitch the Wild', act: 2, gate: 'none', superunique: 'Bloodwitch the Wild', since: 2 },
  { id: 'fangskin', kind: 'boss', name: 'Fangskin', act: 2, gate: 'none', superunique: 'Fangskin', since: 2 },
  { id: 'beetleburst', kind: 'boss', name: 'Beetleburst', act: 2, gate: 'none', superunique: 'Beetleburst', since: 2 },
  { id: 'coldworm', kind: 'boss', name: 'Coldworm the Burrower', act: 2, gate: 'none', superunique: 'Coldworm the Burrower', since: 2 },
  { id: 'fire-eye', kind: 'boss', name: 'Fire Eye', act: 2, gate: 'palace', superunique: 'Fire Eye', since: 2 },
  { id: 'endugu', kind: 'boss', name: 'Witch Doctor Endugu', act: 3, gate: 'none', superunique: 'Witch Doctor Endugu', since: 2 },
  { id: 'stormtree', kind: 'boss', name: 'Stormtree', act: 3, gate: 'none', superunique: 'Stormtree', since: 2 },
  // Pool version 3
  { id: 'scroll-chest', kind: 'object', name: "Radament's Lair", act: 2, gate: 'none', objectClass: 'HoradricScrollChest', chest: true, vanilla: 'tr1', since: 3 },
  { id: 'tower-tome', kind: 'object', name: 'the Moldy Tome in the Stony Field', act: 1, gate: 'none', objectClass: 'TowerTome', chest: false, vacantHandler: 6, clearInit: true, since: 3 },
  { id: 'bone-ash', kind: 'boss', name: 'Bone Ash', act: 1, gate: 'none', superunique: 'Boneash', since: 3 },
  { id: 'smith', kind: 'boss', name: 'the Smith', act: 1, gate: 'none', superunique: 'The Smith', since: 3 },
];

/**
 * Handlers proven (or vanilla) safe on a host without OPERATING frames (objects.txt
 * Mode1=0, which in practice is only the Malus). Chest handlers fall back to the OPENED
 * mode; the Malus handler is its own.
 */
export const NO_OPERATING_MODE_HANDLERS = new Set([21, 39, 40, 41, 57, 58, 59]);

export interface OpenActsOptions {
  /** The character starts with the Cube (start-with-cube option), so it is not shuffled. */
  startWithCube: boolean;
  /** Boss locations are used (off if the in-game spike shows TC quest drops fail). */
  bossLocations: boolean;
  /**
   * Acts open from the start (the starter save sets their act-access flags). Act I is
   * always open. A closed Act II is still reached by killing Andariel, who needs nothing,
   * but a closed Act III is only reached through Duriel, so it inherits the Duriel gate.
   * Acts IV and V hold no pool items, so only Act III matters here.
   * Defaults to [2, 3], the original all-open design.
   */
  openActs?: readonly number[];
  /** Pool version (absent: 1). */
  pool?: PoolVersion;
}

function poolOf(opts?: Pick<OpenActsOptions, 'pool'>): PoolVersion {
  return opts?.pool ?? 1;
}

/**
 * Starters with Act II open begin with Cain rescued (starter-save's rescueCain), in every
 * difficulty: the Cairn Stones then open Tristram by themselves (seen in game) and the
 * Scroll's handler drops nothing.
 */
export function cainRescued(opts: Pick<OpenActsOptions, 'openActs'>): boolean {
  return (opts.openActs ?? [2, 3]).includes(2);
}

/** The gate of a spot under these options and pool version. */
export function gateOf(loc: PoolLocation, opts: Pick<OpenActsOptions, 'pool' | 'openActs'>): Gate {
  if (loc.gate === 'palace') return poolOf(opts) >= 3 ? 'palace' : 'none';
  if (loc.gate === 'tristram') return poolOf(opts) >= 3 && cainRescued(opts) ? 'none' : 'tristram';
  return loc.gate;
}

/** Whether `owned` lets the player reach `loc`: its own gate, plus Act III's access when that act starts closed. */
export function canReach(loc: PoolLocation, owned: ReadonlySet<ItemCode>, opts: OpenActsOptions): boolean {
  if (!gateOpen(gateOf(loc, opts), owned, opts)) return false;
  const open = opts.openActs ?? [2, 3];
  return loc.act !== 3 || open.includes(3) || gateOpen('duriel', owned, opts);
}

/** Items of a pool version, in table order. */
export function poolItems(opts?: Pick<OpenActsOptions, 'pool'>): PoolItem[] {
  const v = poolOf(opts);
  return (Object.values(ITEMS) as PoolItem[]).filter(i => i.since <= v);
}

/**
 * The items a run needs. Never the Scroll of Inifuss from pool version 3 on: Tristram, all it
 * opens, holds a needed item only when it is open from the start (fill.ts tristramSafe).
 */
export function keyItems(opts: OpenActsOptions): ItemCode[] {
  return poolItems(opts)
    .filter(i => i.key && !(opts.startWithCube && i.code === 'box')
      && !(i.code === 'bks' && poolOf(opts) >= 3))
    .map(i => i.code);
}

/** Fillers of the pool; one that only a boss can drop needs boss spots. */
export function fillerItems(opts?: Pick<OpenActsOptions, 'pool' | 'bossLocations'>): ItemCode[] {
  return poolItems(opts)
    .filter(i => !i.key && (i.handler !== null || opts?.bossLocations === true))
    .map(i => i.code);
}

export function activeLocations(opts: OpenActsOptions): PoolLocation[] {
  const v = poolOf(opts);
  return LOCATIONS.filter(l => (l.since ?? 1) <= v
    && (l.kind === 'object' ? !l.withBosses || opts.bossLocations : opts.bossLocations));
}

/**
 * Whether `owned` opens a gate. Khalim's Flail is always reachable, and so is the Viper
 * amulet in pool version 1.
 */
export function gateOpen(gate: Gate, owned: ReadonlySet<ItemCode>, opts?: Pick<OpenActsOptions, 'pool'>): boolean {
  switch (gate) {
    case 'none': return true;
    case 'tristram': return owned.has('bks');
    case 'palace': return owned.has('vip');
    case 'duriel': return owned.has('box') && owned.has('msf') && (poolOf(opts) < 2 || owned.has('vip'));
  }
}

/** Mephisto: Khalim's Will needs the Cube and all three organs. */
export function goalReached(owned: ReadonlySet<ItemCode>): boolean {
  return owned.has('box') && owned.has('qhr') && owned.has('qey') && owned.has('qbr');
}

/** Mode1 per objects.txt Class, so host rules come from data, not a hand list. */
export type HostModes = ReadonlyMap<string, boolean>;

export function canHost(loc: PoolLocation, item: PoolItem, hostHasOperatingMode: HostModes): boolean {
  if (item.onlyAct !== undefined && loc.act !== item.onlyAct) return false;
  // A boss drops keys and boss-only fillers; object-only items need their handler.
  if (loc.kind === 'boss') return !item.objectOnly && (item.key || item.handler === null);
  if (item.handler === null) return false;
  const hasMode = hostHasOperatingMode.get(loc.objectClass);
  if (hasMode === undefined) throw new Error(`open-acts: no objects.txt row for ${loc.objectClass}`);
  if (hasMode) return true;
  return !item.needsOperatingMode && NO_OPERATING_MODE_HANDLERS.has(item.handler);
}
