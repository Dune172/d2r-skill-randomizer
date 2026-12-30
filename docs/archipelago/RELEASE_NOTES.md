**Preview, for D2R 3.4.95032.** Generating a multiworld, connecting to a room, and
checks and items in both directions work. They were checked in a real room outside
town, together with traps, DeathLink and the goal. A complete game played from start to
goal has not been finished yet, so treat a run as a test and tell us how it went.

## Files

| File | What it is |
|---|---|
| `d2rr.apworld` | The world. Double-click it, or use *Install APWorld* in the Archipelago Launcher. |
| `d2rr-ap.exe` | The companion app. It fetches your slot's mod, installs it, starts the game and talks to the room. |
| `D2R Randomizer.yaml` | An options template. Or build one at https://d2rrandomizer.com/archipelago |
| `SHA256SUMS.txt` | Checksums of the above. |

The same files are always on https://d2rrandomizer.com/archipelago, which is the easiest
place to get them. Use the apworld and the app from the **same** place: a mismatched pair
is refused when the app connects, with a message saying so.

## Requirements

- Diablo II: Resurrected, played offline. The mod cannot be used on Battle.net, and the
  app refuses to act while the game is online.
- Archipelago 0.6.7 or newer.
- Windows.

## Playing

1. Install the apworld and make your player file (the page above has a builder).
2. Once the room is up, close Diablo II and double-click `d2rr-ap.exe`. Type the room's
   address, your name and the room's password, if it has one.
3. The app downloads and installs your slot's mod, makes your character (Acts II and III
   already open, the Open Acts option) and starts the game. Choose **Offline** and load
   that character.
4. Keep the app open while you play. Points arrive by themselves, and what you receive
   and send appears in the game beside the chat.

**0.12.0:** With Open Acts (the default), your character now begins with Cain rescued, so
Tristram is always open. Before, taking a waypoint out of Act I first could shut it.

`quest_item_shuffle` follows the game's real gates, and rooms no longer all run the
same chain. Tristram is open from the start, as your character begins with Cain rescued, so the
Scroll of Inifuss is out of the shuffle. The Summoner and Fire Eye count as behind the Palace,
which the Amulet of the Viper opens. The Horadric Scroll moves too and, with bosses, a Jade
Figurine drops. New spots: the Horadric Scroll's chest in Radament's Lair, the Moldy Tome in the
Stony Field, Bone Ash and the Smith. Cain now says how many of the items you need are in each
act, not which ones. An Act III that starts open always holds an item you need. Rooms already
running do not change.

**0.11.0:** New experimental option `quest_item_shuffle`: the Horadric Cube (unless you
start with it), the Staff of Kings, the Amulet of the Viper, the Scroll of Inifuss, Khalim's
Eye, Brain and Heart, the Horadric Malus, Lam Esen's Tome, Wirt's Leg and (with bosses) the
Gidbinn move to other spots across Acts I to III of your own game. They never go to other
players; the logic knows every spot, your quest log names each item's act, and the spoiler
log lists them. `objects` uses chests, altars and quest objects; `objects_and_bosses` adds
20 named monsters' drops. It needs a goal of Mephisto or later and Open Acts, and your
character starts with Cain rescued. The full list of spots is in `CHECKS.md` in the
repository. Checked in generated multiworlds and mods, not yet played in a room. Off by
default; existing player files and rooms do not change.

**0.10.0:** The Search for Cain is no longer a check in rooms generated with acts open from
the start (the default). Leaving Act I before freeing Cain closes that quest, and with it an
item another player may need. With Open Acts set to none it is still a check. Rooms already
running keep it, and the app says how to try to reopen it.

The Generate page's settings are now options here too: mercenary auras (always on before),
item stats, the Teleport Staff, the starting Cube, class items, XP boost by act and
difficulty in half steps, shuffle amount, no prerequisites, disable chat and seasonal
decorations. Open Acts can open Act II, Acts II and III or Acts II to IV, with a hardcore
or named character. The defaults are unchanged, and older player files still work. They
were checked in generated mods, not yet in a room.

Points match the goal: skill and stat points are sized for level 36 (Normal Baal), 63
(Nightmare Baal) or 99 (Hell Baal). Area checks are off by default, so most checks hold a
point instead of Gold. Pooled stat points are in logic, like skill points. A player file made before 0.8.0 names the old settings; make a new
one to get these.

New experimental option `include_super_uniques`: killing one of 41 named super-uniques is
a check.

Goals: besides killing a chosen boss, `goal_type` can ask for all five act bosses, a
share of your checks, or (experimental) the Cow King.

Type `/missing` in the app's window for the checks you have left, `/checks` for a count act
by act, `/received` for your items and `/hints` for your hints. Hints about your items,
room chat and other players finishing also show in the game (`/chat off` hides chat).

Past Normal, type `/difficulty nightmare` or `/difficulty hell` in the app's window when
you start that difficulty: the game does not say which one you are on, and area checks
need it. The full guide ships inside the apworld.

## Known limits

- Pooled stat points are on by default and Horadric Keys are off. Keys are checked in
  town only. Traps and DeathLink were tried outside town; only some trap kinds came up.
- Super-unique kills and the Cow King goal have not yet been seen in a test.
- Gold, and stat points spent down to nothing, can wait for the game to make room in
  the character's stats (next level-up, quest reward or item pickup).
- A skill still takes at most one point per level past its requirement. The game
  enforces that in its own code, so points that arrive early wait.
- The app is unsigned, and it reads and writes the game's memory, so Windows SmartScreen
  and some antivirus software warn about it. PCs with Smart App Control on may refuse to
  run it.
- A D2R patch can break the app until it is updated. This release is measured on D2R
  3.4.95032.

Problems and questions: https://github.com/Dune172/d2r-skill-randomizer/issues. Each run
of the app writes a log under `%AppData%\d2rr-ap\logs`; please attach it.
