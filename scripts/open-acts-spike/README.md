# Open Acts spike: test method

Rule: keep in-game testing to a minimum. Everything that can be proven offline is (data diffs, save
checksums). What only the game can show runs in **one short session**. A memory watcher grades it, so
nobody has to read results off the screen. Claude drives the session with computer use when access to
`D2R.exe` is granted; otherwise you play it and the watcher still grades it.

## Pieces
| File | What it does |
|---|---|
| `build-arena.mjs` | Test-only mod `d2rr_openacts_arena`. Monsters have 1 HP, 0 defense, 0 damage and every kill drops Khalim's Eye, Brain and Wirt's Leg. Outdoor chests hold the Staff of Kings, large chests Khalim's Heart, rogue corpses the Inifuss scroll. Real hosts: Malus = Cube, Inifuss tree = Lam Esen's Tome, Wirt's body = Horadric Scroll, Griswold = Khalim's Flail. Den of Evil quest-log hint. |
| `make-arena-save.mjs` | `Arena` character: every Act I–III waypoint in Normal. |
| `make-nm-save.mjs` | `Nmtest`: Acts II/III open in all difficulties, Nightmare unlocked. |
| `make-test-lnk.mjs` | Launcher shortcut that copies missing starter saves, then starts D2R. |
| `observe/` + `build-observe.mjs` | Memory reader (d2go, from the Archipelago client). `observe.exe` prints a snapshot. `-watch <file>` logs events until D2R exits. |
| `check-arena.mjs` | Grades a watch log: PASS / FAIL / PARTIAL / NOT RUN per test. |
| `run-session.ps1` | Watch, then grade. Results land in `logs/`. |
| `saves/` | Fixtures. `ssssssssssss.d2s.bak` is a fresh test Barbarian; `ssssssssssss.d2s` is the same character after the variant-D play test. Built from them: `Spiketest`, `Nmtest`, `Arena`, `Lnktest`. |

Setting up on another PC: see [docs/open-acts/HANDOFF.md](../../docs/open-acts/HANDOFF.md#testing).

## The session (about 5 minutes)
1. `powershell -ExecutionPolicy Bypass -File scripts\open-acts-spike\run-session.ps1`
2. Extract `Downloads\d2rr_openacts_test_session.zip` in Explorer and double-click the shortcut. That's test L1, and it shows whether SmartScreen or Defender complains.
3. **Spiketest:** load, then save and exit (S1).
4. **Nmtest:** Nightmare. Click the waypoint, open the Act II and III tabs, then save and exit (S2).
5. **Lnktest:** load, then save and exit (L2).
6. **Arena:**
   - Open the quest log, then look at the Den of Evil hint (Q1).
   - Go to the Blood Moor. Kill a few monsters and pick up an Eye, a Brain and a Leg (D1–D3).
   - Open outdoor chests and large chests (H1/H2). Search a rogue corpse and take the scroll to Akara (H3/H4).
7. Optional: use waypoints to reach the Malus, the Inifuss tree and Tristram (R1–R4).
8. Quit D2R. The runner prints the grades.

## Facts the tools rely on
- d2go object ids equal objects.txt `*ID`.
- d2go item names are CamelCase (`KhalimsEye`, `ScrollOfInifuss`, `KeyToTheCairnStones`).
- Attaching takes about 10 s (offset scan), so start the watcher before loading a character.
- Monster level separates Normal from Nightmare: Act I monsters are 30+ in Nightmare.

## World test session (Expedition: named monsters and dungeon entrances)
Go/no-go for `src/lib/randomizer/named-monsters.ts` and `entrance-shuffle.ts`, on seed 52. The watcher grades it.

1. Build and install (once): `node scripts/open-acts-spike/build-world-test.mjs "<D2R>/mods"`, copy `mods/d2rr_world_test/starter-saves/Explorer.d2s` to `Saved Games/Diablo II Resurrected/mods/d2rr_world_test/`, and `node scripts/open-acts-spike/build-observe.mjs` for the watcher.
2. `powershell -ExecutionPolicy Bypass -File scripts\open-acts-spike\run-session.ps1 -World` starts the watcher and the game.
3. Load **Explorer** in Normal. It has every waypoint, runs fast, and monsters have 1 HP. Elemental enchantments can still hurt.
4. At each door, hover first (it should say "To an unknown dungeon"), go in, then walk straight back out:

| Check | Waypoint | Door | Leads to |
|---|---|---|---|
| E2, Q1 | Cold Plains | the cave | Den of Evil (clear it if you have time) |
| N1 | Cold Plains | kill Pindleskin (Bishibosh's camp) | |
| E1 | walk on to the Blood Moor | the cave | Mausoleum |
| E3 | Cold Plains, then the Burial Grounds | the crypt | the Hole |
| E4 | Black Marsh | the tower | the Pit |
| E5, Q2 | Lost City | the tomb | Halls of the Dead (level 3 holds the Cube chest) |
| E6 | Kurast Bazaar | either temple | Disused Reliquary or Forgotten Temple; use both exits |
| E7 | Crystalline Passage | the side cave | Icy Cellar |
| N2 | Frigid Highlands | kill Fangskin, near the waypoint | |
| N3 | Harrogath, then the Bloody Foothills | kill Ancient Kaa and a skeleton | |

5. Talk to **Cain** in the Rogue Encampment, choose Talk, then his gossip, a few times. The subtitles list seven bounties and say where doors lead (C1, by eye; the voice still speaks the old lines).
   On a site mod with quest items shuffled (C2, not played yet): ask Akara, Kashya and Cain twice each, step out of town and back, and ask again. Expect the same line twice, a hint from each, a possible new line after the trip, and Cain's whole subtitle, his advice at the end included, on screen.
   On a site mod with the Expedition preset and dungeon entrances **off** (C3, not played yet): Cain's spare lines say where named monsters went, doors keep their normal names, and with `&live=1` the tracker lists no doors. Quest spots without a quest item drop one piece of armor: try the Moldy Tome and one chest.
   On a site mod with quest items shuffled and bosses holding them (B1, not played yet): kill the monster that `quest-shuffle.json` lists with the Book of Skill. Expect one Book beside it, a skill point when you read it, Atma's reward, and no Book from its pack. Then kill Radament: no Book, and no crash entering his lair. Do B1 once in Act I before visiting Atma.
6. Save and exit, load Explorer in **Hell**, enter one door again and kill Pindleskin in the Cold Plains (E9, H1).
7. Quit D2R. The grades print and are saved in `logs/`.

Passed on 2026-12-29: E1, E2, E8, N1. Passed on 2026-12-30: E4, E6 (one exit), E8, N2, C1, and E9 (the Blood Moor cave led to the Mausoleum in Normal and, a day later, in Hell). Passed later that day in Hell: E3, H1, N1 and both Burial Grounds doors. Still unplayed: E5, E7 and N3 (Ancient Kaa is in the long middle stretch of the Bloody Foothills, away from both ends). Play those in one Hell game with **Veteran** (`starter-saves/Veteran.d2s`: level 80, 5,000 life, Whirlwind, Berserk and a very strong Hand Axe, made by `save-stats.mjs`); a level 2 Explorer dies fast in Hell.

The same watcher feeds the tracker page while you play: `node scripts/tracker-link.mjs [mod] [--site]`, then open the
tracker with `&live=1` at the end of its address. Checked by `scripts/verify-tracker-link.mjs`.

## Dungeons in another act: tried, does not work
Tested on 2026-12-30 in its own mod (seed 228): a dungeon moved to another act by giving all its floors that act in levels.txt `Act`, plus a free `OffsetX`/`OffsetY` on that act's map, with `Vis` linked both ways.

- Try 1, dungeons placed below every vanilla level: crash on clicking the Cold Plains cave (Halls of the Dead behind it).
- Try 2, dungeons placed inside the vanilla map: the same crash, with the same call stack.
- Try 3, same mod, but Lut Gholein and Kurast visited first in the same game: the player got into Halls of the Dead level 1, the Act II tomb's map and HD files loaded, and 0.75 s later D2R crashed in another place.

The dumps are in `%LOCALAPPDATA%\Temp\BlizzardError`. Tries 1 and 2: `Unrecoverable internal error` at D2R.exe+0x37AB79 (build 95032), with a position inside the moved dungeon that is right for each try's offset, so where it stands on the map is not the cause. Try 3: a read of address 0 at D2R.exe+0x2F5748. Two separate faults, then, the first one gone once the dungeon's own act had been visited. What either function was doing is not known.

The likely reason, read from classic source and not proven in D2R: the game works out a level's act from its Id (`DRLG_GetActNoFromLevelId`), not from the `Act` column, so it looks for the dungeon on the wrong act's map.

## Dungeons from other acts session
For the "Across acts" option (`src/lib/randomizer/dungeon-guests.ts`), on seed 1440. Every level keeps its Id and act, and the contents trade places: tiles, maze, rooms, monsters, light and name.

1. Build: `node scripts/open-acts-spike/build-world-test.mjs "<D2R>/mods" --guests`, copy both saves in `mods/d2rr_guests_test/starter-saves/` to `Saved Games/Diablo II Resurrected/mods/d2rr_guests_test/`, and `node scripts/open-acts-spike/build-observe.mjs`.
2. `powershell -ExecutionPolicy Bypass -File scripts\open-acts-spike\run-session.ps1 -Guests` starts the watcher and the game.
3. Load **Explorer** in Normal, go in each door and walk back out. Start with G1, before visiting any other act:

| Check | Waypoint | Door | Inside |
|---|---|---|---|
| G1 | Cold Plains | the cave | Stony Tomb; go in twice, and once out by town portal and back |
| G5 | Black Marsh | the hole or the tower | Swampy Pit, two floors; the other door is the Den of Evil |
| G4 | Stony Field | the passage's cave | Disused Reliquary, one room |
| G2 | Lost City | the tomb | the Hole, two floors |
| G3, G6 | Kurast Bazaar | both temples | Arachnid Lair and the Mausoleum |
| G3 | Crystalline Passage | the side cave | the Crypt |

4. By eye (V1): walls and light, automap, area name, sound. Press G once inside a dungeon for the old graphics.
5. Quit D2R. The grades print and are saved in `logs/`.

If G1 crashes, the whole idea is out. If only one kind of dungeon does, take that kind out of `GUESTS`.

Played on 2026-12-30: **G1 passed** (in three times, out twice by the door and once by town portal, in a fresh game with no other act visited), so contents can be swapped across acts. G5 half: in and out of the Swampy Pit's first floor three times, stairs not taken. G2, G3, G4 and G6 not played yet, so second floors, fixed-map temples, mazes moved to a free map square and Act V places are unproven in game.

The option was wired into the generator on 2026-12-30 (v0.377), after G1 and before the rest. Play the rest before it goes live. This test mod has only the swap: enemy levels that match the door, and the spellcasters replaced in Normal, are only in mods built by the site.
