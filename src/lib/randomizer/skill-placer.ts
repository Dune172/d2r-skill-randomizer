import { ClassCode, ClassDef, SkillEntry, SkillPlacement, TreePage } from './types';
import { SeededRNG } from './seed';
import { CLASS_DEFS } from './config';

/** The character level each tree row unlocks (written to skills.txt reqlevel). */
export const ROW_TO_LEVEL: Readonly<Record<number, number>> = { 1: 1, 2: 6, 3: 12, 4: 18, 5: 24, 6: 30 };

/**
 * How far a shuffled skill may sit from its vanilla required level (one row either
 * way). Level balancing (placeSkills opts.levelBalance) trades skills between classes
 * until every skill is within it, where a legal trade exists.
 */
export const LEVEL_TOLERANCE = 6;

/**
 * The first challenge placed with level balancing. Challenge 17 was live when it was
 * added, and earlier challenges keep their trees so archive downloads match the runs
 * played on them. Generate page seeds (week 0) are balanced; Archipelago mods are not,
 * so a room's mod stays the same when a player downloads it again mid-run.
 */
export const LEVEL_BALANCE_FROM_CHALLENGE = 18;

/** Whether placement balances levels for this challenge number (0 = not a challenge). */
export function levelBalancedPlacement(weekNumber: number, archipelago = false): boolean {
  if (archipelago) return false;
  return weekNumber === 0 || weekNumber >= LEVEL_BALANCE_FROM_CHALLENGE;
}

/**
 * The first challenge built with the engine reference fixes: remapped cube recipes and
 * missile synergies, animation rules that follow a substitute's real mechanics, HD
 * animation files that follow the shuffled rows (hd-animations.ts), and with those files
 * the skills in UNLOCKED_CLASS_SKILLS shuffled like any other. The unlock changes trees, so
 * a challenge or Archipelago room already being played must stay without it.
 */
export const ENGINE_REF_FIXES_FROM_CHALLENGE = 19;

/** Whether this mod gets the engine reference fixes (week 0 = not a challenge). */
export function engineRefFixes(weekNumber: number, archipelago = false): boolean {
  if (archipelago) return false;
  return weekNumber === 0 || weekNumber >= ENGINE_REF_FIXES_FROM_CHALLENGE;
}

/** Levels between a skill's vanilla requirement and the row it sits in. */
function levelDrift(skill: SkillEntry, row: number): number {
  return Math.abs((ROW_TO_LEVEL[row] ?? 1) - skill.reqlevel);
}

/** Levels beyond LEVEL_TOLERANCE. */
function levelExcess(skill: SkillEntry, row: number): number {
  return Math.max(0, levelDrift(skill, row) - LEVEL_TOLERANCE);
}

// Skills that cannot be placed on specific classes.
// Charge requires SQ animation + seqinput=8 for smooth client-side movement;
// Necromancer lacks SQ support, so Charge on nec always breaks movement/shake.
//
// Sacrifice and Zeal were previously excluded on sor/war/nec because those
// classes lacked A1 support, so their A1-frame-event-timed handlers never
// fired. A1 is now supported on sor and war (audit-backed; Warlock also gets
// the animdata.d2 repair shipped in every mod — see src/lib/anim/), which
// removed the reason for those exclusions. Verified in-game: Sacrifice lands
// hits on Warlock (cltdofunc=34 is not class-gated) and A1 melee works on
// Sorceress, so Sacrifice shuffles freely.
//
// Zeal was unpinned alongside Sacrifice in v0.253 on the same reasoning
// (cltdofunc=21 is class-agnostic — the oskill version granted by the Passion
// runeword fires its multi-hit on any class). It is pinned back to pal as of
// v0.256 via HARDCODED_CLASS_SKILLS below, so it no longer needs an entry here.
export const SKILL_CLASS_EXCLUSIONS: Partial<Record<ClassCode, Set<string>>> = {
  nec: new Set(['Charge']),
};

// Skills pinned to their native class. Each entry is (a) pinned to its native
// class (never shuffled to another class), (b) row-pinned at its vanilla
// skills.txt row index (so engine-hardcoded row-position animation lookups
// still resolve), and (c) subject to a seeded 50% coin-flip drop in
// placeSkills — when the flip fails, the skill is dropped from the seed and
// a substitute (another pool skill's mechanics cloned into this row, keeping
// the dropped skill's name/*Id/skilldesc identity) fills its tree slot.
//
// Membership rationale: either the skill's mechanics are only executable on
// its native class (weapsel=3 dual-wield, h2h claws) OR the engine resolves
// its animation handler by vanilla row position. Both cases boil down to
// "must stay home".
//
// Dragon Talon / Dragon Tail KK unpin attempt (June 2026): every token ships
// KK COFs with attack triggers AND full HD kick clips, so the animation data
// is complete for all classes — but in-game the kicks play NO animation on
// non-Assassin classes (damage lands, character stands idle), even after
// clearing their Assassin client funcs (cltstfunc=6/9, cltdofunc=4/7) to use
// the server-driven pattern that works for Bash. Conclusion: KK mode entry is
// class-gated in engine code. Don't retry with data edits — they stay pinned.
//
// Most shapeshift-only skills (restrict=2: Maul, Feral Rage, Fire Claws,
// Hunger, Rabies) and the Shape Shifting passive are intentionally NOT
// listed here — they go in the shuffle pool so COPACEMENT_REQUIRES can
// co-locate them with whichever class hosts Wearwolf/Wearbear.
//
// Exception: Fury and Shock Wave ARE pinned despite restrict=2 — but the gate
// is restrict=2 (form-only), NOT a class-keyed handler. Fury shares Zeal's exact
// function quartet (srvstfunc=37/srvdofunc=13/cltstfunc=53/cltdofunc=21/anim=A1);
// the only difference is restrict=2, which locks Fury to the werewolf form. That
// form only exists when Wearwolf is on the same class, so a Fury stranded on a
// non-Druid host (or a Druid without Wearwolf) has no form to fire in and stays
// idle — even though anim=A1 is preserved. Shock Wave is the Wearbear-side
// equivalent. See FORM_GATED_PINS in placeSkills for the conditional-drop logic
// that vacates them when the form anchor (Wearwolf / Wearbear) didn't land on
// Druid. (Zeal is restrict=0 and has no such form gate — it is pinned below for
// a separate reason.)
export const HARDCODED_CLASS_SKILLS: Readonly<Record<string, ClassCode>> = {
  // Amazon
  'Fend': 'ama',
  'Strafe': 'ama',
  'Jab': 'ama',
  // Barbarian
  'Leap': 'bar',
  'Leap Attack': 'bar',
  'Whirlwind': 'bar',
  'Double Swing': 'bar',
  'Double Throw': 'bar',
  'Frenzy': 'bar',
  // Sorceress
  'Inferno': 'sor',
  // Paladin
  'Zeal': 'pal',
  // Druid
  'Arctic Blast': 'dru',
  'Fury': 'dru',
  'Shock Wave': 'dru',
  // Assassin
  'Dragon Flight': 'ass',
  'Dragon Talon': 'ass',
  'Dragon Tail': 'ass',
  'Fists of Fire': 'ass',
  'Claws of Thunder': 'ass',
  'Blades of Ice': 'ass',
  'Dragon Claw': 'ass',
  'Claw Mastery': 'ass',
  'Weapon Block': 'ass',
};

/**
 * Skills in HARDCODED_CLASS_SKILLS that shuffle freely in mods with the engine reference
 * fixes. Their server functions never check the class (D2MOO SkillAma, SkillSor); they
 * stood still off their own class because the HD model looks their clips up by skills.txt
 * row, and hd-animations.ts now supplies those on every class. The game itself ships
 * Zeal, Inferno and Arctic Blast clips for all eight classes, for items that grant them.
 */
export const UNLOCKED_CLASS_SKILLS: ReadonlySet<string> = new Set([
  'Zeal', 'Inferno', 'Arctic Blast', 'Jab', 'Fend', 'Strafe',
]);

/** The skills that stay on their own class, by class, with or without the unlock. */
export function lockedClassSkills(unlocked: boolean): Readonly<Record<string, ClassCode>> {
  return unlocked ? STILL_LOCKED : HARDCODED_CLASS_SKILLS;
}
const STILL_LOCKED: Readonly<Record<string, ClassCode>> = Object.fromEntries(
  Object.entries(HARDCODED_CLASS_SKILLS).filter(([name]) => !UNLOCKED_CLASS_SKILLS.has(name)));

// Skills outside HARDCODED_CLASS_SKILLS that still get the seeded 50% drop
// coin flip. Used for shapeshift-form attack skills: when kept, they go in
// the shuffle pool and are funneled to the form-host class via
// COPACEMENT_REQUIRES; when dropped, a substitute fills their slot on Druid
// (their native class) — same display-identity-with-borrowed-mechanics
// pattern as HARDCODED drops. The Shape Shifting passive is intentionally
// not droppable: it's a strategic linchpin for the shapeshift kit.
//
// Fury and Shock Wave are NOT here — they're pinned via HARDCODED_CLASS_SKILLS
// because their cltdofunc handlers are class-gated by the engine.
/** Pinned form attacks dropped when their form skill leaves the Druid (see placeSkills). */
const FORM_GATED_PINS: ReadonlyArray<{ skill: string; anchor: string }> = [
  { skill: 'Fury', anchor: 'Wearwolf' },
  { skill: 'Shock Wave', anchor: 'Wearbear' },
];

export const COIN_FLIP_DROP_SKILLS: ReadonlySet<string> = new Set([
  // Werewolf-only attacks
  'Feral Rage', 'Rabies',
  // Werebear-only attacks
  'Maul',
  // Either-form attacks
  'Fire Claws', 'Hunger',
]);

/**
 * Shuffle all 240 class skills and assign them to FILLED grid slots
 * across all 8 classes' assigned tree pages.
 * Skills listed in HARDCODED_CLASS_SKILLS are pinned to their native class
 * (and subject to a seeded 50% coin-flip drop); all others are shuffled.
 * Skills are sorted by reqlevel within each class so that lower-level
 * skills land in earlier rows (row 1 = level 1, row 2 = level 6, etc.)
 */
export interface SkillSubstitute {
  droppedSkill: SkillEntry; // the skill that was dropped (identity kept)
  sourceSkill: SkillEntry;  // the skill whose mechanics/display we're borrowing
  targetClass: ClassCode;   // native class of the dropped skill
}

/**
 * A class whose tree was built by hand (the Class Builder). Its placements are
 * taken as-is — never shuffled, swapped, dropped or used as a substitute
 * target — and every other class is randomized from the skills it left over.
 */
export interface FixedClass {
  classCode: ClassCode;
  placements: SkillPlacement[];
}

/**
 * Every FILLED slot across a class's three tabs, in the canonical order:
 * row first (across all tabs), then tab, then column.
 *
 * The rank in this list is a placement's skillIndex, and iconCel = 2 × rank.
 * The icon sprite assembler appends frames in skillIndex order, so anything
 * that builds placements by hand must use this ordering or icons silently
 * stop matching their skills.
 */
export function orderedFilledSlots(
  trees: TreePage[],
): Array<{ tabIndex: number; tree: TreePage; row: number; col: number }> {
  const allSlots: { tabIndex: number; tree: TreePage; row: number; col: number }[] = [];
  for (let tabIndex = 0; tabIndex < trees.length; tabIndex++) {
    const tree = trees[tabIndex];
    const filledSlots = tree.slots
      .filter(s => s.status === 'FILLED')
      .sort((a, b) => a.row - b.row || a.col - b.col);
    for (const slot of filledSlots) {
      allSlots.push({ tabIndex, tree, row: slot.row, col: slot.col });
    }
  }
  allSlots.sort((a, b) => a.row - b.row || a.tabIndex - b.tabIndex || a.col - b.col);
  return allSlots;
}

export function placeSkills(
  rng: SeededRNG,
  skills: SkillEntry[],
  treeAssignments: Map<ClassCode, TreePage[]>,
  opts?: {
    excludeSkills?: Set<string>; fixed?: FixedClass | readonly FixedClass[]; shuffleShare?: number; classes?: readonly ClassDef[];
    /** Keep skills near their vanilla level (levelBalancedPlacement). Uses no RNG. */
    levelBalance?: boolean;
    /**
     * Own-class skills (src/lib/skill-mix.ts): each class keeps at least this many of
     * its own skills, pinned ones included, sorted into its random pages with the rest.
     * Ignored with a partial shuffle. Absent or 0 draws exactly the same RNG as before.
     */
    ownClassCount?: number;
    /**
     * Left-out classes (src/lib/skill-mix.ts): none of their skills is placed; every
     * slot they free gets a substitute, spread evenly over the classes. Absent or empty
     * draws exactly the same RNG as before.
     */
    leftOutClasses?: readonly ClassCode[];
    /** Shuffle UNLOCKED_CLASS_SKILLS like any other skill (engineRefFixes). */
    unlockClassSkills?: boolean;
    /** No class shows the same skill twice (newRules in src/lib/playtest.ts). Uses no RNG. */
    noDoubles?: boolean;
    /**
     * No class gets a skill it can't use (newRules): partner skills follow
     * PARTNER_REQUIRES, and stand-ins only copy skills that work on every class.
     */
    usableOnly?: boolean;
  },
): { placements: SkillPlacement[]; droppedSkillNames: Set<string>; substitutes: SkillSubstitute[] } {
  // Drop categorization: a skill is dropped if (a) the user explicitly excluded it
  // via excludeSkills (e.g. "Remove Teleport") or (b) it's a HARDCODED_CLASS_SKILLS
  // entry that lost its seeded 50% coin flip. Dropped skills do not appear in the
  // player tree; their tree slot (on their native class) gets filled by a substitute
  // below. The substitute uses the dropped skill's row identity (skill name, *Id,
  // skilldesc) but borrows mechanics + display name from another placed skill.
  //
  // With a fixed class, every branch added for it is gated on `fixed` so a
  // normal seed consumes exactly the same RNG draws as before.
  const excludeSkills = opts?.excludeSkills;
  const lockedSkills = lockedClassSkills(opts?.unlockClassSkills === true);
  const usableOnly = opts?.usableOnly === true;
  const requires = usableOnly ? PARTNER_REQUIRES : COPACEMENT_REQUIRES;
  // The classes being shuffled (all eight, or the original seven for a base-game mod).
  const classDefs = opts?.classes ?? CLASS_DEFS;
  // One or more hand-built classes (a multi-class build fixes several).
  const fixedList: readonly FixedClass[] = !opts?.fixed ? [] : Array.isArray(opts.fixed) ? opts.fixed : [opts.fixed as FixedClass];
  const fixed = fixedList.length > 0;
  const fixedCodes = new Set<ClassCode>(fixedList.map(f => f.classCode));
  const isFixed = (cls: ClassCode | undefined) => cls !== undefined && fixedCodes.has(cls);
  const fixedNames = new Set(fixedList.flatMap(f => f.placements.map(p => p.skill.skill)));
  // Skills that must leave the fixed class but can't live anywhere else: its own
  // locked skills the player didn't place, and co-placement skills whose peers
  // all sit on the fixed class (they could only ever work there). Both become
  // substitutes on another class.
  const forcedDrops = new Set<string>();
  if (fixed) {
    for (const [name, cls] of Object.entries(lockedSkills)) {
      if (isFixed(cls) && !fixedNames.has(name)) forcedDrops.add(name);
    }
    for (const [name, peers] of Object.entries(requires)) {
      if (!fixedNames.has(name) && peers.every(peer => fixedNames.has(peer))) forcedDrops.add(name);
    }
  }
  // Drops whose native class is the fixed class; they get a home on another
  // class once the pinned counts are known.
  const pendingRetarget: SkillEntry[] = [];
  const droppedSkillNames = new Set<string>();
  const droppedSkillsByClass = new Map<ClassCode, SkillEntry[]>();
  const dropOn = (cls: ClassCode, skill: SkillEntry) => {
    droppedSkillNames.add(skill.skill);
    if (isFixed(cls)) {
      pendingRetarget.push(skill);
      return;
    }
    if (!droppedSkillsByClass.has(cls)) droppedSkillsByClass.set(cls, []);
    droppedSkillsByClass.get(cls)!.push(skill);
  };
  // Left-out classes: their skills skip the coin flips (no RNG) and are homed on the
  // class with the fewest such drops once slot counts are known.
  const leftOutSet = new Set<ClassCode>(opts?.leftOutClasses ?? []);
  const leftOut = leftOutSet.size > 0;
  const spreadDrops: SkillEntry[] = [];
  const keptSkills: SkillEntry[] = [];
  for (const skill of skills) {
    if (fixed) {
      if (fixedNames.has(skill.skill)) continue;
      if (forcedDrops.has(skill.skill)) {
        droppedSkillNames.add(skill.skill);
        pendingRetarget.push(skill);
        continue;
      }
    }
    if (excludeSkills?.has(skill.skill)) {
      dropOn((lockedSkills[skill.skill] ?? skill.charclass) as ClassCode, skill);
      continue;
    }
    if (leftOut && leftOutSet.has(skill.charclass as ClassCode)) {
      droppedSkillNames.add(skill.skill);
      spreadDrops.push(skill);
      continue;
    }
    const hardcodedClass = lockedSkills[skill.skill];
    if (hardcodedClass !== undefined && rng.next() >= 0.5) {
      dropOn(hardcodedClass, skill);
      continue;
    }
    // Coin-flip drops outside HARDCODED_CLASS_SKILLS (shapeshift-form attacks).
    // Substitute lands on the skill's native class (dru).
    if (COIN_FLIP_DROP_SKILLS.has(skill.skill) && rng.next() >= 0.5) {
      dropOn(skill.charclass as ClassCode, skill);
      continue;
    }
    keptSkills.push(skill);
  }

  // Separate pinned skills (must stay on original class) from the shuffle pool
  const pinnedByClass = new Map<ClassCode, SkillEntry[]>();
  const shufflePool: SkillEntry[] = [];
  for (const skill of keptSkills) {
    if (skill.skill in lockedSkills) {
      const cls = skill.charclass as ClassCode;
      if (!pinnedByClass.has(cls)) pinnedByClass.set(cls, []);
      pinnedByClass.get(cls)!.push(skill);
    } else {
      shufflePool.push(skill);
    }
  }

  // Partial shuffle (see src/lib/shuffle-amount.ts): each class keeps a seeded
  // (1 - share) of its own movable skills in their vanilla slots, and only the rest
  // go into the shared pool. Needs each class on its own vanilla pages, which
  // runPlacement guarantees. Gated so a full shuffle draws exactly the same RNG.
  const share = opts?.shuffleShare;
  const partial = share !== undefined && share < 1 && !fixed;
  const homeByClass = new Map<ClassCode, SkillEntry[]>();
  // Skills a partial shuffle keeps in their vanilla slot; level balancing leaves them there.
  const partialLocked = new Set<string>();
  let movingPool = shufflePool;
  if (partial) {
    const moving = new Set<SkillEntry>();
    for (const def of classDefs) {
      const own = rng.shuffle(shufflePool.filter(s => s.charclass === def.code));
      const moveCount = Math.round(own.length * share);
      own.slice(0, moveCount).forEach(s => moving.add(s));
      homeByClass.set(def.code, own.slice(moveCount));
    }
    movingPool = shufflePool.filter(s => moving.has(s));
  }

  // Own-class skills (see src/lib/skill-mix.ts): each class keeps a seeded set of its
  // own movable skills, topping its pinned ones up to ownClassCount. They are dealt to
  // the class like pinned skills (sorted into its random pages by level), and nothing
  // later moves them to another class. A co-placement key (Maul, Skeleton Mastery...)
  // is kept only with one of its peers, or resolveCoplacements would send it away.
  // Gated so a normal seed draws exactly the same RNG.
  const ownCount = opts?.ownClassCount ?? 0;
  const ownMix = ownCount > 0 && !partial;
  const ownByClass = new Map<ClassCode, SkillEntry[]>();
  // Skills that must stay on their own class (swaps and level balancing skip them).
  const stayHome = new Set<string>();
  if (ownMix) {
    const kept = new Set<SkillEntry>();
    for (const def of classDefs) {
      if (isFixed(def.code) || leftOutSet.has(def.code)) continue;
      // Fury and Shock Wave may still be dropped below (FORM_GATED_PINS), so they don't count.
      const surePinned = (pinnedByClass.get(def.code) ?? []).filter(s => !FORM_GATED_PINS.some(g => g.skill === s.skill)).length;
      const want = Math.max(0, ownCount - surePinned);
      const mine = rng.shuffle(shufflePool.filter(s => s.charclass === def.code));
      const chosen: SkillEntry[] = [];
      const chosenNames = new Set<string>();
      const take = (s: SkillEntry) => { chosen.push(s); chosenNames.add(s.skill); };
      const hasPeer = (s: SkillEntry) => requires[s.skill].some(peer => chosenNames.has(peer));
      const deferred: SkillEntry[] = [];
      for (const s of mine) {
        if (chosen.length >= want) break;
        if (s.skill in requires && !hasPeer(s)) deferred.push(s);
        else take(s);
      }
      for (const s of deferred) {
        if (chosen.length >= want) break;
        if (hasPeer(s)) take(s);
      }
      chosen.forEach(s => { kept.add(s); stayHome.add(s.skill); });
      ownByClass.set(def.code, chosen);
    }
    movingPool = shufflePool.filter(s => !kept.has(s));
  }

  // Shuffle the remaining skills
  const shuffled = rng.shuffle(movingPool);
  const placements: SkillPlacement[] = [];

  // First pass: count how many slots each class needs
  const classSlotsCount: number[] = [];
  for (const classDef of classDefs) {
    const trees = treeAssignments.get(classDef.code)!;
    let count = 0;
    for (const tree of trees) {
      count += tree.slots.filter(s => s.status === 'FILLED').length;
    }
    classSlotsCount.push(count);
  }

  // Home each drop that belonged to the fixed class on a random other class that
  // still has a free slot for its substitute. Race Mode already puts substitutes
  // on non-native classes; nothing downstream keys them to the native class.
  if (fixed) {
    for (const skill of pendingRetarget) {
      const open = classDefs
        .map((def, ci) => ({ code: def.code, ci }))
        .filter(({ code, ci }) => !isFixed(code) &&
          classSlotsCount[ci]
            - (pinnedByClass.get(code)?.length ?? 0)
            - (droppedSkillsByClass.get(code)?.length ?? 0) > 0);
      if (open.length === 0) throw new Error(`No class has room for the substitute of ${skill.skill}`);
      const { code } = open[rng.randInt(0, open.length - 1)];
      if (!droppedSkillsByClass.has(code)) droppedSkillsByClass.set(code, []);
      droppedSkillsByClass.get(code)!.push(skill);
    }
  }

  // Home each left-out skill's substitute on a class with room, always one of those
  // with the fewest so far, so the copies spread evenly (a left-out class is dealt
  // borrowed skills like any other, so it takes its share too).
  if (leftOut) {
    const spreadCount = new Map<ClassCode, number>();
    const room = (code: ClassCode, ci: number) => classSlotsCount[ci]
      - (pinnedByClass.get(code)?.length ?? 0)
      - (ownByClass.get(code)?.length ?? 0)
      - (droppedSkillsByClass.get(code)?.length ?? 0);
    for (const skill of spreadDrops) {
      const open = classDefs
        .map((def, ci) => ({ code: def.code, ci }))
        .filter(({ code, ci }) => !isFixed(code) && room(code, ci) > 0);
      if (open.length === 0) throw new Error(`No class has room for the substitute of ${skill.skill}`);
      const fewest = Math.min(...open.map(({ code }) => spreadCount.get(code) ?? 0));
      const least = open.filter(({ code }) => (spreadCount.get(code) ?? 0) === fewest);
      const { code } = least[rng.randInt(0, least.length - 1)];
      spreadCount.set(code, fewest + 1);
      if (!droppedSkillsByClass.has(code)) droppedSkillsByClass.set(code, []);
      droppedSkillsByClass.get(code)!.push(skill);
    }
  }

  // Track vacated slots per class — slots left over after normal distribution
  // (one per dropped skill on that class). Substitutes fill these below.
  const vacatedByClass = new Map<ClassCode, Array<{ tabIndex: number; tree: TreePage; row: number; col: number; iconCel: number; skillIndex: number }>>();

  // Distribute shuffled skills to each class, then sort by reqlevel within each class.
  // Each class reserves `dropCount` slots for substitutes (via reduced shuffledCount),
  // so the dropped skills' native-class slots end up vacated rather than a random
  // tail class being shortchanged.
  let skillIdx = 0;
  for (let ci = 0; ci < classDefs.length; ci++) {
    const classDef = classDefs[ci];
    const classCode = classDef.code;
    const trees = treeAssignments.get(classCode)!;
    const slotCount = classSlotsCount[ci];

    if (isFixed(classCode)) {
      placements.push(...fixedList.find(f => f.classCode === classCode)!.placements);
      vacatedByClass.set(classCode, []);
      continue;
    }

    if (partial) {
      // Pinned and home skills sit in their own vanilla slot; each drop leaves its
      // vanilla slot vacated for a substitute (in drop order, which is the order
      // substitutes are injected below); the moving skills fill what is left.
      const allSlots = orderedFilledSlots(trees);
      const slotOf = new Map<string, number>();
      allSlots.forEach((s, i) => {
        const name = s.tree.slots.find(g => g.row === s.row && g.col === s.col)?.skill;
        if (name) slotOf.set(name, i);
      });
      const used = new Set<number>();
      const put = (skill: SkillEntry, i: number) => {
        const slot = allSlots[i];
        placements.push({
          skill, targetClass: classCode, treePage: slot.tree, tabIndex: slot.tabIndex,
          row: slot.row, col: slot.col, iconCel: i * 2, skillIndex: i,
        });
        used.add(i);
      };
      for (const skill of [...(pinnedByClass.get(classCode) || []), ...(homeByClass.get(classCode) || [])]) {
        const i = slotOf.get(skill.skill);
        if (i === undefined) throw new Error(`Partial shuffle: ${skill.skill} has no vanilla slot on ${classCode}`);
        put(skill, i);
        partialLocked.add(skill.skill);
      }
      const drops = droppedSkillsByClass.get(classCode) || [];
      const dropSlots = drops.map(d => slotOf.get(d.skill));
      dropSlots.forEach(i => { if (i !== undefined) used.add(i); });
      const free = allSlots.map((_, i) => i).filter(i => !used.has(i));
      // A drop with no vanilla slot here takes the last free slot instead.
      const resolvedDropSlots = dropSlots.map(i => i ?? free.pop()!);
      const classShuffled = shuffled.slice(skillIdx, skillIdx + free.length)
        .sort((a, b) => a.reqlevel - b.reqlevel);
      skillIdx += free.length;
      classShuffled.forEach((skill, k) => put(skill, free[k]));
      vacatedByClass.set(classCode, resolvedDropSlots.map(i => ({ ...allSlots[i], iconCel: i * 2, skillIndex: i })));
      continue;
    }

    // Pinned skills for this class stay here; fill remaining slots from the shuffle pool.
    // Own-class skills kept at home are dealt here the same way.
    const pinned = ownMix
      ? [...(pinnedByClass.get(classCode) || []), ...(ownByClass.get(classCode) || [])]
      : pinnedByClass.get(classCode) || [];
    const dropCount = (droppedSkillsByClass.get(classCode) || []).length;
    if (pinned.length + dropCount > slotCount) {
      console.error(`Class ${classCode}: ${pinned.length} pinned + ${dropCount} drops exceeds ${slotCount} slots`);
    }
    const shuffledCount = Math.max(0, slotCount - pinned.length - dropCount);
    const classShuffled = shuffled.slice(skillIdx, skillIdx + shuffledCount);
    skillIdx += shuffledCount;

    // Combine pinned + shuffled, then sort by reqlevel
    const classSkills = [...pinned, ...classShuffled];

    // Sort by reqlevel so lowest-level skills go in earliest rows
    classSkills.sort((a, b) => a.reqlevel - b.reqlevel);

    // All FILLED slots across the 3 tabs: row first, then tab, then col
    const allSlots = orderedFilledSlots(trees);

    // Assign sorted skills to sorted slots
    for (let i = 0; i < classSkills.length && i < allSlots.length; i++) {
      const skill = classSkills[i];
      const slot = allSlots[i];
      const classSkillIndex = i;
      const iconCel = classSkillIndex * 2;

      placements.push({
        skill,
        targetClass: classCode,
        treePage: slot.tree,
        tabIndex: slot.tabIndex,
        row: slot.row,
        col: slot.col,
        iconCel,
        skillIndex: classSkillIndex,
      });
    }

    // Record vacated slots (one per drop) for substitute assignment
    const vacated: Array<{ tabIndex: number; tree: TreePage; row: number; col: number; iconCel: number; skillIndex: number }> = [];
    for (let i = classSkills.length; i < allSlots.length; i++) {
      vacated.push({ ...allSlots[i], iconCel: i * 2, skillIndex: i });
    }
    vacatedByClass.set(classCode, vacated);

    if (classSkills.length + dropCount < 30) {
      console.warn(`Class ${classCode} only got ${classSkills.length + dropCount} skills (expected ~30)`);
    }
  }

  if (skillIdx < shuffled.length) {
    console.warn(`${shuffled.length - skillIdx} skills were not placed`);
    // A hand-built class must leave a perfect bijection behind — an unplaced
    // skill keeps its vanilla row and renders at vanilla coordinates.
    if (fixed) throw new Error(`${shuffled.length - skillIdx} skills were not placed around the fixed class`);
  }

  // Conditional drop for class-gated form attacks: Fury (cltdofunc=21) and
  // Shock Wave (cltdofunc=17) are pinned to Druid because their engine handlers
  // are class-keyed. But they're restrict=2, so they need their form anchor
  // (Wearwolf for Fury, Wearbear for Shock Wave) on the same class to be
  // usable. If the form anchor traveled to a different class via the shuffle,
  // the pinned attack would be a dead skill on Druid — drop it so the slot
  // gets a substitute instead. (This runs before substitute injection so the
  // existing substitute logic picks up the new vacated slots uniformly.)
  for (const { skill: gatedSkill, anchor } of FORM_GATED_PINS) {
    const gatedIdx = placements.findIndex(p => p.skill.skill === gatedSkill);
    if (gatedIdx === -1) continue; // already dropped (HARDCODED coin-flip or excluded)
    if (isFixed(placements[gatedIdx].targetClass)) continue; // hand-placed, validated upstream
    const anchorPlacement = placements.find(p => p.skill.skill === anchor);
    if (!anchorPlacement) continue; // anchor missing entirely — nothing to align against
    if (anchorPlacement.targetClass === 'dru') continue; // anchor on Druid — keep gated skill
    // Anchor traveled — drop the gated skill, vacate its slot for substitute injection.
    const dropped = placements[gatedIdx];
    placements.splice(gatedIdx, 1);
    droppedSkillNames.add(gatedSkill);
    if (!droppedSkillsByClass.has('dru')) droppedSkillsByClass.set('dru', []);
    droppedSkillsByClass.get('dru')!.push(dropped.skill);
    if (!vacatedByClass.has('dru')) vacatedByClass.set('dru', []);
    vacatedByClass.get('dru')!.push({
      tabIndex: dropped.tabIndex,
      tree: dropped.treePage,
      row: dropped.row,
      col: dropped.col,
      iconCel: dropped.iconCel,
      skillIndex: dropped.skillIndex,
    });
  }

  // Now inject substitutes. For each dropped skill, pick a source placement on a
  // different class whose display-name isn't already on the dropped skill's native
  // class (no same-class duplicate), then build a substitute SkillEntry that spreads
  // source's mechanics/synergy fields but keeps dropped's identity (skill/skilldesc/id).
  const substitutes: SkillSubstitute[] = [];
  for (const [targetClass, drops] of droppedSkillsByClass) {
    const vacated = vacatedByClass.get(targetClass) || [];
    // Track descs already on target class (from normal placements + any earlier subs on this class)
    const descsOnClass = new Set(
      placements.filter(p => p.targetClass === targetClass).map(p => p.skill.skilldesc)
    );
    for (let i = 0; i < drops.length && i < vacated.length; i++) {
      const droppedSkill = drops[i];
      const slot = vacated[i];
      // Candidates: placements on a different class whose skilldesc isn't already on targetClass
      const candidates = placements.filter(p =>
        p.targetClass !== targetClass && !descsOnClass.has(p.skill.skilldesc)
      );
      if (candidates.length === 0) {
        console.warn(`No substitute source available for dropped ${droppedSkill.skill} on ${targetClass}`);
        continue;
      }
      const pick = rng.randInt(0, candidates.length - 1);
      let source = candidates[pick];
      // Some skills only work on their own class or beside a partner, so a copy of one is
      // dead elsewhere (Dragon Claw on the Barbarian). Take a skill that works anywhere,
      // from the same draw, so a seed whose copies were all fine keeps them.
      if (usableOnly && !worksOnAnyClass(source.skill.skill, lockedSkills)) {
        const usable = candidates.filter(p => worksOnAnyClass(p.skill.skill, lockedSkills));
        if (usable.length === 0) throw new Error(`No usable substitute for ${droppedSkill.skill} on ${targetClass}`);
        source = usable[pick % usable.length];
      }

      // Build substitute: source's mechanics/synergies/etype/charclass (for icon folder),
      // but dropped's row identity so writers find the original row by name / *Id / skilldesc.
      // The displayed name (in preview and in-game) is resolved from the source's skilldesc
      // → str name → localized string — the preview API does this lookup directly, and the
      // mod output overwrites the dropped row's `str name` with source's in route.ts.
      const subSkill: SkillEntry = {
        ...source.skill,
        skill: droppedSkill.skill,
        skilldesc: droppedSkill.skilldesc,
        id: droppedSkill.id,
        lineNumber: droppedSkill.lineNumber,
      };

      placements.push({
        skill: subSkill,
        targetClass,
        treePage: slot.tree,
        tabIndex: slot.tabIndex,
        row: slot.row,
        col: slot.col,
        iconCel: slot.iconCel,
        skillIndex: slot.skillIndex,
      });
      descsOnClass.add(subSkill.skilldesc);
      substitutes.push({ droppedSkill, sourceSkill: source.skill, targetClass });
    }
  }

  const levelBalance = opts?.levelBalance === true;
  resolveExclusions(placements, lockedSkills, isFixed, levelBalance, stayHome);
  resolveCoplacements(placements, lockedSkills, droppedSkillNames, isFixed, levelBalance, stayHome, requires);
  if (levelBalance) {
    const locked = (p: SkillPlacement) => isFixed(p.targetClass) || partialLocked.has(p.skill.skill);
    balanceLevels(placements, lockedSkills, substitutes, p => locked(p) || droppedSkillNames.has(p.skill.skill), stayHome, requires);
    // Again with the substitutes, which were dealt each class's last slots whatever their
    // level (a Teleport copy at level 30): sort them in with the rest of their class. Skills
    // are traded with other classes only where that leaves something out of range, so most
    // classes keep the skills the first pass gave them. Challenge 18 was live when this was
    // added and all of its classes do, so characters already started keep their skills.
    balanceLevels(placements, lockedSkills, substitutes, locked, stayHome, requires);
  }

  if (opts?.noDoubles) replaceDoubles(placements, substitutes, lockedSkills);

  // reorderSkillsRows (skills-writer.ts) lays skills.txt out in contiguous
  // 30-row class blocks; a class with any other count corrupts every block
  // after it without raising anything. Seed mode has always produced 30 per
  // class, so the check only guards the hand-built path.
  if (fixed) {
    const counts = new Map<ClassCode, number>();
    for (const p of placements) counts.set(p.targetClass, (counts.get(p.targetClass) ?? 0) + 1);
    classDefs.forEach((def, ci) => {
      const n = counts.get(def.code) ?? 0;
      if (n !== classSlotsCount[ci]) {
        throw new Error(`Class ${def.code} got ${n} skills around the fixed class, expected ${classSlotsCount[ci]}`);
      }
    });
  }

  return { placements, droppedSkillNames, substitutes };
}

/**
 * Swap any skills that landed on excluded classes with a compatible partner.
 * For each violation (skill X on class C where C excludes X), find another
 * placement where X is allowed on the partner's class and the partner's skill
 * is allowed on C. Swaps just the skill entries, leaving slot geometry intact.
 */
function resolveExclusions(
  placements: SkillPlacement[], lockedSkills: Readonly<Record<string, ClassCode>>, isFixed: (cls: ClassCode) => boolean, levelAware = false, stayHome: ReadonlySet<string> = new Set(),
): void {
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    // Hand-built classes are validated before they get here and are never touched.
    if (isFixed(p.targetClass)) continue;
    const excluded = SKILL_CLASS_EXCLUSIONS[p.targetClass];
    if (!excluded?.has(p.skill.skill)) continue;

    // Find a swap partner on a different class
    const candidates: number[] = [];
    for (let j = 0; j < placements.length; j++) {
      if (j === i) continue;
      const partner = placements[j];
      if (partner.targetClass === p.targetClass) continue;
      if (isFixed(partner.targetClass)) continue;

      // p.skill must be allowed on partner.targetClass
      const partnerClassExcluded = SKILL_CLASS_EXCLUSIONS[partner.targetClass];
      if (partnerClassExcluded?.has(p.skill.skill)) continue;

      // partner.skill must be allowed on p.targetClass
      if (excluded.has(partner.skill.skill)) continue;

      // Can't pull a pinned skill off its native class.
      if (partner.skill.skill in lockedSkills) continue;
      // Nor an own-class skill kept at home (src/lib/skill-mix.ts).
      if (stayHome.has(partner.skill.skill)) continue;

      candidates.push(j);
      if (!levelAware) break;
    }

    const j = pickSwapPartner(placements, i, candidates, levelAware);
    if (j === undefined) {
      console.warn(`Could not find a valid swap partner for ${p.skill.skill} on ${p.targetClass} — exclusion not enforced`);
      continue;
    }
    [placements[i].skill, placements[j].skill] = [placements[j].skill, placements[i].skill];
  }
}

// Co-placement constraints: a skill must share its class with at least one peer.
// Skeleton Mastery is only useful if the player can also raise skeletons.
// Shapeshift-only (restrict=2) skills are split by which form they actually
// work in (per their skilldesc / D2 engine):
//   wolf-only : Feral Rage, Fury, Rabies
//   bear-only : Maul, Shock Wave
//   either    : Fire Claws, Hunger, Shape Shifting (passive)
// Peer order matters: the FIRST peer found in the placement list wins as the
// destination class, so when both forms land on different classes, "either"
// skills follow Wearwolf by default (unless they already happen to share a
// class with Wearbear, in which case the existing-satisfaction check skips
// the swap).
export const COPACEMENT_REQUIRES: Record<string, string[]> = {
  'Skeleton Mastery': ['Raise Skeleton', 'Raise Skeletal Mage'],
  // Werewolf-only (Fury is pinned via HARDCODED_CLASS_SKILLS, not here)
  'Feral Rage': ['Wearwolf'],
  'Rabies': ['Wearwolf'],
  // Werebear-only (Shock Wave is pinned via HARDCODED_CLASS_SKILLS, not here)
  'Maul': ['Wearbear'],
  // Either form
  'Fire Claws': ['Wearwolf', 'Wearbear'],
  'Hunger': ['Wearwolf', 'Wearbear'],
  'Shape Shifting': ['Wearwolf', 'Wearbear'],
};

const GOLEMS = ['Clay Golem', 'BloodGolem', 'IronGolem', 'FireGolem'];
const DEMON_SUMMONS = ['Summon Goatman', 'Summon Tainted', 'Summon Defiler'];
/**
 * COPACEMENT_REQUIRES plus the other skills that do nothing without a partner, for mods
 * with newRules (src/lib/playtest.ts). Read from skills.txt: only the golems' formulas use Golem
 * Mastery; five Warlock skills act on a `demon` pet; only the demon skills use Demonic
 * Mastery (Bind Demon included, though its pet has a type of its own); and Enhanced
 * Entropy only improves Miasma and Abyss. Summon Resist helps other summons too, but its
 * partners are kept to skills that already are partners, which level balancing can't move.
 */
export const PARTNER_REQUIRES: Record<string, string[]> = {
  ...COPACEMENT_REQUIRES,
  'Golem Mastery': GOLEMS,
  'Summon Resist': ['Raise Skeleton', 'Raise Skeletal Mage', ...GOLEMS],
  'Demonic Mastery': [...DEMON_SUMMONS, 'Bind Demon'],
  'Death Mark': DEMON_SUMMONS,
  'Blood Oath': DEMON_SUMMONS,
  'Engorge': DEMON_SUMMONS,
  'Blood Boil': DEMON_SUMMONS,
  'Consume': DEMON_SUMMONS,
  'Enhanced Entropy': ['Miasma Bolt', 'Miasma Chains', 'Abyss'],
};

/** Whether a copy of this skill works wherever it lands: no class lock, no partner needed. */
function worksOnAnyClass(name: string, lockedSkills: Readonly<Record<string, ClassCode>>): boolean {
  return !(name in lockedSkills) && !(name in PARTNER_REQUIRES)
    && !Object.values(SKILL_CLASS_EXCLUSIONS).some(set => set.has(name));
}

/**
 * Ensure co-placement constraints are satisfied after initial placement.
 * For each constrained skill, if none of its required peers landed on the same
 * class, move it to a class that does have a peer by swapping it with a skill
 * from that class (excluding the peer itself).
 */
function resolveCoplacements(
  placements: SkillPlacement[],
  lockedSkills: Readonly<Record<string, ClassCode>>,
  droppedSkillNames: Set<string>,
  isFixed: (cls: ClassCode) => boolean,
  levelAware = false,
  stayHome: ReadonlySet<string> = new Set(),
  requires: Readonly<Record<string, string[]>> = COPACEMENT_REQUIRES,
): void {
  // Build skill name → placement index for quick lookup
  const bySkill = new Map<string, number>();
  for (let i = 0; i < placements.length; i++) {
    bySkill.set(placements[i].skill.skill, i);
  }

  // Other coplacement-key skills can't serve as swap partners: otherwise
  // processing Hunger after Rabies could pick Rabies as its partner and
  // undo Rabies's swap (and vice versa).
  const COPACEMENT_KEYS = new Set(Object.keys(requires));
  // Peer anchors (Wearwolf, Wearbear, Raise Skeleton, etc.) can't serve as
  // swap partners either: moving Wearwolf to satisfy Maul's ['Wearbear']
  // constraint would orphan all the wolf-only skills that anchored on it.
  const COPACEMENT_PEERS = new Set(Object.values(requires).flat());

  for (const [skillName, peers] of Object.entries(requires)) {
    // Substitutes inherit the dropped skill's name but have borrowed mechanics
    // from a random source. They're cosmetic placeholders — relocating them
    // would put a fake-mechanics tile on the form-host class while the
    // identity slot on the drop-target class gets backfilled with an
    // unrelated partner skill.
    if (droppedSkillNames.has(skillName)) continue;

    const skillIdx = bySkill.get(skillName);
    if (skillIdx === undefined) continue;

    const currentClass = placements[skillIdx].targetClass;
    // Never pull a skill out of a hand-built class.
    if (isFixed(currentClass)) continue;

    // Already satisfied if any peer is on the same class
    if (peers.some(peer => {
      const idx = bySkill.get(peer);
      return idx !== undefined && placements[idx].targetClass === currentClass;
    })) continue;

    // Find the first peer that exists and pick its class as the destination.
    // The hand-built class can't receive anything, so peers there don't count
    // (a key whose peers are ALL there was dropped before placement).
    const peerClasses = peers.flatMap(peer => {
      const idx = bySkill.get(peer);
      return idx !== undefined && !isFixed(placements[idx].targetClass) ? [placements[idx].targetClass] : [];
    });
    let destClass: ClassCode | undefined = peerClasses[0];
    if (!(skillName in COPACEMENT_REQUIRES)) {
      // The PARTNER_REQUIRES additions share a few partners, so go where the fewest
      // partner skills are, or every demon skill would pile up beside Summon Goatman.
      const load = (cls: ClassCode) => placements.filter(p => p.targetClass === cls && p.skill.skill in requires).length;
      for (const cls of peerClasses) if (load(cls) < load(destClass!)) destClass = cls;
    }
    if (!destClass) continue; // no peer exists at all — nothing to do

    // Swap skillName with any skill on destClass that isn't a required peer
    const peerSet = new Set(peers);
    // A partner may be a stay-home skill only when it is traded for another skill of the
    // class they both come from, so the class keeps its number of own skills.
    const partnersOn = (dest: ClassCode, tradeOwn: boolean): number[] => {
      const candidates: number[] = [];
      for (let j = 0; j < placements.length; j++) {
        if (j === skillIdx) continue;
        const partner = placements[j];
        if (partner.targetClass !== dest) continue;
        if (peerSet.has(partner.skill.skill)) continue; // don't displace the peer itself
        // Can't pull a pinned skill off its native class.
        if (partner.skill.skill in lockedSkills) continue;
        // Nor an own-class skill kept at home (src/lib/skill-mix.ts).
        if (stayHome.has(partner.skill.skill)
          && !(tradeOwn && partner.skill.charclass === dest && placements[skillIdx].skill.charclass === dest)) continue;
        // Can't use another coplacement-key skill as a partner (would undo its swap).
        if (COPACEMENT_KEYS.has(partner.skill.skill)) continue;
        // Can't move a peer anchor (would orphan other constraints that depend on it).
        if (COPACEMENT_PEERS.has(partner.skill.skill)) continue;

        // Respect static exclusions in both directions
        if (SKILL_CLASS_EXCLUSIONS[dest]?.has(skillName)) continue;
        if (SKILL_CLASS_EXCLUSIONS[currentClass]?.has(partner.skill.skill)) continue;

        candidates.push(j);
        if (!levelAware) break;
      }
      return candidates;
    };
    let candidates = partnersOn(destClass, false);
    // With many own-class skills the chosen class may have nothing to give up: try the
    // other partners' classes, then trade one of the class's own skills.
    if (candidates.length === 0 && requires !== COPACEMENT_REQUIRES) {
      for (const tradeOwn of [false, true]) for (const dest of peerClasses) {
        if (candidates.length === 0) candidates = partnersOn(dest, tradeOwn);
      }
    }

    const j = pickSwapPartner(placements, skillIdx, candidates, levelAware);
    if (j === undefined) {
      console.warn(`Could not satisfy co-placement constraint: ${skillName} requires one of [${peers.join(', ')}]`);
      continue;
    }
    [placements[skillIdx].skill, placements[j].skill] = [placements[j].skill, placements[skillIdx].skill];
    bySkill.set(placements[skillIdx].skill.skill, skillIdx);
    bySkill.set(placements[j].skill.skill, j);
  }
}

/**
 * The partner for swapping placements[i]'s skill. Without level awareness, the first
 * candidate in slot order, so usually a row-1 slot (Rabies once landed at level 1 this
 * way). With it, the candidate that leaves both skills nearest their vanilla levels:
 * smallest larger drift, then smallest total, then the earliest.
 */
function pickSwapPartner(
  placements: SkillPlacement[], i: number, candidates: readonly number[], levelAware: boolean,
): number | undefined {
  if (!levelAware) return candidates[0];
  const p = placements[i];
  let best: number | undefined;
  let bestWorst = Infinity;
  let bestTotal = Infinity;
  for (const j of candidates) {
    const q = placements[j];
    const a = levelDrift(p.skill, q.row);
    const b = levelDrift(q.skill, p.row);
    const worst = Math.max(a, b);
    if (worst < bestWorst || (worst === bestWorst && a + b < bestTotal)) {
      best = j;
      bestWorst = worst;
      bestTotal = a + b;
    }
  }
  return best;
}

/**
 * Level balancing. Each class is dealt a random set of skills and sorts it into its
 * rows, so a class dealt few low skills pushes level-24 skills down to row 1 or 2, and
 * one dealt many level-1 skills spills them into rows 3 and up. This trades skills
 * between classes (each takes the other's slot) while that brings skills back within
 * LEVEL_TOLERANCE of their vanilla level, then re-sorts every class by level.
 *
 * Never moves a locked placement (hand-built classes, a partial shuffle's stay-at-home
 * skills), and only moves across classes skills free to live anywhere: no pinned skills,
 * no substitutes, no co-placement keys or anchors, nothing onto a class that excludes it
 * or already shows it as a substitute. Deterministic and uses no RNG.
 */
function balanceLevels(
  placements: SkillPlacement[],
  lockedSkills: Readonly<Record<string, ClassCode>>,
  substitutes: readonly SkillSubstitute[],
  locked: (p: SkillPlacement) => boolean,
  stayHome: ReadonlySet<string> = new Set(),
  requires: Readonly<Record<string, string[]>> = COPACEMENT_REQUIRES,
): void {
  const coplacement = new Set([...Object.keys(requires), ...Object.values(requires).flat()]);
  const shownAsSubstitute = new Set(substitutes.map(s => `${s.targetClass}:${s.sourceSkill.skill}`));
  const substituteNames = new Set(substitutes.map(s => s.droppedSkill.skill));
  const mobile = (skill: SkillEntry) =>
    !(skill.skill in lockedSkills) && !coplacement.has(skill.skill) && !substituteNames.has(skill.skill)
    && !stayHome.has(skill.skill);
  const canLiveOn = (skill: SkillEntry, cls: ClassCode) =>
    !SKILL_CLASS_EXCLUSIONS[cls]?.has(skill.skill) && !shownAsSubstitute.has(`${cls}:${skill.skill}`);
  const open = placements.map((_, i) => i).filter(i => !locked(placements[i]));

  // Within each class the lowest skills take the earliest slots (rows only grow with skillIndex).
  const resort = () => {
    const byClass = new Map<ClassCode, number[]>();
    for (const i of open) {
      const cls = placements[i].targetClass;
      if (!byClass.has(cls)) byClass.set(cls, []);
      byClass.get(cls)!.push(i);
    }
    for (const idx of byClass.values()) {
      idx.sort((a, b) => placements[a].skillIndex - placements[b].skillIndex);
      const sorted = idx.map(i => placements[i].skill).sort((a, b) => a.reqlevel - b.reqlevel);
      idx.forEach((i, k) => { placements[i].skill = sorted[k]; });
    }
  };

  resort();
  for (let pass = 0; pass < 50; pass++) {
    let changed = false;
    for (const i of open) {
      const p = placements[i];
      const before = levelExcess(p.skill, p.row);
      if (before === 0 || !mobile(p.skill)) continue;
      let best: number | undefined;
      let bestGain = 0;
      let bestDrift = Infinity;
      for (const j of open) {
        const q = placements[j];
        if (q.targetClass === p.targetClass || !mobile(q.skill)) continue;
        if (!canLiveOn(p.skill, q.targetClass) || !canLiveOn(q.skill, p.targetClass)) continue;
        const gain = before + levelExcess(q.skill, q.row) - levelExcess(p.skill, q.row) - levelExcess(q.skill, p.row);
        if (gain <= 0) continue;
        const drift = levelDrift(p.skill, q.row) + levelDrift(q.skill, p.row);
        if (gain > bestGain || (gain === bestGain && drift < bestDrift)) {
          best = j;
          bestGain = gain;
          bestDrift = drift;
        }
      }
      if (best === undefined) continue;
      [placements[i].skill, placements[best].skill] = [placements[best].skill, placements[i].skill];
      changed = true;
    }
    if (!changed) break;
    resort();
  }

  // What is left is mostly skills that cannot change class (Dragon Flight pinned to an
  // Assassin dealt too few low skills). Fix their class's mix instead: trade any two
  // mobile skills between it and another class when, after both re-sort, the two
  // classes are further within tolerance than before.
  const classOpen = () => {
    const byClass = new Map<ClassCode, number[]>();
    for (const i of open) {
      const cls = placements[i].targetClass;
      if (!byClass.has(cls)) byClass.set(cls, []);
      byClass.get(cls)!.push(i);
    }
    for (const idx of byClass.values()) idx.sort((a, b) => placements[a].skillIndex - placements[b].skillIndex);
    return byClass;
  };
  // Excess of a class's open slots once `skills` are sorted into them.
  const sortedExcess = (idx: readonly number[], skills: SkillEntry[]) => {
    const sorted = [...skills].sort((a, b) => a.reqlevel - b.reqlevel);
    return idx.reduce((sum, i, k) => sum + levelExcess(sorted[k], placements[i].row), 0);
  };
  for (let pass = 0; pass < 50; pass++) {
    const byClass = classOpen();
    let improved = false;
    for (const [cls, idx] of byClass) {
      const skills = idx.map(i => placements[i].skill);
      const own = sortedExcess(idx, skills);
      if (own === 0) continue;
      let best: { i: number; j: number } | undefined;
      let bestGain = 0;
      for (const [other, otherIdx] of byClass) {
        if (other === cls) continue;
        const otherSkills = otherIdx.map(j => placements[j].skill);
        const base = own + sortedExcess(otherIdx, otherSkills);
        for (let a = 0; a < idx.length; a++) {
          const sa = skills[a];
          if (!mobile(sa) || !canLiveOn(sa, other)) continue;
          for (let b = 0; b < otherIdx.length; b++) {
            const sb = otherSkills[b];
            if (!mobile(sb) || !canLiveOn(sb, cls)) continue;
            const mine = skills.map((s, k) => (k === a ? sb : s));
            const theirs = otherSkills.map((s, k) => (k === b ? sa : s));
            const gain = base - sortedExcess(idx, mine) - sortedExcess(otherIdx, theirs);
            if (gain > bestGain) {
              best = { i: idx[a], j: otherIdx[b] };
              bestGain = gain;
            }
          }
        }
      }
      if (!best) continue;
      [placements[best.i].skill, placements[best.j].skill] = [placements[best.j].skill, placements[best.i].skill];
      resort();
      improved = true;
      break;
    }
    if (!improved) break;
  }
}

/**
 * No class shows the same skill twice. A stand-in copies another skill, so a class could get
 * a skill beside its own copy (a later swap brought it) or two copies of one skill. Runs last
 * and gives each doubled stand-in another source; nothing else in any tree moves. The new
 * source works on every class, suits the row, and has the fewest copies so far.
 */
function replaceDoubles(
  placements: SkillPlacement[],
  substitutes: SkillSubstitute[],
  lockedSkills: Readonly<Record<string, ClassCode>>,
): void {
  // What a stand-in really runs: its source may be an earlier stand-in.
  const subOf = new Map(substitutes.map(s => [s.droppedSkill.skill, s]));
  const real = (name: string): string => {
    const sub = subOf.get(name);
    return sub ? real(sub.sourceSkill.skill) : name;
  };
  const originals = placements.filter(p => !subOf.has(p.skill.skill)).map(p => p.skill);
  const byName = new Map(originals.map(s => [s.skill, s]));
  const excluded = new Set(Object.values(SKILL_CLASS_EXCLUSIONS).flatMap(set => [...set]));
  const sources = originals.filter(s =>
    !(s.skill in lockedSkills) && !(s.skill in PARTNER_REQUIRES) && !excluded.has(s.skill));
  const copies = new Map<string, number>();
  for (const s of substitutes) {
    const name = real(s.droppedSkill.skill);
    copies.set(name, (copies.get(name) ?? 0) + 1);
  }

  for (const [cls, own] of groupByClass(placements)) {
    const shown = new Set(own.filter(p => !subOf.has(p.skill.skill)).map(p => p.skill.skill));
    for (const p of own) {
      const sub = subOf.get(p.skill.skill);
      if (!sub) continue;
      const old = real(p.skill.skill);
      if (!shown.has(old)) {
        shown.add(old);
        continue;
      }
      const free = sources.filter(s => !shown.has(s.skill));
      if (free.length === 0) throw new Error(`No other skill can stand in for ${p.skill.skill} on ${cls}`);
      // Copies matter only among skills that are in range for the row (balanceLevels).
      const score = (s: SkillEntry) => [levelExcess(s, p.row), copies.get(s.skill) ?? 0, levelDrift(s, p.row)];
      const source = free.reduce((best, s) => {
        const a = score(s), b = score(best);
        const k = a.findIndex((v, i) => v !== b[i]);
        return k >= 0 && a[k] < b[k] ? s : best;
      });
      // Stand-ins that copied this one keep the skill they show.
      for (const s of substitutes) if (s.sourceSkill.skill === p.skill.skill) s.sourceSkill = byName.get(old)!;
      sub.sourceSkill = source;
      p.skill = {
        ...source, skill: p.skill.skill, skilldesc: p.skill.skilldesc, id: p.skill.id, lineNumber: p.skill.lineNumber,
      };
      copies.set(old, copies.get(old)! - 1);
      copies.set(source.skill, (copies.get(source.skill) ?? 0) + 1);
      shown.add(source.skill);
    }
  }
}

/**
 * Group placements by target class
 */
export function groupByClass(
  placements: SkillPlacement[],
): Map<ClassCode, SkillPlacement[]> {
  const map = new Map<ClassCode, SkillPlacement[]>();
  for (const p of placements) {
    if (!map.has(p.targetClass)) {
      map.set(p.targetClass, []);
    }
    map.get(p.targetClass)!.push(p);
  }
  return map;
}
