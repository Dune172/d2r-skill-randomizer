# Archipelago: design notes

What was decided, what was measured, and what is still only believed.

## Shape

| Part | Where | Job |
|---|---|---|
| Mod | `src/lib/randomizer/ap-mode.ts`, `POST /api/archipelago/mod` | A D2RR mod in which the multiworld is the only source of skill points, plus the tables that turn stats into things. |
| apworld | `apworld/d2rr/` | Items, locations, logic and options for Archipelago's generator. |
| Client | `tools/ap-client/` | Reads checks from the save and the running game; grants by changing or adding stat entries; shows item messages in the game. |

The apworld generates offline and never talks to the client, so the two share fixed id
tables (`scripts/verify-ap-ids.mjs`). The mod tells the client about itself through a
manifest inside the zip.

## Measured (August to September 2026, live game)

- **The save file is read-only in practice.** D2R accepts an edited `.d2s` only when the
  game is fully closed, not mid-game and not at character select. So saves supply
  checks and can never deliver an item.
- **D2R section markers sit 68 bytes later than classic D2's.** `Woo!` at 403, `WS` at
  701. Every published layout is for classic and reads plausible garbage.
- **The stat list is sparse.** A character that has never held a skill point has no
  entry for one. Zero-valued stats are also not written to the save.
- **The assign-skill packet crashes D2R** (three attempts, including with a legitimate
  point). The packet ids available are for LoD 1.14, not D2R. No packets are sent.
- **A skill node built in memory does not work.** It renders, binds to a hotkey,
  animates and costs mana, and has no effect: no aura, no summon, a generic projectile
  instead of the attack. Linking one also crashes the game on exit unless unlinked.
- **Character level lives in the base stat list** (`+0x30`), not the list d2go calls
  `Stats`.
- **d2go's reading of the UI flag bytes is inverted** for the quit menu: byte `0x09`
  reads 1 in play and 0 with the menu open.
- **Three d2go bugs** are patched in `vendor/` (`scripts/patch-d2go.mjs` re-applies them
  after `go mod vendor`): a whole-module read that fails on any unreadable page, a
  pattern scan that runs past a short buffer, and the same read bug in the packet
  scanner.

## Direct delivery (2026-10-30, D2R 3.3.93847, in town only)

Testers found the potion flow (Draught, Tonic, Sigil, Receipt) unfun, so the client now
creates stat entries itself and the potions, the Sigil, the mailbox and runes are gone.
The 2026-10-29 results below are kept as a record of how the old flow was proven.

- **The client can add a stat entry the character does not have**, inside space the
  game already allocated. A unit's stat container holds a base list (container
  `+0x30`) and a combined list (container `+0xE8`), each an `{array, count, capacity}`
  header. Spending stat points checks the combined list, so the client writes both.
- **Measured** with a fresh Paladin in town (`probe -insert`): inserted 3 skill points
  and 2 stat points. The skill points were spendable at once and learned on the game's
  copy of the character. The stat points needed the combined list too; with it they
  were spendable at once. All of it survived Save and Exit.
- **Free slots are needed.** The arrays had 14 of 19 and 16 of 19 slots used on a fresh
  character. The client never allocates; see Known limits. With keys and pooled stat
  points on, the skill pool, the stat pool and the key stat fill the game copy's base
  list exactly (19 of 19), so the client:
  - checks every list a new entry needs, on both copies, before writing any of them, so
    a full list never leaves a stat half made;
  - writes the combined value equal to the base value, never moved by a difference, so
    a retry cannot add up (a first build did, and ran gold and skill points away in the
    combined list while the base list was full);
  - lets gold take a slot only if one stays free after it, so a skill pool the player
    spends to zero (which frees its slot) can always come back.
- **End to end, in town** (local Archipelago 0.6.7 room, apworld 0.3.0, a fresh Paladin,
  no potions): the starting skill point, sent skill points, stat points and a Horadric
  Key all arrived; stat points were spendable at once; a skill pool spent to zero came
  back when the next point arrived; "You found your ..." lines appeared bottom left and
  cleared after about 12 seconds.
- **In-game messages.** "You received X from Y" and "You sent X to Y" appear in a text
  box the mod adds to the chat layout, bottom left, in any display mode. The client
  writes the text and the game redraws it in place. Color codes are not interpreted in
  that box, so the text is white.

## Gate results (2026-10-29, D2R 3.3.93847, in town only)

Superseded on 2026-10-30 for everything about the Draught, the Tonic, the Sigil and
runes (see above). G1 and the key gates still describe the current design.

Mod: seed 987002, Paladin, keys on. Characters: a fresh Paladin, and a level 2
Barbarian save with one unspent skill point (the only way to get a `newskills` entry
without leaving town).

- **G1, a written skill point: honoured only if both copies are written.** There are
  two copies of the player unit. `probe` writes the one the client reads. Written alone,
  the tree shows the new total and lets you click it down to zero, but only the point
  the character really had is learned (3 shown, 1 learned), and the save agrees. With
  `probe -unit <copy> -set 5=3` as well, all three are learned on both copies, are in
  the save, and are still there after Save and Exit and re-entering. So the client has
  to write both copies. `probe -copies` takes over two minutes, so finding the second
  copy needs a faster route than the memory scan.
- **`keepzero` does not keep a base stat at zero.** `newskills` had `keepzero` set and
  the entry still disappeared from both copies when the last point was spent. Once the
  pool is empty, the client has nothing to write until a level-up or quest creates the
  entry again. (Since 2026-10-30 the client re-creates the entry itself.)
- **G2 fails: player spell 8 ignores the stat columns.** The Draught of Attunement
  (spell 8, `stat1..3` = `ap_keys`, `ap_mail`, `newskills`) was used up and gave +1 to a
  random attribute (Dexterity the first time, Vitality the second), the same as an
  unmodded Elixir would. None of 5, 368 or 369 was created. The Receipt uses the same
  spell, so it cannot acknowledge a delivery either.
- **G3, partly: a cubemain `op` does test a custom player stat.** With 369 absent (0),
  the Sigil alone produced a Draught and the Sigil back: the brew recipe (op 8, 369 ≤ 1)
  fired and the El Rune recipe listed before it (op 10, 369 = 2) did not. The rest of
  G3 needs a 369 entry, which nothing can create yet (see G2).
- **G2 and G3 pass with player spell 4** (same day, gate mod hand-patched from spell 8 to
  4 on the Draught and the Receipt). The Draught created 5 = 1, 368 = 1 and 369 = 256 on
  both copies and changed no attribute. With 369 = 2 the Sigil gave an El Rune, the other
  Sigil and a Receipt. The Receipt took 369 to 3. The other Sigil then did nothing at 3
  and delivered at 4. Everything survived Save and Exit. Spell 4 adds an item's stat
  columns to base stats permanently when `len` is empty (D2MOO `SkillItem.cpp`); the
  other spells don't. See `KEYS_AND_RUNES.md`.
- **G6 passes: the Tonic brings back an empty pool** (same day, on a mod generated from
  the branch with pooled stats). With the last skill point spent, stat 5 was gone from
  both copies. A Tonic brewed from the idle Sigil restored `5=1` and `4=1` on both. The
  point it gave was spent, and the skill stayed learned after Save and Exit.
- **The Tonic is brewed only on request, and the key gates hold** (same day, a mod
  generated with the request in place, fresh character). With 369 absent the Sigil
  brewed a Draught; drunk, it set 5, 368 and 369 on both copies. At 369 = 256 and at
  idle (1) the Sigil brewed nothing; at the request value (200) it brewed the Tonic,
  which brought back 5 and 4. The real Khalim's Will recipe refused at 0 and 4 keys and
  made the item at 5; the real Horadric Staff refused at 1 key and made it at 2. Making
  both on a control mod with vanilla `op 28` left identical quest and waypoint bytes in
  the save, so the key gate's op 7 changes nothing the game records.
- **Not run:** G1 step 4 (do learned skills work in combat), G4 (traps, DeathLink) and
  G5 (a real room), which need leaving town. The client running a local room against the
  game has been run in town; see KEYS_AND_RUNES.md.
- **Cosmetic:** the Sigil shows as "Burning Dead Archipelago Sigil". The `hrt` monster
  part prefixes the monster's name.

## Believed, not yet run in the game

- **Learned skills work in combat.** The skills above were learned by the game's own
  code, unlike the earlier nodes built in memory, so this is likely; G1 step 4 settles it.
- **Emptying the life pool kills.** Unknown either way; the client checks and falls
  back.

## Decisions

- **Points, not skills.** Archipelago decides when a point arrives; the player chooses
  the skill and the game builds it. Skills keep their normal level requirements (since
  2026-11-02; before, every class skill was level 1, which testers found wrong): a point
  that arrives early waits until the character is old enough. Prerequisites are kept
  (since 2026-10-30): a generic point is the player's to place, so the chains only shape
  that choice.
- **Levelling grants no skill points** (since 2026-11-02, contract 6): `SkillsPerLevel`
  is 0, and `StatPerLevel` is 0 when stat points are pooled. Before, the game granted them
  and the client took them back, which only worked while it was running and the game
  window was active. Quest rewards are hard-coded in the game, so the client still takes
  those back.
- **Filler is Gold** (since 2026-11-02). Training Fragments (five made a skill point) are
  no longer placed: four of every five did nothing a player could see. Their id stays
  reserved, and the client still counts them for older rooms. The tree for AP seed N is the tree the public spoiler shows for seed N.
- **Stat points are pooled by default** (since 2026-11-02, apworld 0.5.1). Before, they
  were an experimental option, off by default.
- **The point pools match the levels a player has** (since apworld 0.8.0). A tester had 20
  stat points halfway through a run. Both pools now follow `ids.POINT_LEVELS`, the last
  level at which each act is the best place for experience: 36, 63 and 99 for Baal. Stat
  Points: one bundle a level-up (35, 62, 98). Skill points, by default (`match_goal`):
  level-ups plus four quest points a difficulty (39, 70, 110; 110 for every goal before).
  Level CHECKS keep their own table, `LEVEL_CAPS`: nobody should have to reach 99.
- **Stat points are in logic** (since apworld 0.8.0), by the same share per act as skill
  points. Both pools together are about 80% of the default checks, over the 70%
  progression limit, so bundles past the limit are placed as useful and logic does not
  count them (`logic_stat_bundles`). `create_item` makes every bundle progression, so a
  tracker and `start_inventory` count the ones a player holds. `stat_points_in_logic` in
  slot_data tells a tracker to use this logic; a room made before 0.8.0 lacks it and keeps
  its own (`OLD_GOAL_SHARE`, no stat gates).
- **Logic shares are 40%, 50% and 60%** (since apworld 0.8.0; 25%, 40% and 55% before):
  relaxed, standard and strict, for skill and stat points alike (`GOAL_SHARE`).
- **Area checks are off by default** (since apworld 0.8.0). With them, most checks held
  Gold. Without, Baal goals have 90, 176 and 257 checks for 73, 131 and 207 point items.
- **The one-point-per-level skill cap stays** (2026-11-02). The game allows a hard point
  only while character level >= `reqlevel` + the points already in the skill, so unlocking
  and the cap come from one check. No table column changes it. The check is in D2R.exe,
  whose code is mostly encrypted on disk, so removing it would mean patching protected
  code at runtime. Moving points by writing the skill node's level from the app (with a
  console command) is possible but was not wanted for now.
- **Targets, not increments.** Unspent points, stat points and keys are recomputed from
  the item counts every poll, so duplicates, reordering and full resyncs converge.
  One-shot effects (gold, traps) are owed until recorded as applied, and are
  recorded only after the write lands, because a repeat is the harmless direction.
- **Every write goes to both copies of the character.** `SetPlayerStat` writes the
  game's own copy first, then the display copy. The game's copy is found by scanning
  heap memory nearest the player first (it sat 60 to 130 KB away in every measurement),
  is cached per player unit, and must be the only candidate; `probe -copies` still does
  the full scan.
- **Custom stats store value + 1** so they are never zero.
- **The client creates missing stat entries itself** (since 2026-10-30). When the
  character has no entry for unspent skill points, stat points or the key count, the
  client adds one to the game's own stat array, in a free slot the game already
  allocated, in both the base and the combined list and on both copies of the
  character. This replaced the Draught of Attunement, the Tonic of Renewal and the
  Archipelago Sigil, so a player has nothing to drink or transmute, and points sent
  while the pool is empty simply arrive.
- **Keys gate recipes, not items.** Making a quest item is not possible from outside the
  game; refusing to combine the ones the player found is a one-line table change.
- **No runes for now** (2026-10-30). Delivering an item needed the Sigil mailbox, which
  went with the potions. The rune item names and ids stay reserved in the id tables and
  are never placed, so ids do not move if runes come back.
- **Room messages in the game.** The mod adds a text box to the chat layout; the client
  writes lines into it and the game redraws the text in place. It shows items to and
  from this slot, hints that concern it (not yet found), other players finishing, the
  countdown, room chat (`/chat off` hides it) and, when `/joins on`, players joining and
  leaving. Color codes are not interpreted there, so the text is plain white; the kinds
  are told apart by their wording ("Hint: ...", "Link: ..."). Five lines at most, each cut
  to 115 bytes so five fit the box's 600-byte buffer; hints and goals stay 20 s, the rest
  12 s. The /chat and /joins choices are kept in `messages.json` in the app's folder. The
  client's own window shows every server line regardless.
- **Goal types** (apworld 0.6.0, slot contract 5). `goal_type` is boss (as before),
  all_bosses, check_percentage or cow_king. All Bosses and Cow King play every act of the
  goal difficulty (goal_act becomes Baal's). Logic: All Bosses needs every act boss's
  event; Cow King needs a "Cow King Defeated" event in a Moo Moo Farm region off Act I,
  behind that difficulty's Baal event; Check Percentage needs only the goal act's boss
  region to be reachable, since a world cannot count its own checks in logic and the fill
  makes every location reachable anyway. The client reports All Bosses and Cow King from
  the save (the Cow King's death is bit 10 of the Act I "Search for Cain" quest word, the
  flag that shuts the Cow Level; taken from the classic .d2s layout and NOT yet confirmed
  on a D2R 3.3 save, hence experimental), and Check Percentage from the room's own count
  (found = all - missing, the same sets /checks uses), every poll, game or no game.
- **Info commands read the room, not the game.** `/missing` and `/checks` start from the
  Connected packet's missing list, less every check the app sends and every one a
  RoomUpdate reports (a `!collect`, say). They are grouped by difficulty and act from the
  id alone (`ids.Locate`). `/received` keeps the ReceivedItems stream in the server's
  order, rebuilt on every full replay. `/hints` asks the server's data storage for
  `_read_hints_<team>_<slot>` with a Get and prints the Retrieved reply.
- **The Generate page's settings** (apworld 0.9.0): `mod_options` carries them and the
  client passes it through untouched, so a new one needs only the apworld, the page and
  `src/lib/archipelago/mod-options.ts`. A missing one means the behaviour from before it
  existed, so a running room keeps its exact mod and cache key. Left out: skill points per
  level (the room hands them out), Race Mode, mutations, the quest-item shuffle and the
  base game. None of the new ones has been played in a room yet.
- **No seasonal overlay in AP mods unless the room asks** (`seasonal_decorations`, off by
  default), and the zip is cached on disk only: a room's mod
  must not change with the month, and one-off 47 MB zips must not evict public seeds.
- **The room decides which locations exist.** The client sends a check only if the
  server listed that location for the slot, which covers short goals and disabled check
  groups without the client re-deriving them.
- **No Monster Shrine trap.** It needs the game's own code to run. Traps are stat writes.
- **Open Acts** (apworld option, on by default): the mod ships the site's Open Acts
  starter save for the slot's class (Acts II and III open on every difficulty, no
  starting skill, no quest-item shuffle) and the client copies it into an empty save
  folder before it starts the game. The save sets only the "traveled to Act II / III"
  words (7 and 15), which sit between the quest words the client reads, so no quest or
  goal registers early. Logic enters Acts II and III from Act I of the same difficulty;
  Act IV follows Mephisto's lair unless the room opens it (0.9.0: none, II, II-III or
  II-IV; word 23). Hell's Forge breaks the soulstone Mephisto drops, so its check waits for
  his lair either way. Act V is not offered: its access needs word 26, Terror's End, which
  the client reads as a finished check and, with Diablo as the goal, a win. A full save from the start also means checks never
  wait for the game's first save.
- **The Search for Cain is not a check when acts start open** (apworld 0.10.0, any Open Acts
  choice but none, every difficulty). Leaving Act I before Cain is free closes the quest, and
  with Open Acts that is the normal way to play. Andrew's choice, 2026-12-01, rather than
  wait for the in-game test of reopening it. With no acts open it is still a check. The ids
  stay reserved. The room's slot_data says which (`search_for_cain`, missing before 0.10.0 and
  then true), so a tracker rebuilds an older room with the check. No contract bump:
  the room decides which locations exist. What is known about the closing:
  - The closed quest's word reads 0x4000: bit 14, "closed in this game", and never bit 0,
    so the client sends nothing. Measured in D2R 3.3 saves: Nmtest in Nightmare, after a
    waypoint trip to Lut Gholein and Kurast Docks, and the Open Acts test Barbarian in
    Normal (the `scripts/open-acts-spike/saves` fixtures).
  - Loading the save clears it. Spiketest, Nmtest, Arena and Lnktest all start from 0x4000
    in Normal and read 0 in the copies the game saved next (Spiketest's word 7 loses bit
    13 the same way, 0x2001 to 0x0001). D2MOO's classic code agrees: entering Lut Gholein,
    or Warriv's trip, sets only COMPLETEDNOW (bit 14); QUESTRECORD_CopyBufferToRecord
    clears bits 13 and 14 on load; and ACT1Q4_Callback13_PlayerStartedGame does not close
    the quest again.
  - So Save and Exit in the Rogue Encampment should reopen it, until the next trip out of
    Act I. **Not yet seen in game** (PLAYTEST G5 step 5). The 2026-11-29 report, that
    leaving Act I makes it impossible to free him, does not say whether a new game was tried.
  - The app logs how to reopen it, once per difficulty per run, when a save shows the
    closed mark and the room still wants that check (`adviseOnCain`): rooms generated before
    0.10.0, and rooms with no acts open.
  - **Still open: Tristram.** In D2MOO's classic code a closed quest (state 6 or more) also
    refuses the Tree of Inifuss and the Cairn Stones, so Tristram cannot be opened in that
    game. The Tristram area check and Griswold's kill check (both off by default), the Cow
    King goal (Wirt's Leg) and a Teleport Staff from Griswold all need it. They are unchanged,
    and depend on the same reload. The site's own Open Acts starters avoid this with Cain
    already rescued (`rescueCain`); Archipelago starters could too, but only in new rooms,
    since a running room would read it as a free check. Rooms with the quest-item shuffle
    (0.11.0) do: they are new, and have no Cain check.
  - Not done: sending the check when the game closes the quest. One waypoint click would
    pay it out.
- **Quest-item shuffle inside the world** (apworld 0.11.0, `quest_item_shuffle`,
  experimental; Andrew's choice, released 2026-12-06). The Generate page's Open
  Acts shuffle, with the items kept in the player's own world: no new ids, and the logic
  knows every spot.
  - The world picks the spots, not the site, so its logic and the mod agree: a port of the
    site's fill (`quest_shuffle.py`, Archipelago-free) over tables generated from `pool.ts`
    (`quest_shuffle_tables.py`, `gen-ap-quest-tables.mjs --check` in CI). It sends
    `{v, bosses, placements}` in `mod_options.questShuffle`; the client passes mod_options
    through untouched, so no client change and no `SLOT_CONTRACT_VERSION` bump. The site
    refuses (400) a placement `validatePlacement` rejects, rather than building without it.
    `verify-ap-quest-shuffle.mjs` runs the Python fill over every setting through it.
  - Logic: each spot is a locked event per difficulty ("Normal Quest Item: Andariel")
    holding "<item> (Normal)". Tristram (its area, Griswold, the Cain quest) is a region
    behind the Scroll; Tal Rasha's Chamber needs the Cube, Staff and Amulet events, the
    Durance the Cube and the three organs, on top of Horadric Keys. Tools of the Trade, Tainted
    Sun, Lam Esen's Tome and Blade of the Old Religion wait for their item; the Cow Level for
    the Leg. The same placement holds on every difficulty, as in the mod.
  - Needs a goal of Mephisto or later (every difficulty with checks has Acts I-III) and open
    acts; otherwise it is turned off with a warning. Open acts because the starter then
    begins with Cain rescued (`rescueCain: !ap || ap.questShuffle`): with his quest closed,
    which leaving Act I does, the Inifuss handler refuses the Scroll wherever it lies. With
    Cain rescued the stones are inert and Tristram should open from the portal timer
    (`docs/open-acts/HANDOFF.md`, step 6), so the Scroll gate in logic is conservative.
    Seen in game on 2026-12-29: the portal is open.
  - **Pool 3 (apworld 0.12.0)** follows from that: Tristram is open from the start and the
    Scroll is out of the shuffle. The world keeps the Scroll gate only for a room that has the
    Scroll in its placement (0.11.0 rooms, rebuilt by a tracker). The Summoner and Fire Eye
    are behind the Palace, which needs the Amulet; the Amulet always lies at a free Act II
    spot, so their checks and items need no rule beyond Act II. Chains vary between rooms
    (`_roll_shape`), and the Horadric Scroll and a Jade Figurine move too. Rooms carry their
    pool version, so running ones keep their shuffle. An Act III that starts open always
    holds an item you need.
  - **Cain rescued in every open-acts room (apworld 0.12.0, Andrew's choice: Tristram must
    always be open).** The world sends `mod_options.cainRescued` when acts start open and the
    room has no Cain check, with or without the quest shuffle, and the site then marks his
    quest done in the starter (`rescueCain`). That settles "Still open: Tristram" above for new
    rooms: its area check, Griswold, Wirt's Leg and a staff from Griswold are always in reach.
    Older rooms don't send it and keep their starter. With no acts open there is no starter,
    and Cain stays a check. The site must accept pool 3 before a
    room sends it: deploy the site before publishing the apworld elsewhere.
- **Towns are never checks**, on any difficulty: neither the town nor its waypoint
  (`ids.TOWNS`). A character begins each act standing in its town with the waypoint
  active, so they paid out points for nothing; a new character had two before it could
  move, and they landed at the game's next save, reading as random. The ids stay
  reserved.
- **Only areas a run passes through are checks.** The cow level (open only after Baal),
  the Pandemonium event and the Colossal Summit are left out: an item placed there would
  be stranded. Areas are named as the game shows them, not as `levels.txt` does.

## Known limits

- Horadric Keys (experimental, off) and pooled stat points (on by default) are checked
  in town, but no full run has been played with them.
- An entry can only be added when the game's stat array has a free slot (measured 14
  and 16 of 19 used on a fresh character). When it is full, the client waits for the
  game to grow it, which happens the next time the game adds a stat of its own (a
  level-up, a quest reward, an item), and delivers then.
- Items arrive only while the client is running; nothing in the game can collect them
  without it.
- Quest-reward skill and stat points can be spent in the fraction of a second before the
  client takes them back, and freely if the client is not running or the game window is
  not active (the client writes nothing then). It is a single-player game;
  this is accounting, not enforcement.
- Area checks past Normal need the player to say the difficulty once: `/difficulty`
  in the app's window (kept per room), or `-difficulty`. No field has been found that
  reliably states it. The app samples the candidate memory field by itself while Normal
  is certain, and `/difficulty nightmare|hell` adds the other sample; if exactly one
  candidate matches both, the app reads the difficulty from memory from then on and
  drops the choice. Whether that calibration holds on 3.3 is not yet measured (G5 step 4
  in `PLAYTEST.md`); if it does not, the choice stays and must be retyped on each change.
- A `PIPELINE_VERSION` bump changes AP mods as well. A client keeps the mod it
  installed; regenerating mid-run is not supported.
- Offsets come from pattern scans in vendored d2go, last updated October 2025, with no
  maintained upstream. A D2R patch can break them; `d2rr-ap doctor` and `probe` are the
  first things to run after one.

## Super-unique kill checks: probe results (2026-11-11, D2R 3.4.95032)

`d2rr-ap probe -monsters [-watch N]` walks the monster unit table with
`internal/game/monsters.go`, a read-only walk of fixed-size fields that ends a chain on
any unreadable address instead of panicking (d2go's own `Monsters()` can).

- **The walk works on 3.4.** The Rogue Encampment gave 10 units with the town NPCs'
  monstats rows (147-155) in mode 1. The Cold Plains gave 22-30 units: Fallen (19),
  shamans (58) and the like, among them a unique pack whose leader read type flag 8
  (unique) and its members 16 (minion), d2go's values. So the unit data's type byte
  (+0x1A) is in place, and a super-unique should read 10.
- **Deaths read correctly.** On a second trip (the Arena Barbarian given 4000 strength
  and 3000 life with `probe -set`), the Fallen and the members of a unique pack killed
  in the Cold Plains read mode 12 with the corpse byte (+0x1AE) set, and stayed in the
  unit table that way.
- **Not yet seen: a super-unique.** About 15 minutes of the Cold Plains turned up two
  unique packs (flags 8 and 16) but not Bishibosh, so the super-unique value is still
  d2go's word. The client tests the super-unique BIT (0x02, the classic MonUMod type
  flag; d2go's 10 is it plus the unique bit 0x08) rather than the exact value 10.
- The first trip ended with the character's death before reaching Bishibosh.

**The checks** (apworld 0.7.0, slot contract 6, option `include_super_uniques`, off):
41 super-uniques per difficulty, appended after the level milestones (ids +689..+811).
Left out: those whose death finishes a quest (Countess, Radament, Summoner, Council,
Izual, Shenk, Nihlathak, the Ancients), the Cow King (a goal type), and ten
superuniques.txt rows whose place in the game is not certain (Flamespike the Crawler,
Winged Death, the Tormentor, Taintbreeder, Riftwraith, Axe Dweller, Anodized Elite,
Vinvear Molech, Magma Torquer, Blaze Ripper); they can be appended later. Each sits in its act's region. The client files a kill when a unit with
the super-unique bit is dead (mode 0/12 or the corpse byte) in one of the areas listed
for its monstats row (`ids.SuperUniques`; Ancient Kaa's are the seven tombs), on the
difficulty area checks use. `TestSuperUniquesMatchTheGameData` holds the rows and
areas to `data/txt`.

## After a D2R patch

1. `d2rr-ap saves <save folder>`: do quests and waypoints still parse?
2. `d2rr-ap probe` in a game: are the player's stats and skills readable?
3. G1 from `PLAYTEST.md`.
4. `d2rr-ap doctor -manifest <zip> -calibrate-difficulty -difficulty 0` from a Normal
   game, to re-record the difficulty profile for the new executable.
5. Re-measure the module offsets in `knownBuildOffsets` (`scripts/patch-d2go.mjs`).

### D2R 3.4 (build 3.4.95032, first seen 2026-11-11)

- **The client's reads still work.** `d2rr-ap probe` in town read the character, its
  base stat list (16 entries), its skills and the game's own copy; `probe -monsters`
  read the unit table.
- **Nothing was granted on 3.4 until three fixes** (PE TimeDateStamp `0x6ad81202`):
  - *The quit-menu byte moved by one.* d2go's original `sete` UI pattern matches again
    (3.3 had dropped it), and its target is the quit-menu flag itself, where the client
    reads the flag at uiBase+0x09 as measured on 3.3. It read the byte below, always 0,
    so the menu always looked open and every write waited. The sete UI offset is now one
    past its target. Measured: the target reads 1 in play, 0 with the Esc menu, 1 with
    the inventory; `probe -ui` prints the block and the reading.
  - *The unit table pattern misses at attach* like the waypoint one, leaving no player at
    all ("enter a game"). `knownBuildOffsets` now has 3.4 (UI `0x1ece2ed`, waypoints
    `0x1d705f0`, unit table `0x1ebe5f0`) and falls back to the unit table too.
  - *No unit carries the Sharedstash state* at +0xB30 (nor +0xAF0/+0xB50/+0xB70), so all
    seven player units looked main. The character's inventory flag (+0x30) reads 3, the
    stash pseudo-players' 1; when more than one unit claims to be main, those with bit
    0x2 are kept.
- **After the fixes, in town against a real local room:** 2 starting skill points, then
  sent skill points, Stat Points (5) and a Horadric Key all arrived; a point was spent
  (Warmth 0 -> 1); "Server: hello from the room" and "You found your Progressive Skill
  Point (Normal A1: Den of Evil)" showed in the game's message box. Gold waited for room
  in the stat list, the known limit.
- **The Esc menu is read from the pause panel.** In the out-of-town run the UI-block
  byte stuck at "open" after the character died, so nothing more was granted.
  `/PauseLayoutGarden` is visible (+0x51) exactly while the menu is open; the client
  finds it by name and re-checks it each poll. Verified after a death: the byte said
  open, the panel said closed, and delivery went on.
- **A DeathLink kill takes about 3 s to register on 3.4**, which was exactly the old
  `killGrace`. The app then gave up, switched later deaths to Brush with Death and sent
  the room's own death back to it. `killGrace` is now 10 s and the room-death mark is a
  timestamp (30 s, or until the character has died and come back).
- **How the offsets were measured** without a new build (Smart App Control blocked
  them on that PC): a PowerShell script read the D2R.exe module image page by page into
  files in three states (playing, Esc menu, inventory), and Node searched and compared
  them. The player-unit fields were read the same way.
- **A `-txt` mod built from 3.3 data warns "Data version mismatch"** at the title
  screen (current data version 95032, detected unknown). It comes from the mod having no
  `data/global/DataVersionBuild.txt`, and it only warns: the arena mod's monstats.txt
  still loaded on 3.4 (a Fallen dropped a Wirt's Leg, which only its treasure classes
  give). A level 2 Barbarian did die to a Cold Plains unique pack, most likely to
  enchantment damage, which the arena's zeroed damage columns do not cover
  (unconfirmed). Site mods carry 95032 and the 3.4 tables since PR #22.

### D2R 3.3 (build 3.3.93847, measured 2026-10-26)

- **Code pages are readable only while in use.** A pattern that matched a minute ago
  can miss now, and most of d2go's 16 patterns miss at attach. The UI block and the
  waypoint list therefore fall back to offsets measured per build, keyed by the PE
  header's TimeDateStamp (`0x6a6b96a4` here): UI `0x1EBD162`, waypoints `0x1D5F470`.
  `GameReader.GetData` rescans every 2 s while either is unresolved and never discards
  one it already has.
- **States moved** from statsListEx `+0xAF0` to `+0xB30` (a second copy at `+0xB50`).
- **Seven player units** in an offline game: the character plus six shared-stash
  pseudo-players. The expansion-flag pattern no longer resolves, so all seven passed
  the main-player test; the stash ones are now dropped by their Sharedstash state.
- **d2go's item table predates 3.3**, so classIDs after the first inserted item name
  the wrong item (a Town Portal scroll reads as `TheBlackTowerKey`). Map classID to
  code from the repo's `data/txt` (weapons, armor, misc, skipping `Expansion` rows).
- **How the offsets were found** (`go run ./cmd/obsdebug snap|diff|wp|pat` in
  `tools/ap-client`): with a character loaded, snapshot the D2R.exe module
  image, toggle one panel, snapshot again, and keep bytes that flip 0 -> 1 -> 0. The
  inventory flag is `uiBase+0x01` and the character panel `uiBase+0x02`; one address
  satisfied both. For the waypoint list, open the panel and search for the Act I area
  ids `1, 3, 4, 5, 6, 27, 29, 32, 35` at an 8-byte stride.
- Still unresolved on 3.3 and unused by the client: GameData, Expansion, Roster,
  PanelManager, WidgetStates, KeyBindings, TZ, Ping, and the quest bytes (read as zeros).
