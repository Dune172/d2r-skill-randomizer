/**
 * PIPELINE_VERSION — single source of truth for the deterministic randomization
 * pipeline's identity. Prepended to every zip-cache key so that (a) cached ZIPs
 * stay valid across server restarts within the same version, and (b) cache
 * auto-invalidates when the developer bumps this number.
 *
 * Bump this when ANY change would cause the same seed + same options to
 * produce a different ZIP. Checklist:
 *
 *   • Logic edits under src/lib/randomizer/** (placement, synergies, prereqs,
 *     hireling, tree shuffle, RNG consumption order)
 *   • Content edits to data/json/skills.json, data/json/skilldesc.json,
 *     data/skill_tree_grid.csv, or data/txt/skills.txt column order/rows
 *   • Order or content changes to HARDCODED_CLASS_SKILLS or SKILL_CLASS_EXCLUSIONS
 *     (src/lib/randomizer/skill-placer.ts)
 *   • Order changes to CLASS_DEFS or CHARCLASS_TO_CODE
 *     (src/lib/randomizer/config.ts)
 *   • Changes to the sort key in placeSkills()
 *   • Any new mutation that modifies skills.txt / charstats.txt in a way that
 *     changes the output ZIP for the same seed
 *
 * Do NOT bump for: UI/CSS changes, changelog entries, README edits, comment-only
 * edits, build/deploy config, or anything that doesn't touch the bytes inside
 * the generated ZIP.
 *
 * Note: this value is ONLY used as a cache-key prefix (src/lib/zip-cache.ts) —
 * it is never fed into the RNG. Bumping it therefore invalidates cached ZIPs
 * WITHOUT changing what a given seed generates. A bug fix that changes output
 * bytes but consumes no RNG (v0.256's Arcane Surge mana rounding) still needs a
 * bump, or players keep being served the cached broken ZIP; their skill layouts
 * are unaffected.
 */
// v56 changes Molasses to 30% slower movement, preserving its damage settings.
// v57 adds the Autumn Towns HD overlay to mods generated in October/November.
// v58 switches monster shuffle to v4 selection (per-act rosters, weighted picks);
// challenges before 16 keep v3 selection and regenerate identically.
// v59 scales Forgotten Arts synergies by source-spell rarity (20–50% of native)
// and adds Necromancer/Warlock summons and masteries (Bone Armor removed).
// v60 casts Rabies/Hunger with A1 instead of S3 on non-Druid shapeshift hosts
// (the engine only locks the S3 action for Druids).
// v61 ships controllerskillsettings.json remapped to the shuffled skills.txt rows,
// so gamepad skill behavior follows each skill instead of its old row.
// v62 keeps mercenary skills out of Race Mode's Prayer filler (locked on filler
// classes instead) and re-rolls vanilla item procs whose row became an aura/passive.
// v63 renames the skill tabs and their item strings from "Random N" to "Skill Tree N"
// (strings only: no RNG, same trees).
// v64 flattens hand-installed zips: the zip root is the mod folder (seedN.mpq/, the
// shortcut, a new README.txt), downloaded as seedN.zip. Archipelago zips keep the
// seedN/ prefix their client expects. Same files and bytes otherwise.
// v65 updates the game tables to D2R 3.4.95032 (skills, monstats, cubemain,
// treasureclassex, uniqueitems) and strings (skills, item-names, item-modifiers),
// and stamps DataVersionBuild 95032. No RNG change:
// the only loader-visible difference (EType on Summon Tainted and Sigil Death)
// is on aura skills that no filter picks, so layouts stay the same.
// v66 switches monster shuffle to v5 selection (melee donors allowed in ranged
// slots, fixed 10-family rosters, stronger reuse penalty); challenges 16–17 keep v4.
// v67 ships setitems.txt, sets.txt and runes.txt in every mod with their skill lines
// remapped to the shuffled skills.txt rows (vanilla names some by row index, so Leaf,
// Black and several set procs granted whatever skill moved into that row). No main-RNG
// change: trees are the same; re-rolls of aura/passive procs use their own stream.
// v68 adds December 2026's Krampusnacht lineup (Dead Reckoning, Krampus Is Coming, Cold
// Snap; ships monumod.txt and monprop.txt) for challenge 18. Other seeds and challenges are unchanged; bumped so a challenge
// 18 zip requested early through weekOverride is not served from the cache.
// v69: Krampus gets 4x life, a Holy Freeze aura, fire bombs, Helpers, a double boss haul
// and the Wrapped Present; challenges built before they start get their own season.
// Testers had already generated challenge 18 under v68.
// v70: Glass Cannon takes Thorns out of the skill shuffle (player trees and merc auras)
// for Generate page picks and challenges from 18 on, so those trees change; challenges
// 3 and 17 keep theirs.
// v71: the Wrapped Present gets nolimit, so Krampus's presents can drop while players
// carry their starting one; Open Acts starters get Cain rescued and the install script.
// v72: level balancing keeps shuffled skills within 6 levels of their vanilla required
// level (level-aware co-placement and exclusion swaps, then trades between classes) for
// Generate seeds and challenges from 18 on. Challenges 1-17 and Archipelago keep theirs.
// v73: Dead Reckoning sets treasure-class Unique/Set/Rare to 950 (raising rows only) for
// Generate picks and challenges from 18 on; earlier challenges keep 1200. Open Acts ships
// vo.json with the NPC subtitles that named vanilla spots pointing at the shuffled acts and
// Cain's Act I-III gossip naming the items you need in each act (hints on); the Den of
// Evil quest-log line, which carried that summary, is vanilla again.
// v74: item randomization keeps class items (class bases, class sets and runewords, staves,
// wands, scepters) on their class, with skills from the seed's trees; challenge 18 plays
// with item randomization at level 2. Mods with vanilla items are unchanged.
// v75: Krampus is frost-white (superuniques Utrans 28 and a randtransforms.json with that
// entry; Nihlathak takes the identical plain 27). Look only; challenge 18 only.
// v76: Cold Snap's cold modifier is no longer a champion type, so random uniques can roll
// it (they never could). Level balancing also sorts substitutes into their class by level.
// Wrapped Present treasure classes move to the top of the file, where other classes can
// name them. Krampus's curse is a hit-skill (Cursed's fixed skill id is shuffled) and his
// Fire Blast can proc. All reach challenge 18 while it is live; its classes keep their skills.
// v77: substituted skills leave hireling.txt (a mercenary performed the substitute's mechanics
// and froze: Jab and Inferno on challenge 18), and monster skills removed for the same reason
// leave their slot empty instead of packing the rest forward (AIs read skills by slot, so
// Duriel lost Holy Freeze on seeds that substitute Jab). Monsters and mercenaries only.
// v78: mercenary skills left after a substituted one is removed move up a slot (the game
// stops reading them at the first empty slot, so v77 left the Act II mercenary with no
// aura on challenge 18), and an aura slot keeps a substituted row that holds an aura.
// Aura Enchanted (fixed skill ids the row reorder moves) is off for random bosses; De Seis,
// Bremm and Hephasto carry a monprop aura instead (copies of the first two's rows). Every
// mod ships monumod.txt and monprop.txt. Monsters and mercenaries only.
// v79: a mercenary keeps a substituted skill through a vanilla copy appended to skills.txt
// and skilldesc.txt ("Mercenary Jab", no charclass, after every existing row so no id
// moves) instead of losing it; v78 left the Act II mercenary with only its aura. Only a
// skill a challenge rule bans is still removed. With mercenary auras on, non-Act-II
// mercenaries get the aura in a new slot after their vanilla skills instead of over the
// last attack skill, and a roll on Holy Shield (not an aura) takes a real aura from the
// same pool. Mercenaries only.
// v80: a mercenary's own monstats.txt row names the copy its hireling slots use (act2hire:
// Skill1 Mercenary Jab, Sk1mode seq_act2guardjab) instead of losing the slot to the strip of
// substituted monster skills. The game takes a sequence-mode skill's animation from that slot,
// so on v79 the Act II mercenary picked its Jab copy and stood still. missiles.txt rows
// whose Skill (the skill a missile takes its damage from) names a copied skill name the
// copy, so Mercenary Inferno's flames no longer read the substituted Inferno row; a
// copy's formulas name the copies of the other skills the mercenary holds as copies.
// missiles.txt now ships whenever a copy fires missiles. Mercenaries only.
// v81: Dead Reckoning gives regular monsters' treasure classes (monstats TreasureClass,
// (N), (H) rows with no Unique/Set/Rare value and no valued row below them) 683 on all
// three, about 3x base-game odds, for Generate picks and challenges from 19 on. Until now
// it raised only rows that had a value, so regular monsters kept base-game odds.
// Challenges 1-18 keep theirs.
// v82: the v81 regular-monster quality value (683) applies from challenge 18
// (Krampusnacht) instead of 19. Challenges 1-17 keep theirs.
// v83: Generate page options "Own-class skills" (each class keeps at least N of its own
// skills, mixed into random pages) and "Leave out skills from" (up to three classes'
// skills placed nowhere, their slots filled with copies spread over every class).
// Both off by default; default mods are byte-identical to v82.
// v84: monpet.txt ships whenever the enemy shuffle or the superunique auras copy a
// monstats row: each copy (d2rr_eN, d2rr_aura_*) gets the monpet row of the monster it was
// copied from, so Bind Demon can take it. Until now the copies had no row, and the only
// demons left to bind after the shuffle were the ones it never replaces (Fallen Shamans,
// Stygian Hags). Every mod with monster shuffle on, challenges included.
// v85: Generate page and Class Builder "Quality of life" options: stat points per level
// (5/7/10, charstats StatPerLevel), skills usable in town (InTown=1 on class skills) and
// any skill on left click (leftskill=1 on own-class non-aura, non-passive skills too).
// All off by default; default mods are byte-identical to v84.
// v86: base-game mods also ship their monstats.txt in
// global/excel/, beside excel/base/. Their added rows (monster shuffle copies, superunique
// aura copies) were invisible in HD, because the art is found through the row in
// global/excel/monstats.txt, which stayed vanilla (confirmed in game). Base-game mods only.
// v87: random item stats swap each line for one of similar strength (item-line-strength.ts)
// from the item's level band or below, for Generate page and Class Builder mods and
// challenges from 19 on. Challenge 18 and Archipelago rooms keep the old draw. Mods with
// vanilla items are unchanged.
// v88: the skill tab names, the "Usable while
// Shapeshifted" line and the item lines that name a tab are rewritten in all 13 languages,
// not only enUS. Text in skills.json and item-modifiers.json only; English is unchanged.
// v89: Generate page and Class Builder mods and challenges from 19 on (engineRefFixes):
// cubemain.txt ships with its skill refs remapped (the nine Hit Power crafts named Frost
// Nova by its vanilla row); missile damage uses the synergies the tooltips name
// (missile-synergies.ts), also for substitutes; animation rules follow a substitute's real
// mechanics; the class, mercenary and monster HD animation files ship with their skills.txt
// rows moved to the seed's (hd-animations.ts); and with those, Zeal, Inferno, Arctic Blast,
// Jab, Fend and Strafe shuffle like any other skill (UNLOCKED_CLASS_SKILLS). The unlock
// re-rolls every tree. Off the Amazon, Jab is three Zeal-style swings (SWING_JAB), and
// monsters and mercenaries use a vanilla copy of its row; the Amazon's and Barbarian's
// attack grunts are blank off-class. Challenges 1-18 and Archipelago rooms keep their trees and tables.
// Every mod: monster shuffle's private quill projectiles get HD models (missiles.json), and
// the icon copies under global/ui/spells/, which the game never read, are gone (16 MB).
// v90: Race Mode mods no longer ship enemy-shuffle.json, which listed where the shuffled
// monsters went. No game file changes, and every other mod is unchanged.
// v91: Open Acts seeds that hide a quest item in the Tree of Inifuss clear its InitFn. The
// starters have Cain rescued, and the game then shows the tree used up and unclickable, so
// the item was out of reach. Challenge 18's tree is empty and unchanged. With shuffled
// entrances, enemies take the level of their dungeon's new door and the Underground Passage
// moves too, which re-rolls the doors.
// v92: from pool version 3 on, an empty Tree of Inifuss drops one ordinary item for a starter
// (OperateFn 19). The Scroll's handler ignored the click once Cain was rescued.
// v93: the clues option also rewrites the gossip of 18 townspeople, and Cain's lines end with
// where to begin and what to leave for last. Mods without the option are unchanged.
// v94: Generate page and Class Builder mods and challenges from 19 on (engineRefFixes):
// chance-to-cast and charge lines that name a buff (Treachery's Fade, Grief's Venom,
// Demonlimb's Enchant) keep it. They were re-rolled as if they were auras (since v62, set
// items and runewords since v0.346). Trees and skills.txt are unchanged.
// v95: with the clues option, named monsters shuffled and dungeon entrances not, Cain's spare
// lines say where named monsters went instead of repeating the item count. Only vo.json.
// From pool version 3 on, every quest spot without an item drops one piece of armor, and a spot
// no longer locks once its own quest is done. No class shows the same skill twice
// (noDoubleSkills): only the doubled stand-ins change; challenges 1-19 and Archipelago keep theirs.
// PR #76's own v90 (quest spots that lock) is part of v95.
// v96: Generate page and Class Builder
// mods and challenges from 20 on (usableSkillsOnly): no class gets a skill it can't use.
// Stand-ins no longer copy class-locked or partner skills (Dragon Claw on the Barbarian),
// and Golem Mastery, Summon Resist, Enhanced Entropy and the Warlock's demon skills always
// share a class with a skill they work on. Re-rolls most trees; challenges 1-19 and
// Archipelago rooms keep theirs.
// v97: from pool version 3 on, with bosses holding items, another named monster carries
// Radament's quest and the Book of Skill (open-acts/book.ts). Archipelago is unchanged.
// v98: of v90 to v97, Generate page and Class Builder mods get these only with playtest=1
// (newRules in src/lib/playtest.ts): kept buff procs, no doubled or unusable skills, quest
// spots that always drop something and never lock, and the moved Book of Skill. Challenges get
// them from 20 on, so challenge 19 keeps its items. Every other mod is as it was in v0.383 but
// for the snow overlay and the list of monsters in race downloads. Archipelago is as in v0.383.
export const PIPELINE_VERSION = 98;
