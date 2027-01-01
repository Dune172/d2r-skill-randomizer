# Open Acts: handoff notes

For the next agent, on any PC. This branch is a work in progress: **nothing here is wired into the generator yet** (no route, ZIP or UI changes), so merging it changes nothing for players. The approved design is in [PLAN.md](PLAN.md). Everything below is what that plan doesn't say: what's been proven, what's pending, how to set up, and the rules the user gave.

## Goal
A generator option where **Acts I–III are open from the start** and the **key items that unlock act bosses are shuffled across all three acts**, like OOTR's dungeon order. Players work out which act to visit next.
- **Gates:**
  - Tristram needs the Key to the Cairn Stones (the Inifuss scroll, decoded by Akara).
  - Duriel needs the Horadric Staff (Cube + Staff of Kings + Viper amulet).
  - Mephisto needs Khalim's Will (Cube + Flail + Heart + Eye + Brain).
- **User's choices:**
  - The Cube is shuffled unless "start with cube" is on.
  - Key items can sit on quest objects *and* bosses.
  - Hints are **vague**: "somewhere in Act N" only.

## Rules from the user
- **Keep in-game testing to a minimum.** Prove everything you can offline. Batch the rest into one short session in the test-only arena mod, graded from memory by the watcher, not from screenshots.
- **Computer use is allowed but optional.** Ask for access when the user is at the PC; a prompt that arrives while they're away gets auto-denied.
  - The app name **"Diablo II Resurrected" resolves to the launcher**, not the game. Ask for **`D2R.exe`**, which only resolves while D2R is running: start it with `-mod ... -txt` first, then request access.
  - **Start it windowed** with `scripts/open-acts-spike/launch-d2r.ps1`. In exclusive fullscreen Windows reports no foreground window and the game ignores computer-use input. D2R keeps a `Settings.json` per mod save folder, so every new mod starts fullscreen; the script sets `"Window Mode": 0` there first.
  - In windowed mode the top ~130 px of the screen is the title bar: clicks there do nothing in game. Walk toward far targets in steps.
  - Only one session on the PC can hold computer control. If another holds it, ask the user rather than retrying.
- Commit, push or open PRs only when asked.

## Status
| Piece | State |
|---|---|
| Act tabs via data files | **Impossible** (proven in game, see below) |
| Starter save with act flags set (Normal) | **Works in game** (user tested 2026-09-29) |
| `src/lib/randomizer/open-acts/` (`pool`, `fill`, `starter-save`, `hints`) | Written. `scripts/verify-open-acts-fill.mjs` passes on 5000 seeds × 4 option combos. Not wired anywhere. |
| Arena test mod, test saves, memory watcher, grader | Built. Pipeline tested end to end, **session not yet played** |
| Watcher on D2R 3.3 (3.3.93847) | **Fixed 2026-10-26**, see below. Not yet committed |
| Launcher shortcut (L1) | **Blocked by Smart App Control** on a Windows 11 PC (2026-10-26): "blocked an app with a dangerous file extension". Decision gate L1 applies |
| Template characters (16: 8 classes × with/without Cube) | **Made 2026-10-26** in `data/starter-saves/` (built by `build-templates.mjs`); all 16 pass `patchStarterSave` |
| Generator wiring, ZIP, UI, changelog | **Built 2026-10-26** with toggles (see Next steps 4); verified offline and on generated ZIPs, not yet played |

### Next steps, in order
1. **Run the in-game session** (see "Testing" below). Grades S1, S2, D1–D3, H1–H4, R1–R4, Q1, L1, L2.
   - **In-town checks done 2026-10-26** (D2R 3.3.93847). The user wants in-game testing kept to simple checks inside towns, so nothing outside town was played.
     - S1 PASS: Spiketest loads at level 1 and its Normal waypoint panel shows tabs I–III.
     - S2: Nmtest in Nightmare ("Difficulty: Nightmare" on screen) shows tabs I–III, and waypoint travel to Lut Gholein and Kurast Docks works. The grader's monster-level half was not run (it needs leaving town).
     - Q1 PASS: after Akara gives Den of Evil, its quest-log text ends "HINT: Khalim's Eye is somewhere in Act I." Akara's shop opens and lists normally.
     - L1 FAIL: Smart App Control blocked the shortcut, so Lnktest was copied by hand (the grader's PASS only checks that the file exists). L2 PASS: Lnktest loads.
     - Arena run (played by the user, same day): **D1–D3 PASS** (Eye, Brain and Leg dropped on all 11 kills and were picked up), **H1 PASS** (Staff of Kings from an outdoor chest; later chests gave normal loot once it was held, as designed). H2–H4 and R1–R4 were not played; the user judged the mechanism proven and chose to skip them.
     - The arena mod triggered a "data version mismatch" prompt on launch (Continue works) because it shipped no `DataVersionBuild.txt`. Since 2026-11-11 `build-arena.mjs` stamps it from `data/dataversionbuild.txt`, as generated mods do. The prompt only warns: on 3.3 and on 3.4.95032 the mod's tables still loaded after Continue (on 3.4 a Cold Plains kill dropped Wirt's Leg, which only the arena monstats.txt adds).
2. **Apply the decision gates in PLAN.md Phase 0:**
   - Boss drops fail (D1–D3) → set `bossLocations: false`. The fill already supports it, and Tristram stays as the gate.
   - Nightmare tabs fail (S2) → raise with the user.
   - Launcher flagged (L1) → no auto-copy; ship a README instead.
3. **Phase 1 (done 2026-10-26):** `scripts/open-acts-spike/build-templates.mjs` builds `d2rr_tpl` and `d2rr_tpl_cube` (vanilla data, `StartSkill` cleared; the Cube added as `applyHoradricCube` does). One level-1 character per class was made in each (Reign of the Warlock, softcore) and saved as `data/starter-saves/<class>[-cube].d2s`, lowercase class names (`amazon.d2s`, `amazon-cube.d2s`, …). All are v105, level 1, no skill points, valid checksums; each Cube save is 17 bytes larger. Character names in the templates are the class names; `patchStarterSave` replaces them.
   - Driving character creation with computer use: an always-on-top Claude panel covers the right third of the screen (where **Create New** sits) and is masked out of screenshots. Sliding the D2R window 460 px left with `SetWindowPos` uncovered it.
4. **Phase 2 wiring (built 2026-10-26, not yet played in game):**
   - **Options** (`open-acts/options.ts`, shared by the form, share links and both routes): `shuffle` (quest items), `bosses`, `hints`, `spoiler` (the last three only with the shuffle; default on) and `acts` = `[]`, `[2]` or `[2, 3]` (Act III requires Act II; the user chose II/III only, not IV/V). Share params `shuffleQuests=1`, `questBosses=0`, `questHints=0`, `questSpoiler=0`, `openActs=2,3`. Off = cache key and ZIP unchanged; on appends `:open-acts-v1:<flags>:a<acts>` after `makeCacheKey`. Disabled for challenges and Forgotten Arts (Class Builder support added in Phase 3).
   - **Closed acts:** `canReach` in `pool.ts` gives Act III locations the Duriel gate when Act III starts closed, so "shuffle only" works with any new character. `verify-open-acts-fill.mjs` covers 12 combinations.
   - **Generation:** `generate.ts` runs the shuffle after enemy shuffle (step 11c2) and `apply.ts` writes objects.txt handlers and boss TC wrappers (arena pattern, `Picks -2`, real TCs only). At ZIP time it builds quests.json (hints, or `neutralStrings` when hints are off), `quest-shuffle.json`, and the starter saves (all eight classes, or the race class; `-cube` templates with start-with-cube), patched with this seed's StartSkill slot and only the chosen acts' flags.
   - **Install:** no auto-copy launcher (Smart App Control blocked it). Saves ship in `<mod>/starter-saves/` with a README; the site's install steps show the folder (`<mod>[raceclass]_openacts`).
   - **UI:** an "Open Acts" section in `RandomizerForm.tsx` (checkboxes plus II/III pills); changelog v0.336.
   - **Checks:** `node scripts/verify-open-acts.mjs [url] [seed]` against a dev server (off vs three settings: only expected files change, monstats/superuniques only on boss rows, TC append-only, hints/spoiler/saves/savepath right). `verify-cached-download.mjs` now loads the real options module; its other failures (`withBuildSegment`, `getActiveMutations`, `isMutationActiveForWeek` mocks) predate this work.
   - **Generated seed in game (2026-10-26, in town only):** seed 20261026 (shuffle on, Acts II/III), installed as a player would. All 8 starters list and load with no data-version prompt; the Barbarian has 1 point in the seed's StartSkill (Ice Bolt, skill row 127, read from memory with `d2rr-ap probe`); the waypoint panel shows tabs I–III with Lut Gholein and Kurast Docks active; after Akara, the Den of Evil line shows the summary and every act matches `quest-shuffle.json`.
     - The first summary used line breaks and ran long: the quest log ignores `\n` (a blank line showed as `*`) and text past ~175 characters runs under the Play Quest Dialogue button. Hints are now single lines under `HINT_MAX_LENGTH` (175), checked by `verify-open-acts-fill.mjs`, and the fixed line was confirmed in game.
     - The ZIP cache is on disk and keyed by options, so a change to Open Acts output needs a new `:open-acts-vN` tag in `openActsCacheSegment` once v1 ZIPs exist in production (dev caches can be cleared by hand).
   - `/guide/install` has an "Open Acts: installing the starter characters" section. `npm run build` passes.
   - **Own characters on acts-open seeds:** the shuffle assumes the opened acts, so a character made in game (only Act I open) can't finish 66–85% of shuffled acts-open seeds (Cube/Staff in Act III). The form, install steps, README and `/guide/install` now tell players to use a starter; "shuffle only" with no acts is the mode for own characters.
   - **Race Mode:** the spoiler defaults to off (`defaultSpoiler`); share links write `questSpoiler` only when it differs from the mode's default.
5. **Phase 3 (built 2026-10-29, Acts IV/V and hardcore not yet checked in game):**
   - **Acts IV and V:** `acts` is now a ladder `[2]` … `[2, 3, 4, 5]` (`actLadder`, `toggleActLadder`; picking an act opens the ones before it). Save flags (D2MOO `Quests.h` numbering): Act IV = word 23 (`A3COMPLETED`); Act V = words 26 (`A4Q2`, Terror's End) **and** 28 (`A4COMPLETED`); waypoint bits 27 (Pandemonium Fortress) and 30 (Harrogath). The shuffle ignores IV/V (no pool items there).
     - **Tested in town 2026-10-29 (D2R 3.3.93847):** Act IV tab shows and travel to the Pandemonium Fortress works. Word 31 (the D2CE "traveled to Act V" guess; really `A2Q8`) or word 28 alone leave the Act V tab hidden; 26 + 28 show it in the quest log and waypoint panel, and travel to Harrogath works. Side effect: the Act IV quest log shows Terror's End as "You completed this quest in a previous game" (the form says so).
   - **Hardcore starters:** status byte 20 bit 2 (0x04), per the d2rr-toolkit v105 spec. Templates have status 0. **Tested 2026-10-29:** the character list shows the starters with red names and the hardcore badge.
   - **Starter names:** `starterName()` in options.ts. Empty → class names. One starter (Race Mode) → the name as typed. Several → name + class tag (`-Ama`, `-Sorc`, `-Necro`, `-Pala`, `-Barb`, `-Druid`, `-Sin`, `-Lock`; no separator when the name already has one; the name is shortened to fit 15). The file name matches the name in the save.
   - **Params/cache:** `starterHc=1`, `starterName=<name>`; the cache segment adds `:hc` and `:n<name>` only when set, so v1 keys from before are unchanged.
   - **Class Builder:** Open Acts now travels in `ModOptions` (`mod-options.ts`: body, download query, share link) and both routes allow it for builds. `BuildOptionsPanel` and the seed form share `src/components/OpenActsFields.tsx`.
   - **Preset:** "Open Acts" (casual: shuffle with hints, bosses and spoiler, Acts II–III, 1.5× XP in Normal).
   - **Tracking:** `src/lib/feature-stats.ts` writes daily counts to `feature-stats.json` in the state dir, one per successful `/api/randomize` (cache hits included): `generate` for every request plus `open-acts`, `open-acts:shuffle`, `:acts-to-N`, `:hardcore`, `:custom-name`, `:race`, `:class-builder`, `:no-bosses`, `:no-hints`, `:spoiler`. Read them at `/api/stats` → `features.totals`.
   - **FAQ:** "What is Open Acts?" entry. Guide and changelog v0.336 updated.
   - **Checks:** `verify-open-acts-fill.mjs` (128 act/hardcore variants of the templates, option ladder/names/keys/links), `verify-open-acts.mjs` (adds an Acts II–V, hardcore, named variant), `verify-class-build-download.mjs` (Open Acts on a build). All pass; `npm run build` passes.
   - **Test install on this PC:** seed 20261029 (Acts II–V, hardcore, name Hctest, no shuffle) in `<D2R>\mods\seed20261029`, with Hctest-Sorc and Hctest-Barb in `Saved Games\...\mods\seed20261029_openacts`. Launch: `launch-d2r.ps1 -Mod seed20261029 -SavePath seed20261029_openacts`.
   - **Still to do:** play a generated seed past town (Tristram → Duriel → Mephisto) following the hints; H2–H4 were never played. Seed 20261026 (shuffle, Acts II/III) is installed on this PC with fresh starters: scroll in the Maggot Lair, Cube on Wirt's body, Heart on Duriel.
6. **Pool 2 and Archipelago (built 2026-12, live 2027-01-01 00:00 Pacific; not yet played):**
   - **Pool versions** (`pool.ts` `POOL_VERSIONS`, `since` on items and spots). Pool 1 is the original 9 items and 17 spots. Pool 2 adds the Amulet of the Viper (`vip`, a key, Act II object spots only, handler 24), the Gidbinn (`g33`, filler, boss drops only), the Viper altar and the Gidbinn altar (the altar only with bosses) as object spots, and 12 boss spots (Corpsefire, Bishibosh, Rakanishu, Treehead, the Countess, Bloodwitch, Fangskin, Beetleburst, Coldworm, Fire Eye, Endugu, Stormtree). With the Amulet moved, Duriel's gate needs it.
     - **LocationId and ItemCode strings are a contract** (Archipelago rooms send them back): add, never rename.
     - **Launch gate:** `QUEST_SHUFFLE_LAUNCH` in `options.ts`. `withLaunchedPool` gives Generate-page seeds pool 2 from that instant (both routes), and the cache segment becomes `:open-acts-v2:`, so links made before reshuffle (Andrew's choice). Challenges never pass through it: challenge 18 (Krampusnacht) keeps pool 1 for good. The changelog entry (v0.371, first written as v0.359) has the same `publishAt`; keep it at the top of the list, since the page shows entries in file order. (Pool 3, below, took over this launch.)
   - **Research (D2MOO, 2026-12):**
     - **Gidbinn:** `ACT3Q3_Callback04_ItemPickedUp` checks only `bNotIntro` and the item code, and Ormus (message 587) checks that the player holds `g33` and `CUSTOM1`. So a Gidbinn from a boss TC should finish Blade of the Old Religion. The decoy altar's handler is swapped away, so the vanilla source goes.
     - **Viper altar** (`OperateFunction24_TaintedSunAltar`): object-agnostic. It drops `vip`, ends the eclipse and completes Tainted Sun for a player in Act II; it needs the host to have an operating animation. Hence Act II object spots only.
     - **Cairn Stones** (`OperateFunction09_Monolith`): inert once REWARDGRANTED or REWARDPENDING is set, or when `fState >= 6`. The Tristram portal comes from `InitFunction06_CairnStone`'s timer (`ACT1Q4_OpenPortalToTristram`), which is not gated on the reward flags or the scroll. The Inifuss handler (12) gives the scroll only with `fState < 6`, no reward flag, and no scroll held.
     - **Skipped:** Khalim's Flail and the Jade Figurine are dropped in code (`ACT3Q5_Callback08_MonsterKilled`, A3Q4), so a moved copy would be a second source. Same for the Book of Skill (since v0.380 its quest moves instead, see pool 3 below) and the Potion of Life. (This said the Horadric Scroll too, which was wrong: a chest gives it. Pool 3 moves it, and takes the second Figurine as harmless.)
   - **Found while doing this (pre-existing, not yet seen in game):**
     - **Starters with Cain rescued** (`rescueCain`, every Generate-page starter): the Inifuss handler refuses the scroll and the stones are inert, so Tristram depends on the portal timer opening it in every game, as the base game does after the quest. **Confirmed in game (Andrew, 2026-12-29): the portal is open.** So the Scroll gates nothing in these seeds, and pool 3 leaves it out.
     - **Shuffle with every act closed** (the FAQ's "own character" mode): entering Lut Gholein closes Cain's quest in that game (`fState >= 6` per D2MOO), and the Inifuss handler then refuses the scroll. A Scroll placed outside Act I may never be given, which strands Tristram (Wirt's body, Griswold) and any key there; with bosses on the fill puts a staff part in Tristram. Save and Exit in the Rogue Encampment may reopen the quest (DESIGN_NOTES, Archipelago), but a character saved in Act II starts in Lut Gholein. **Decided (Andrew, 2026-12-06): pinned.** From pool 2, with every act closed the Scroll stays on the Tree of Inifuss (`scrollPinned` in `fill.ts`, enforced by `validatePlacement`, ported to `quest_shuffle.py`). Pool 1 keeps the risk until the launch, so its seeds and challenge 18 stay as they were.
   - **Archipelago:** the world fills with its own port (`apworld/d2rr/quest_shuffle.py` over tables generated from `pool.ts` by `scripts/gen-ap-quest-tables.mjs`) and sends the placement in `mod_options.questShuffle`; `/api/archipelago/mod` checks it with `validatePlacement` and builds exactly those spots. The option needs a goal of Mephisto or later and open acts, because the AP starter then begins with Cain rescued (for the reason above). `scripts/verify-ap-quest-shuffle.mjs` checks the Python fill against `validatePlacement` in CI.

7. **Pool 3 (built 2026-12-29; replaces pool 2 for the 2027-01-01 launch; Palace and Moldy Tome not yet played):**
   - **Real gates** (`gateOf` in `pool.ts`): Tristram is free when Act II starts open, and the Scroll of Inifuss is then out of the pool. The Summoner and Fire Eye sit behind the Palace, which opens with the Amulet (Tainted Sun, then Drognan; D2MOO `A2Q4.cpp`).
   - **Varied chains** (`rollShape` in `fill.ts`): each gated place rolls whether it holds a needed item: Palace 60%, Duriel 60%. With bosses and Acts II–III open, about 26% of seeds run Amulet → Palace → Duriel, 58% have one gate and 15% have none. With bosses off nothing is gated there.
   - **Tristram must be open (Andrew, 2026-12-29).** Leaving Act I before freeing Cain closes his quest, and the Scroll and the stones then do nothing. So a needed item lies in Tristram only when Act II starts open, where the starter has Cain rescued. With every act closed nothing needed is there (`tristramSafe` in `fill.ts`, part of `beatable`), and the Scroll of Inifuss, still pinned to its tree, no longer counts as needed. A hand-made character in an open-acts seed can get stuck; the form, FAQ and install guide say so.
   - **Act III always holds a needed item when it starts open** (`interestingV3`). A Staff behind the Palace counts as moved; before that, Cube-start seeds left Act III empty 61% of the time.
   - **The Council gives a free Cube:** after the Flail, its next kill drops a Cube for a player in Act III without one (`A3Q5.cpp:754-773`). So with Act III open the Cube is never put behind a gate.
   - **New items:** the Horadric Scroll (`tr1`, handler 40, object spots) and the Jade Figurine (`j34`, boss drops), both fillers.
   - **New spots:** `scroll-chest` (Radament's Lair), `tower-tome` (Stony Field), `bone-ash`, `smith`. The Moldy Tome's InitFn 4 puts it in SPECIAL1 once the Forgotten Tower quest is done, where no handler accepts it, so its InitFn is cleared.
   - **Empty spots and locked spots (v0.380):** every object spot without a pool item runs OperateFn 19 (armor stand), which always drops one piece of armor. Spots that aren't chests also lose their InitFn unless they hold their own item (`clearsInit` in `fill.ts`): per D2MOO the Malus (15), Lam Esen's Tome (23) and the Gidbinn altar (25) come up used, and unclickable, once their own quest is rewarded. Placements are unchanged. Not yet seen in game.
   - **Book of Skill (v0.380, `open-acts/book.ts`, not yet seen in game):** the code drops it for whoever carries Radament's quest, and nobody can pick one up before that kill, so the quest moves instead: one named monster gets a monstats row with `BaseId` radament, and Radament's own row takes `unraveler1`. It needs bosses on and pool 3, sits on a boss spot without a quest item, and is no pool item, so pools, Archipelago and placements are unchanged. Only families whose walk stays near their own pace under Radament's animation can carry it (`CARRIERS`).
   - **Hints:** Cain gives the counts per act without names. The quest log still names an item's act once its quest starts.
   - **Pools 1 and 2 are frozen:** `verify-open-acts-fill.mjs` hashes their output (spots, handlers, hints, tables) and fails on any change.
   - **To check in game:** seed 1104 with Cube start and Acts II–III open has the Amulet in Radament's Lair and Khalim's Heart in the Moldy Tome. If the Palace stays shut after Drognan, pin the Amulet to its altar; if the tome gives nothing, drop that spot. Both need a new pool version once pool 3 has launched.
   - **Test before the launch:** the Generate page only uses pool 3 from the launch date. Preload a script that shifts `Date` with `NODE_OPTIONS=--require`, and in a worktree run `next dev --webpack` (Turbopack can't see the main checkout's `node_modules`).

## Proven in game (D2R 3.x, save v105)
- **Data edits cannot open act tabs.** Spike variants A–C, 2026-09-29:
  - levels.txt `Waypoint=0` on a town marks it activated, but the Act II/III tabs stay hidden.
  - actinfo.txt entries display the *lowest-id level holding that waypoint index*. So a shared index 0 always shows "Rogue Encampment".
  - Giving Lut Gholein index 0 does let it be listed and warped to from the Act I tab, but its act and quest tabs stay locked.
- **Why:** tabs are gated on the `A1COMPLETED`/`A2COMPLETED` quest flags, which only Warriv and Meshif set, and only after the Andariel/Duriel rewards (D2MOO `Quests.cpp`, `SUnitNpc.cpp`).
- **A patched save works (variant D):** quest words 7 and 15 = `0x2001`, town waypoint bits 9 and 18, recomputed checksum. It loads, the Act II/III waypoint and quest-log tabs show, and Atma gives Radament.
  - Act III NPCs give nothing at first. That's vanilla: Act III quests start on entering areas.
  - After play, the game rewrites `0x2001` as `0x0001`.
- **Never tested in game:** objects.txt handler swaps, quest items from treasure classes, Nightmare tabs, the generated per-seed starter (`Spiketest`), the launcher shortcut. The arena session covers all of these.
- **From D2MOO** (all to be confirmed by the session):
  - Quest object handlers don't check act or level, and they re-drop when the player lacks the item.
  - The Inifuss handler (12) forces the OPERATING animation, and the Malus (objects.txt `Mode1=0`) has none.
  - The Viper altar (24) only completes Tainted Sun while the player is in Act II, so it stays fixed: Tainted Sun opens the Palace → Summoner → Canyon → Duriel.
  - Meshif's act change force-completes A2Q2 and deletes the Staff/Viper when `A2COMPLETED` is unset; pre-setting it avoids that.
  - Quest misc items have `spawnable=0`. Test D1 vs D2 tells whether that blocks TC drops.

## Save format (.d2s v105)
- **Header:**
  - magic `aa55aa55` at 0, version 105 at 4, file size at 8, checksum at 12
  - status at 20 (bit 2 = hardcore), **progression at 21** (5 = Normal finished, Nightmare selectable)
  - class at 24 (0 Ama, 1 Sor, 2 Nec, 3 Pal, 4 Bar, 5 Dru, 6 Asn, 7 War), level at 27, name at 299 (16 bytes, only stored there)
- **Checksum:** zero bytes 12..15, then `sum = rotl1(sum) + byte` over the file.
- **Quests:** `Woo!` at 403, a 10-byte header, then 3 difficulties × 48 uint16 words. Word 7 = traveled to Act II, 15 = to Act III, 23 = to Act IV, 26 (Terror's End) + 28 (Act IV completed) = Act V; all tested in game.
- **Waypoints:** `WS` at 701, an 8-byte header, then 3 × 24 bytes, each starting `02 01`, then the bitfield (bit n → byte 2 + n/8). Bit 9 = Lut Gholein, 18 = Kurast Docks, 27 = Pandemonium Fortress, 30 = Harrogath.
- **Skills:** the `if` marker after `gf`, then 30 bytes of hard points for the class's 30 skills.rows, in row order.
  - Class blocks start at rows 6/36/66/96/126/221/251/373 (ama sor nec pal bar dru ass war). Use `startSkillSlot()`.
- **Patching:** `patchStarterSave()` sets the act flags and town waypoints in **all three difficulties**, otherwise a Nightmare key could sit in a locked act. It leaves progression alone. It reproduces the in-game-tested `Spiketest` byte for byte, apart from those Nightmare/Hell additions.

## Design decisions made after PLAN.md
- **Two-step chain is built, not sampled** (pools 1 and 2; pool 3 rolls its chains). With bosses on, the fill pre-places a staff part (Staff of Kings, or the Cube if shuffled) in Tristram and a Khalim organ on Duriel. Every seed then has an order: find the scroll → Tristram → Duriel → Mephisto.
  - Rejection sampling for depth 2 needed up to 432 tries; building it takes 1–7.
- **The Inifuss scroll is object-only.** Akara decodes it only if the handler set the quest step, so it never comes from a treasure class.
- **Fillers fill object slots only:** Malus, Lam Esen's Tome, Wirt's Leg.
  - From pool 3 a vacant host gets handler 19 (one piece of armor). In pools 1 and 2:
  - A vacant chest host gets handler 4 (plain chest).
  - A vacant non-chest host gets a filler handler. A duplicate source is harmless.
- **Malus host whitelist:** handlers 21/39/41/57/58/59 only (from `Mode1=0` in objects.txt).
- **Hints replace vanilla lines** that name vanilla spots: `qstsa1q41`, `qstsa2q22`, `qstsa3q21`, `qstsa3q22`, `qstsa3q24`.
  - Because the Khalim quest appears late, Cain's Act I–III gossip (vo.json `CainGossip*`, `CainAct2Gossip*`, `CainAct3Gossip*`) names every key item's act and counts them per act. The Den of Evil line (`qstsa1q11`) used to carry this summary and is vanilla again.
  - Every locale gets the English hint.
  - NPC subtitles that named vanilla spots (Akara/Kashya on the Scroll, Charsi/Cain on the Malus, Cain on the Black Book) are rewritten in vo.json (data/local/strings, extracted from D2R 3.4.95032 with scripts/extract-casc.ps1) to the shuffled act; the voices stay vanilla, so the quest log no longer warns. The filler quests' lines (Malus `qstsa1q31`, Lam Esen `qstsa3q11`) get act hints too.
- **Sub-RNG** `createRNG(seed ^ 0x4F504E41)`, so existing seeds don't change.

## Testing
All tooling is in [`scripts/open-acts-spike/`](../../scripts/open-acts-spike/README.md); its README has the 5-minute session checklist.
- **Offline (any PC):** `node scripts/verify-open-acts-fill.mjs 5000`. It compiles the module with tsc into a temp dir and checks the shuffle, the patcher (against `scripts/open-acts-spike/saves/` fixtures) and the hints (against `data/local/strings/quests.json`).
- **Arena mod:** `node scripts/open-acts-spike/build-arena.mjs . data/local/strings/quests.json "C:/Program Files (x86)/Diablo II Resurrected/mods"`.
  - Monsters: 1 HP, no damage. Every kill drops Khalim's Eye, Khalim's Brain (made spawnable) and Wirt's Leg.
  - Only the monstats.txt damage columns are zeroed. Damage from unique and champion enchantments (fire, lightning, cold) doesn't come from those columns. That probably explains why a level 2 Barbarian died to a Cold Plains unique pack on 2026-11-11 (not confirmed).
  - Stand-in hosts: outdoor chests → Staff of Kings; large chests (`Mode1=0`) → Heart; rogue corpses → Inifuss scroll.
  - Real hosts: Malus → Cube, tree → Lam Esen's Tome, Wirt's body → Horadric Scroll, Griswold → Flail.
  - The Den of Evil hint is included. Savepath is `d2rr_openacts_test`.
- **Test characters** (fixtures in `saves/`): copy `Spiketest`, `Nmtest` and `Arena` into `%USERPROFILE%\Saved Games\Diablo II Resurrected\mods\d2rr_openacts_test\`.
  - Put `Lnktest.d2s` in `<D2R>\mods\d2rr_openacts_arena\starter-saves\`, where the launcher installs it from.
  - Regenerate them with `make-nm-save.mjs` / `make-arena-save.mjs` from `ssssssssssss.d2s` (a played test Barbarian).
- **Launcher test:** `node scripts/open-acts-spike/make-test-lnk.mjs "<out>.lnk" d2rr_openacts_arena d2rr_openacts_test Lnktest`.
  - Zip the shortcut, then mark the zip as downloaded so SmartScreen and Defender treat it like a real download: `Set-Content <zip> -Stream Zone.Identifier -Value "[ZoneTransfer]``r``nZoneId=3"`. Extract it in Explorer.
- **Watcher:** `node scripts/open-acts-spike/build-observe.mjs` builds `bin/observe.exe`. It needs Go and pulls the vendored, patched d2go from `origin/claude/archipelago-branch-cleanup-34def9`.
  - `observe.exe` alone prints a snapshot. With `-watch log.jsonl` it logs events until D2R exits (attaching takes about 10 s).
  - `run-session.ps1` runs the watcher, then `check-arena.mjs`, and prints PASS/FAIL/NOT RUN per test.
  - d2go object ids equal objects.txt `*ID`. Item names are CamelCase (`KhalimsEye`).
  - **D2R 3.3 broke d2go** (2026-10-26): the watcher saw no character. Fixed by new patches in the Archipelago branch's `scripts/patch-d2go.mjs` (state offset, stash units, inventory panic, UI/waypoint offsets per build; details in that branch's `docs/archipelago/DESIGN_NOTES.md`) and by `observe/names.go`, which names items from `data/txt` because d2go's item table predates 3.3. `build-observe.mjs` prefers a local `../archipelago-branch-cleanup-34def9` worktree, so **the fixes only apply where that worktree has them** until they are committed and pushed.

## Setting up a PC
- **Required:** Windows, D2R at `C:\Program Files (x86)\Diablo II Resurrected` (the launcher and test scripts assume it), Node 22+, Go 1.22+, git, and `gh` (logged in for PRs).
- **Dependencies:** `npm ci` in the main checkout. Worktrees under `.claude/worktrees` have no `node_modules` and resolve the main checkout's.
  - On 2026-10-26 the shared install was stale (next 16.2.12, sharp 0.35.3, adm-zip 0.6.0 vs the lockfile's 16.3.8 / 0.35.5 / 0.6.1). Run `npm ls --depth=0` after pulling dependency changes.
  - **Never run `next build` in a worktree:** it once emptied the shared `node_modules/sharp`. Verify with `npx tsc --noEmit` and the dev server instead.
- **Dev server:** `.claude/launch.json` has `d2rr-dev` (`npm run dev`, port 3000). The `verify-*.mjs` scripts expect `localhost:3000`.
  - Manual `/api/randomize` test links need `&raceMode=0`, or seeds come out as Race Mode Prayer filler.
- **Game files:** `scripts/extract-casc.ps1` reads D2R's CASC storage through D2RMM's `CascLib.dll`. Its path is a parameter; the default is this user's D2RMM install.
  - Example: `-Files "data:data\local\lng\strings\quests.json" -OutRoot <dir>`. The vanilla `quests.json` is already committed under `data/local/strings/`.
