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
6. Save and exit, load Explorer in **Hell**, enter one door again and kill Pindleskin in the Cold Plains (E9, H1).
7. Quit D2R. The grades print and are saved in `logs/`.

E1, E2, E8 and N1 passed on 2026-12-29. Still unplayed, and the shortest useful run now: E3, E4, E5, E6, E7, N2, N3, C1, then E9 and H1.
