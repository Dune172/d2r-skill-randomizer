/**
 * Shared changelog data — consumed by /changelog page and its OG image.
 */

export interface ChangelogEntry {
  version: string;
  date: string;
  /** One-line summary used in OG preview and schema description fallbacks. */
  tagline: string;
  notes: string[];
  /**
   * ISO instant before which the entry is hidden everywhere (for a release merged ahead
   * of a challenge it announces). Pages that show the changelog revalidate hourly, so
   * the entry appears within the hour after.
   */
  publishAt?: string;
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: 'v0.380',
    date: 'January 2027',
    tagline: 'Explore without shuffled entrances',
    notes: [
      'The clues and the tracker now work just as well when Shuffle dungeon entrances is off',
      'With named monsters shuffled and the entrances left alone, Deckard Cain tells you where some of the named monsters went. Before, he mostly repeated how many items were in each act',
      'Clues from the townspeople can now be turned on with only named monsters shuffled',
      'The tracker now says which area a dungeon’s door is in, next to quest spots, items, bounties and named monsters. With shuffled entrances it only says so once you have noted the door',
      'With shuffled quest items, every place that can hold one now drops something when you use it: the quest item, or a piece of armor if there is none. Before, the Moldy Tome did nothing, chests could come up empty, and the Malus stand gave a second Malus even when the real one was somewhere else',
      'The Malus stand, Lam Esen’s Tome, the Moldy Tome and the altars can now always be used. Before, finishing their own quest first could lock away the item inside',
      'With shuffled quest items and bosses holding them, the Book of Skill (+1 skill point) no longer belongs to Radament. Another named monster in Acts I to III carries it, and killing that monster also finishes Atma’s quest. It still drops once per difficulty. The quest log and Atma say which act to search. Archipelago rooms and challenges keep it on Radament',
      'No class shows the same skill twice anymore. When a seed leaves a skill out, a copy of another skill stands in for it, and about 1 seed in 8 gave a class a skill it already had. Only the doubled copy becomes a different skill, and nothing else in the tree moves. The January challenge and Archipelago rooms keep their trees',
      'Fara’s advice about which region to leave for later now reads correctly for places like the sewers of Kurast. Otherwise, seeds with shuffled entrances keep the same text',
    ],
  },
  {
    version: 'v0.379',
    date: 'January 2027',
    tagline: 'Treachery casts Fade again',
    notes: [
      'Items that cast a buff, or have charges of one, keep that buff. Treachery casts Venom and Fade again, Fortitude casts Chilling Armor, Grief casts Venom, and Demonlimb has its Enchant charges. Before, each seed swapped these for a random skill',
      'This covers unique items, set items, runewords and magic items. Skill trees do not change',
      'A mod you already downloaded keeps its old items. Challenge 18 and Archipelago rooms are unchanged',
    ],
  },
  {
    version: 'v0.378',
    date: 'January 2027',
    tagline: 'The townspeople tell you where to go next',
    notes: [
      'Cain’s clues is now called Clues from the townspeople, and 18 more people in the towns of Acts I, II and III join in. Choose Talk, then gossip',
      'With shuffled quest items, some of them tell you which region holds something you need, and others which region to search before another, because the enemies there are much stronger',
      'With shuffled dungeon entrances, they also warn you about dungeons that are far deadlier, or far weaker, than in the normal game',
      'Deckard Cain no longer names the exact place of an item. He ends every line with where he would begin, and what he would leave for last',
      'Nobody in a town repeats what someone else there told you. Each person says one thing per visit to town. The hints never use numbers and never name the item. Only the subtitles change, and the voices still speak the original lines',
      'Seeds without the option are unchanged',
    ],
  },
  {
    version: 'v0.377',
    date: 'January 2027',
    tagline: 'Dungeon doors can open onto another act',
    notes: [
      'New experimental option under Shuffle dungeon entrances: Across acts. 13 side dungeons of Acts I, II and III can be in each other’s acts, so the cave in the Cold Plains could hold the Stony Tomb, and a Kurast temple could be in the Tamoe Highland',
      'They bring their own rooms, monsters and chests, and it works whether or not the other acts are open. In Act V, a crypt, tomb or spider lair takes the place of the Drifter Cavern and the Icy Cellar',
      'Enemies still match the door. In Normal, spellcasters that would be far too strong for an early door give way to other monsters from the same dungeon',
      'Dungeons with a quest stay in their own act, and so do the Ancient Tunnels',
      'Bonebreaker, Coldcrow, Creeping Feature and Snapchip Shatter can lose their homes this way, so with the option on they aren’t shuffled or hunted',
      'It is part of the Expedition preset and an option in the Class Builder, and the tracker lists the extra dungeons. Seeds without it are unchanged',
    ],
  },
  {
    version: 'v0.376',
    date: 'January 2027',
    tagline: 'The Tree of Inifuss works again, and dungeons fit their new doors',
    notes: [
      'Fixed: with shuffled quest items, the Tree of Inifuss couldn’t be clicked when playing a starter character, so an item hidden there was out of reach. If you are stuck on a seed, generate it again with the same options and replace the mod. Your character carries on, and everything stays where it was',
      'If the tree holds no quest item, it now drops an ordinary one, so you can tell it has been searched',
      'Shuffled dungeon entrances: enemies now match the door. A dungeon takes on the levels of the one that used to be there, in every difficulty, bosses inside included. The Pit behind an early door is easier, and the Cave behind a late one is tougher',
      'So any Act I door can now lead to any Act I side dungeon. The Blood Moor could open onto the Forgotten Tower, with a Countess you can beat',
      'The Underground Passage now joins the entrance shuffle. Its near end can be in the Blood Moor, the Cold Plains, the Burial Grounds or the Stony Field, so you can always walk on to the Dark Wood',
      'Seeds with shuffled entrances get new doors. Other seeds keep their layout',
    ],
  },
  {
    version: 'v0.375',
    date: 'January 2027',
    tagline: 'Race an Expedition seed',
    notes: [
      'The Exploration options now work in Race Mode: named monsters, dungeon entrances, Cain’s clues and the bounty hunt. Pick the Expedition preset, turn on Race Mode and share the link',
      'Everyone on the seed plays the same class with the same doors, monsters, clues and bounties',
      'Race downloads no longer include enemy-shuffle.json, which listed where the shuffled monsters went. This covers every race, including Season Beta Race. The game itself plays the same',
      'They leave out the list of named monsters and doors too. With shuffled quest items, turning on the spoiler file adds that one back',
      'The Seed Tracker opens race links too, and still never shows answers',
      'Challenges don’t have these options yet. Every seed plays as it did before',
    ],
  },
  {
    version: 'v0.374',
    date: 'January 2027',
    tagline: 'Expedition: Cain’s clues, a bounty hunt and a seed tracker',
    notes: [
      'New option: Cain’s clues. Talk to Deckard Cain in Acts I, II and III and he names a place that holds something you need, dungeons you can skip and where some of the moved doors lead. It needs shuffled entrances, or shuffled quest items with hints on',
      'Every clue is true for your seed. A place he says you need can’t be skipped, and a place he says to skip holds no quest item you need and nobody with a bounty',
      'New option: Goal. Defeat Baal is the goal as always. In a Bounty hunt the seed names seven monsters: kill any five, then defeat Baal. Cain lists the names. The game can’t check it, so you’re on your honour',
      'New page: the Seed Tracker. The download now links to a page for your seed’s options, where you note which door leads where, what each quest spot held and who you met. It never shows answers, and your notes stay in your browser',
      'The Expedition preset now includes Cain’s clues. The goal stays Defeat Baal unless you change it',
      'Not available in Race Mode or challenges yet, except that the tracker also works for shuffled quest items in Race Mode. Seeds you already have don’t change',
    ],
  },
  {
    version: 'v0.373',
    date: 'January 2027',
    tagline: 'Expedition: dungeon doors now lead to other dungeons',
    notes: [
      'New option: Shuffle dungeon entrances (experimental), on the Generate page and in the Class Builder. 25 side dungeons in Acts I, II, III and V trade doors within their act. The cave in the Blood Moor could lead to the Mausoleum',
      'A moved dungeon’s door only says “To an unknown dungeon”. Going back out returns you to the door you came in by',
      'Dungeons move whole: deeper levels, chests, named monsters and quests go with them. The Horadric Cube is still in the Halls of the Dead, wherever its door is now',
      'In Act I a door never leads to a much harder dungeon. Main routes such as the Underground Passage, the Sewers and Tal Rasha’s tombs stay as they are, and so do Tristram and Act IV',
      'The quest log no longer tells you which area a moved dungeon is under. What the townspeople say hasn’t changed, so don’t trust their directions',
      'The Expedition preset now shuffles the entrances too. Every door is listed in the spoiler file exploration.json',
      'Not available in Race Mode or challenges yet. Seeds you already have don’t change',
    ],
  },
  {
    version: 'v0.372',
    date: 'January 2027',
    tagline: 'Expedition: a new preset where named monsters trade places and the quest items are hidden',
    notes: [
      'New option: Shuffle named monsters (experimental), on the Generate page and in the Class Builder. 28 named monsters such as Bishibosh, Fangskin and Pindleskin trade places across all five acts',
      'A moved monster is brought to the level of its new home and keeps its own kind of pack. Spellcasters never move far below their own level, because their spells would hit too hard',
      'Loot stays with the place, not the monster. The Teleport Staff still drops in the Den of Evil, whoever lives there now. Quest monsters such as the Countess, Radament and the Council never move',
      'New preset: Expedition (experimental). The quest-item hunt from Open Acts, with ordinary monsters moved between acts and named monsters trading places. With bosses holding quest items, you have to find out who is guarding what',
      'The spoiler file quest-shuffle.json names the monster and the place, and exploration.json lists every named monster that moved. Turn off the quest shuffle’s spoiler file and both are left out',
      'Not available in Race Mode or challenges yet. Seeds you already have don’t change',
      'Fixed: the Open Acts checkboxes in the Class Builder did nothing when clicked. They changed the Random Seed form instead',
    ],
  },
  {
    version: 'v0.371',
    date: 'January 2027',
    // Hidden until the bigger pool goes live (QUEST_SHUFFLE_LAUNCH), so merging early reveals nothing.
    publishAt: '2027-01-01T08:00:00Z',
    tagline: 'Open Acts: more quest items move, more places can hold them, and no two hunts run the same way',
    notes: [
      'Shuffle quest items now also moves the Amulet of the Viper, to another spot in Act II, and the Horadric Scroll. With bosses on, the Gidbinn and a Jade Figurine drop from named monsters too',
      'The Amulet opens the way: the Palace waits for it, and so does Duriel’s chamber, since the Horadric Staff needs it. The Summoner and Fire Eye are behind the Palace, and the shuffle now knows that',
      'Every seed used to run the same way, with a Staff part in Tristram and one of Khalim’s relics on Duriel. Now each seed rolls its own. Some run from the Amulet through the Palace to Duriel, and some let you skip Duriel altogether. When Act III starts open, it always holds at least one item you need',
      'With acts open, the Scroll of Inifuss is out of the shuffle. Your starter begins with Cain rescued, so the Cairn Stones already open Tristram',
      'New spots: the Amulet’s altar in the Claw Viper Temple, the Horadric Scroll’s chest in Radament’s Lair, the Moldy Tome in the Stony Field and, with bosses on, the Gidbinn’s altar in the Flayer Jungle',
      'With bosses on, fourteen more named monsters can drop a quest item: Corpsefire, Bishibosh, Rakanishu, Treehead WoodFist, the Countess, Bone Ash, the Smith, Bloodwitch the Wild, Fangskin, Beetleburst, Coldworm the Burrower, Fire Eye, Witch Doctor Endugu and Stormtree',
      'Hints are vaguer. Cain tells you how many of the items you need are in each act, but no longer which ones. The quest log still names an item’s act once its quest starts, so finding the Horadric Scroll and showing it to Cain is worth the trip',
      'With every act closed (your own new character), nothing you need to finish is ever in Tristram, and the Scroll of Inifuss stays on its tree in the Dark Wood. Leaving Act I before freeing Cain can shut Tristram, so it could have cost you the run',
      'Seeds you download from today shuffle differently, including links made before. A run you have started keeps the files it has. Challenges keep the shuffle they started with',
      'Archipelago rooms made with the new apworld (0.12.0) use the same rules, and with Open Acts every character there now begins with Cain rescued, so Tristram is always open. Rooms already running don’t change',
    ],
  },
  {
    version: 'v0.370',
    date: 'December 2026',
    tagline: 'Zeal, Strafe, Jab, Fend, Inferno and Arctic Blast can now land on any class',
    notes: [
      'Zeal, Strafe, Jab, Fend, Inferno and Arctic Blast now shuffle like any other skill, so any class can get them. Before, they stayed on their own class and were left out of half of all seeds. You still need the right weapon: a bow or crossbow for Strafe, a spear or javelin for Jab and Fend',
      'Jab on any class but the Amazon is now three separate swings, because only the Amazon has a three-hit jab animation. Damage and mana cost are the same. Like Zeal, it moves on to another enemy in reach between swings. Mercenaries and monsters keep the original Jab',
      'Characters now play the right animation for shuffled skills. Lightning, Charge, Blade Fury, Cleave and others could hit or cast while your character stood still. Skills on a class that has no animation of its own for them borrow a similar swing or cast',
      'The same goes for mercenaries and monsters whose skills were shuffled, such as Duriel’s charge',
      'Your character no longer grunts in the Amazon’s or Barbarian’s voice when using their attacks, such as Jab, Strafe or Bash. The Barbarian’s war cries still sound like the Barbarian',
      'Synergies now work for the fire left by Meteor, Immolation Arrow, Molten Boulder and Armageddon, for Fist of the Heavens’ bolts, for the Miasma, Abyss and Flame Wave skills, and for Phoenix Strike. The tooltip named a skill in your tree, but the damage still used the old one, usually on another class',
      'A skill that stands in for one that was left out now gets the synergies in its own tooltip',
      'Hit Power crafts cast Frost Nova again. They cast whatever skill had taken its place, sometimes a passive that did nothing',
      'Monster shuffle: the quills that Quill Rats shoot in new areas are visible in HD again',
      'Downloads are about a quarter smaller. Every mod carried a second copy of the skill icons that the game doesn’t use',
      'Playing a seed from the Generate page or the Class Builder? Finish that character on the mod you have. The same seed now makes different skill trees, so a new download would scramble that character’s skills',
      'Krampusnacht and Archipelago rooms keep their skills and synergies, so they are safe to download again. The changes start with the January challenge',
    ],
  },
  {
    version: 'v0.369',
    date: 'December 2026',
    tagline: 'Skill tree names and shapeshift notes now show in every game language',
    notes: [
      'If you play in a language other than English, the skill tabs still had their old names (German showed “Dämon” over a shuffled tree). They now read Skill Tree 1, 2 and 3 in your language, and so do items that add to one tree, such as “+1 to Skill Tree 3”',
      'The “Usable while Shapeshifted” note on skills now shows in all 13 languages too',
      'The translations are ours, not Blizzard’s. If one reads oddly in your language, tell us on Discord',
      'Download your seed again to get this. Your skills, items, monsters and characters stay the same, and English text hasn’t changed',
    ],
  },
  {
    version: 'v0.368',
    date: 'December 2026',
    tagline: 'Random item stats now swap like for like',
    notes: [
      'With random item stats, each stat is now swapped for one of similar strength. A small bonus no longer turns into something like +4 to all skills, and a great stat no longer turns into +1 light radius',
      'New stats come from items of the same level or lower, so a low-level runeword such as Leaf gets stats that low-level items really have',
      'Drawbacks such as reduced light radius only swap with other drawbacks',
      'This applies to the Item stats option on the Generate page and in the Class Builder. The same seed now rolls different item stats; skills and monsters stay the same, and items you already found keep their stats',
      'Krampusnacht and Archipelago rooms keep the item stats they started with',
    ],
  },
  {
    version: 'v0.367',
    date: 'December 2026',
    tagline: 'Monster shuffle’s monsters are visible again in mods for players without Reign of the Warlock',
    notes: [
      'With “I don’t own Reign of the Warlock” ticked, the monsters that monster shuffle moves to new areas were invisible in HD: you could fight them but not see them. Thanks to Jojozilla for the report',
      'The same fix covers superuniques given an aura, such as Bremm Sparkfist, which use a copy of their monster',
      'Download your seed again to get the fix. Your skills, monsters and characters stay the same. Mods for Reign of the Warlock players haven’t changed',
    ],
  },
  {
    version: 'v0.366',
    date: 'December 2026',
    tagline: 'Quality of life options: more stat points, skills in town and any skill on left click',
    notes: [
      'New Quality of life section on the Generate page and in the Class Builder. Skill points per level moved there',
      'Stat points: 5 (the normal amount), 7 or 10 per level',
      'Skills usable in town: cast armors, buffs, summons, Teleport and every other class skill in town',
      'Any skill on left click: every skill that isn’t an aura or a passive can go on left click, also on its own class. Shuffled skills on another class already could. Auras stay right click only, so the controller aura toggle keeps working',
      'All three are off by default, so every existing seed and share link makes exactly the same mod. Challenges keep the normal rules',
    ],
  },
  {
    version: 'v0.365',
    date: 'December 2026',
    tagline: 'Bind Demon works on shuffled monsters again',
    notes: [
      'Bind Demon can bind the demons Monster Shuffle brings in. The shuffle spawns its own copies of each monster, and the game didn’t count those copies as bindable, so Fallen, Goatmen, Corrupt Rogues, Fetishes and the rest couldn’t be bound, and only Fallen Shamans and Stygian Hags could. Each copy now binds like the monster it was copied from, with the same chances and the same skill-level rules for champions and uniques',
      'Krampusnacht: download the challenge again to get this. Only Bind Demon changes: your skills, monsters and characters are the same',
      'Known: at 20 points Bind Demon would give a bound demon the Aura Enchanted modifier, which every mod switches off because the skill shuffle scrambles its auras. Bound demons get no aura',
    ],
  },
  {
    version: 'v0.364',
    date: 'December 2026',
    tagline: 'Choose how many of its own skills each class keeps, and leave whole classes out of the shuffle',
    notes: [
      'New Generate page option, Own-class skills: each class keeps at least this many of its own skills (5 to 30), and the rest come from other classes. Unlike Shuffle amount, the kept skills are mixed into new tree pages with the borrowed ones, so 10 gives a class a familiar core and 20 new skills to build around',
      'New Generate page option, Leave out skills from: pick up to three classes, and none of their skills appear on any class. Their slots get copies of other classes’ skills, spread evenly over every class. Tired of Amazon skills? Leave them out',
      'Both are off by default, so every existing seed and share link makes exactly the same mod. Challenges and the Class Builder don’t use them yet',
    ],
  },
  {
    version: 'v0.363',
    date: 'December 2026',
    tagline: 'Krampusnacht gets Dead Reckoning’s better loot from every monster',
    notes: [
      'Krampusnacht now has the v0.362 Dead Reckoning fix too: regular monsters drop uniques, set items and rares about three times as often as in the base game, like champions. Until now only champions, unique monsters and bosses got better odds there',
      'Krampusnacht: download the challenge again to get this. Only loot changes: your skills, monsters and characters are the same, and characters you already have keep playing on the new download',
    ],
  },
  {
    version: 'v0.362',
    date: 'December 2026',
    tagline: 'Dead Reckoning’s better loot now comes from every monster, not just champions and uniques',
    notes: [
      'Dead Reckoning’s quality boost now covers regular monsters. Until now only champions, unique monsters and bosses dropped uniques, set items and rares more often; regular monsters, which you kill the most, kept the base game’s odds and only dropped items more often. They now drop uniques, set items and rares about three times as often as in the base game, like champions. Bosses are unchanged',
      'It applies when you pick Dead Reckoning on the Generate page and in challenges from January on. Krampusnacht and past challenges keep their loot tables, so every Krampusnacht run plays the same drops',
    ],
  },
  {
    version: 'v0.361',
    date: 'December 2026',
    tagline: 'The Act II mercenary attacks again, and the Act III fire mercenary’s Inferno does damage again',
    notes: [
      'The Act II mercenary attacks again. Since v0.360 it had its Jab back but stood still instead of using it: the game takes the mercenary’s jab animation from the mercenary’s own monster entry, and that entry still had no Jab. It now names the mercenary’s Jab, so the mercenary jabs as in the original game',
      'The Act III fire mercenary’s Inferno does its own damage again. Since v0.360 its flames took their damage from whatever skill had replaced Inferno in the player trees. The same goes for any other mercenary spell or arrow the shuffle replaces',
      'Krampusnacht: download the challenge again to get this. Only mercenaries change: your skills, items and characters are the same, and a mercenary you already have picks it up the next time you load the game',
    ],
  },
  {
    version: 'v0.360',
    date: 'December 2026',
    tagline: 'Mercenaries keep all their original skills, plus an aura',
    notes: [
      'Mercenaries keep all their original skills. When the shuffle replaced one of a mercenary’s skills with another skill’s effect, v0.356 took that skill away, so the Act II mercenary was left with only its aura. A mercenary now uses its own copy of the original skill: Jab for the Act II mercenary, Inferno for the Act III fire mercenary, Frenzy and the rest for the others, each with its original effect and icon',
      'With mercenary auras on, the Rogue, Act III and Act V mercenaries get their aura on top of their original skills. Until now it took the place of their last one: a Rogue lost Fire Arrow or Cold Arrow, an Act III mercenary its second spell, a Barbarian Stun or Frenzy',
      'A mercenary aura could roll Holy Shield, which is not an aura and did nothing. It now rolls a real aura',
      'On Generate seeds, the Act V mercenary had often lost Frenzy the same way. It is back',
      'Krampusnacht: download the challenge again to get this. Only mercenaries change: your skills, items and characters are the same, and a mercenary you already have picks it up the next time you load the game',
    ],
  },
  {
    version: 'v0.358',
    date: 'December 2026',
    tagline: 'Archipelago: quest items can move inside your own world',
    notes: [
      'New experimental Archipelago option Quest item shuffle: the Horadric Cube (unless you start with it), the Staff of Kings, the Amulet of the Viper, the Scroll of Inifuss, Khalim’s Eye, Brain and Heart, the Horadric Malus, Lam Esen’s Tome, Wirt’s Leg and, with bosses on, the Gidbinn move to other spots across Acts I to III. They stay in your own world, the logic knows every spot, and your quest log names each item’s act',
      'It needs a goal of Mephisto or later and Open Acts, and your character starts with Cain rescued. Get the new apworld (0.11.0) and make a new player file. Rooms already running do not change',
    ],
  },
  {
    version: 'v0.357',
    date: 'December 2026',
    tagline: 'The Act II mercenary has its aura again, and so do Lord De Seis, Bremm Sparkfist and Hephasto',
    notes: [
      'The Act II mercenary has its aura again. The v0.356 fix took Jab away on seeds that replaced it, and the game then ignored every skill after it, so the mercenary had no aura and no skills in its panel. Its aura now moves up into Jab’s place',
      'On some Generate seeds a mercenary had lost an aura that worked fine. It is back',
      'Lord De Seis, Bremm Sparkfist and The Feature Creep have real auras again: Fanaticism for De Seis, as in the original game, and a seed-picked Paladin aura for the other two. The game hands out the Aura Enchanted modifier’s auras by a fixed position in the skill list, which the shuffle moves, so they had been getting a random skill instead',
      'Random bosses no longer roll Aura Enchanted, for the same reason: they get another modifier rather than a random skill. In Archipelago games De Seis and Bremm stay as before, so their kill checks still count',
      'Krampusnacht: download the challenge again to get these. Only monsters and mercenaries change: your skills, items and characters are the same, and a mercenary you already have picks it up the next time you load the game',
    ],
  },
  {
    version: 'v0.356',
    date: 'December 2026',
    tagline: 'Mercenaries no longer freeze, and Duriel keeps his Holy Freeze aura',
    notes: [
      'Mercenaries no longer freeze. When the shuffle replaced one of their skills with another skill’s effect (in Krampusnacht, the Act II mercenary’s Jab and the Act III fire mercenary’s Inferno), they tried to use it and stopped acting. They now leave that skill out: the Act II mercenary uses its normal attack, and the Act III mercenary keeps its other fire spell',
      'Duriel always has his Holy Freeze aura again. On some seeds his skills moved up a slot after one was removed, and he never turned the aura on',
      'Krampusnacht: download the challenge again to get these. Only monsters and mercenaries change: your skills, items and characters are the same',
    ],
  },
  {
    version: 'v0.355',
    date: 'December 2026',
    tagline: 'Krampusnacht fixes: frost novas, presents, and second copies near their level',
    notes: [
      'Cold Snap: random unique monsters now are Cold Enchanted and burst into a frost nova when they die. Before, a mistake gave it to champion packs instead and kept every random unique from having it. Champion packs are ordinary champions again: the game cannot give it to both',
      'Two of Krampus’s abilities now work. Before, he never used them',
      'Wrapped Presents now drop from everything that is meant to drop them. Before, the game ignored most of those drops',
      'The second copies of skills that fill a class’s empty slots now follow the 6-level rule too. Before, they always took the last slots, which put Krampusnacht’s Barbarian copy of Teleport at level 30. It applies on the Generate page and in challenges from Krampusnacht on',
      'Krampusnacht: download the challenge again to get these. Every class keeps the same skills, so a character you have started keeps its skill points, but on the Amazon, Sorceress, Barbarian, Druid and Assassin some skills unlock earlier or later and sit in a different place in the tree, and some synergies, mercenary auras and skill bonuses on items change with them. A run you have started is also fine on the files you have',
    ],
  },
  {
    version: 'v0.354',
    date: 'December 2026',
    tagline: 'Archipelago: The Search for Cain is no longer a check with Open Acts',
    notes: [
      'Archipelago: The Search for Cain is no longer a check in rooms generated with acts open from the start (the default), because leaving Act I before freeing Cain closes the quest. With Open Acts set to none it is still a check',
      'This needs the new apworld (0.10.0). Rooms already running do not change',
    ],
  },
  {
    version: 'v0.353',
    date: 'December 2026',
    tagline: 'Krampus gets his own color',
    notes: [
      'Krampus now has his own color. Before, he took the color of the monster he replaced. Only his look changes, so a Krampusnacht run you have started is fine as it is; download the challenge again if you want to see it',
    ],
  },
  {
    version: 'v0.352',
    date: 'November 2026',
    tagline: 'Archipelago: reopening The Search for Cain',
    notes: [
      'Archipelago: leaving Act I before freeing Cain closes The Search for Cain for that game. The companion app now says when that has happened and how to reopen the quest for its check: Save and Exit in the Rogue Encampment, load the character again and free Cain before going to another act',
      'The checks themselves are the same. Download the app again to get this in a room that is already running',
    ],
  },
  {
    version: 'v0.351',
    date: 'November 2026',
    tagline: 'Archipelago gets the Generate page’s settings',
    notes: [
      'Archipelago: the player file now has the settings of the Random Seed page. Mercenary auras (always on until now) can be turned off, and you can set item stats, the Teleport Staff, the starting Horadric Cube, class items for any class, no skill prerequisites, disable chat, shuffle amount and seasonal decorations',
      'XP boost has the same steps as on the Random Seed page (1×, 1.5×, 2×, 2.5×, 3×) and can be limited to some acts and difficulties',
      'Open Acts can now open Act II, Acts II and III (the default) or Acts II to IV, and the character the app makes can be hardcore or have a name you choose',
      'Skill points per level, Race Mode, mutations and the quest-item shuffle stay out of Archipelago, and it still needs Reign of the Warlock',
      'The defaults are the same as before. The new settings need the new apworld (0.9.0); older player files still work, and rooms already running do not change',
    ],
  },
  {
    version: 'v0.350',
    date: 'November 2026',
    tagline: 'Archipelago points match your goal',
    notes: [
      'Archipelago: the stat points in the multiworld now match the level your goal is sized for: 175 for Normal Baal (level 36), 310 for Nightmare Baal (level 63) and 490 for Hell Baal (level 99), up from 145, 270 and 370',
      'Skill points match the same levels by default, with the quest rewards: 39, 70 and 110. Before, every goal had 110. You can still set your own number',
      'Pooled stat points are now in logic, like skill points: each later act expects a share of them, so enough to get there can always be found first',
      'Logic expects more points before each later act: by the goal it is 40% of them on Relaxed, 50% on Standard and 60% on Strict (25%, 40% and 55% before)',
      'Area checks are now off by default, so most checks hold a skill or stat point instead of Gold. Turn them on under More options',
      'This needs the new apworld (0.8.0) and a new player file. Rooms already running do not change',
    ],
  },
  {
    version: 'v0.349',
    date: 'December 2026',
    // Hidden until the challenge starts, so merging it early does not reveal the lineup.
    publishAt: '2026-12-01T08:00:00Z',
    tagline: 'December’s challenge: Krampusnacht',
    notes: [
      'December’s challenge is Krampusnacht: Dead Reckoning, Krampus Is Coming and Cold Snap on seed 24066, from December 1 to December 31',
      'New mutation, Krampus Is Coming, exclusive to December. Krampus is hiding somewhere in every act, and finding him is up to you',
      'Every new character in the challenge starts with a Wrapped Present: keep it or open it',
      'Early test builds of a challenge get that challenge’s season, so December’s builds have Winter Towns before December 1',
      'New mutation, Cold Snap, exclusive to December. Champion packs, unique monsters and every superunique are Cold Enchanted, so they burst into a frost nova when they die. Every monster’s cold attacks pierce 10 of your cold resistance, even at the 75% cap',
      'Krampus’s look is HD only',
      'Glass Cannon now takes Thorns out of the skill shuffle, so neither you nor your mercenary can get it. It applies when you pick Glass Cannon on the Generate page and in challenges from now on; past challenges keep their skill trees',
      'Krampusnacht is the first challenge played with Open Acts: Acts II and III are open from the start and the quest items are shuffled. Play one of the starter characters in the download (each carries its Wrapped Present); the README in the starter-saves folder says where they go',
      'Shuffled skills now stay within 6 levels of where they normally unlock, so a level-18 skill can land anywhere from level 12 to 24 but no longer at level 1. Two things pushed skills far from home: the step that keeps werewolf and werebear attacks with their form, and classes dealt too few (or too many) low-level skills. It applies on the Generate page and in challenges from now on; past challenges keep their skill trees',
      'Dead Reckoning’s loot boost is retuned to a predictable value: uniques, set items and rares are about three times as likely as in the base game for each item that drops, on top of items dropping more often. Its old setting was past the end of the game’s scale. It applies on the Generate page and in challenges from now on; past challenges keep their loot tables',
      'Open Acts hints now come from the NPCs. Akara and Kashya (the Scroll of Inifuss), Charsi and Cain (the Horadric Malus) and Cain (the Black Book) name the act where each item now lies, and Deckard Cain’s gossip tells you how many of the items you need are in each act and which ones. Only their dialogue text changes; their voices still speak the original lines',
      'Krampusnacht is also the first challenge with random item stats: every unique, set item, set bonus and runeword has its stats rerolled from vanilla items of the same kind and level',
      'With random item stats, class items keep their class. A Sorceress staff still gives Sorceress skills, now picked from the skills shuffled into the Sorceress’s trees, and its “+ to Sorceress skills” and skill tree bonuses stay Sorceress bonuses. The same goes for orbs, wands, scepters, pelts and other class gear, class sets such as Tal Rasha’s, and class runewords such as Leaf. Class items never lose the class bonuses they have in the base game. This also applies to the Item stats option on the Generate page and in the Class Builder',
    ],
  },
  {
    version: 'v0.348',
    date: 'November 2026',
    tagline: 'Every past challenge gets its own page',
    notes: [
      'Each finished Mutation Challenge now has its own page in the archive, from Swarming Plague (#1) to Return to Tristram (#16)',
      'A challenge page shows its dates and seed, what each mutation did with strategy tips, the challenge settings, the full Normal and Hell leaderboards with run videos, and every class’s skill trees for that seed',
      'Mystery Box challenges keep their layout secret, the same as in game. You can still generate and play any challenge from its page',
      'Open one from the link on each archive card, or from the “Featured in” lists in the mutations guide',
    ],
  },
  {
    version: 'v0.347',
    date: 'November 2026',
    tagline: 'Runewords and set items grant the right skills',
    notes: [
      'Fixed: some runewords and set items gave the wrong skill. Leaf’s +3 Fire Bolt, Warmth and Inferno, Black’s Corpse Explosion charges and several set chance-to-cast effects pointed at whatever skill the shuffle had moved into that spot',
      'They now follow their skill to wherever it landed, the same way unique items already did. A chance-to-cast or charge that would land on an aura or passive picks a castable skill instead',
      'Every seed gets this fix, including the current challenge. Your skill trees do not change. Runewords and set items you already have keep the skills they rolled with; ones you make or find from now on get the fixed skills',
    ],
  },
  {
    version: 'v0.346',
    date: 'November 2026',
    tagline: 'Random item stats: uniques, sets and runewords',
    notes: [
      'New Item stats option on the Generate page and in the Class Builder. Partly random rerolls about half the stats on every unique, set item, set bonus and runeword. Fully random rerolls all of them',
      'New stats come from vanilla items of the same kind and level, so a level-20 ring gets stats some level-20 ring, amulet or set piece really has, at the same values. Rerolled items stay about as strong as the ones they replace',
      'Skill bonuses, chance-to-cast effects, charges and auras follow your shuffled skills, the same way vanilla item skills already do',
      'Sockets, ethereal, durability, Hellfire Torch skills and Sunder charm effects stay as they are. Item names and levels do not change',
      'Off by default, and challenges always keep vanilla items. Items you already found keep their old stats; only new drops get the new ones',
    ],
  },
  {
    version: 'v0.345',
    date: 'November 2026',
    tagline: 'Archipelago: play D2R Randomizer in a multiworld',
    notes: [
      'New Archipelago tab on the Generate page, beside Random Seed and Class Builder. Your skill tree is shuffled as usual, but your skill points become items scattered across everyone’s games in an Archipelago multiworld: quests, waypoints, new areas and character levels send items to the other players, and theirs send points to you',
      'Make your player file (the YAML Archipelago asks for) right on the page: pick a preset or set the goal, the skill points and the other options yourself',
      'A small Windows app connects your offline game to the room. It downloads and installs your mod, makes your character and starts the game, and the skill points other players find arrive by themselves while you play',
      'Hosting? Download the apworld from the same tab to add D2R Randomizer to Archipelago 0.6.7 or newer',
      'It is a preview: generating, connecting and checks and items both ways have been tested in a real room, but a whole game has not been played to the goal yet. Tell us how your run goes on the Discord',
    ],
  },
  {
    version: 'v0.344',
    date: 'November 2026',
    tagline: 'More variety from monster shuffle',
    notes: [
      'Monster shuffle no longer gives you the same few monsters every seed. Before, archers, slingers and quill rats could only replace other ranged monsters, so they appeared in almost every game',
      'Ranged monsters can now be replaced by melee monsters too, so no monster family is guaranteed in an act. Ranged replacements are still the most likely',
      'Each act now always picks from 10 of the 17 monster families, instead of a random number of them, so an unlucky seed no longer leaves an act with only a few kinds of monsters',
      'Challenge 17 and earlier keep their monsters. Monster shuffle seeds you generated before give different monsters if you download them again',
    ],
  },
  {
    version: 'v0.343',
    date: 'November 2026',
    tagline: 'Game version switch at the top',
    notes: [
      'The Reign of the Warlock option is now an on/off switch at the top of the Random Seed tab (next to the presets) and of the Class Builder. It is on by default; switch it off if you don’t own the expansion',
      'In the Class Builder the switch shows on every step, so you can see which classes and skills you can use before you start building',
    ],
  },
  {
    version: 'v0.342',
    date: 'November 2026',
    tagline: 'Play without Reign of the Warlock',
    notes: [
      'New option on the Generate page and in the Class Builder: I don’t own Reign of the Warlock. The mod is built from the base game’s own data, so it works for players without the expansion. Play a non-expansion character',
      'Before, a mod only changed the expansion’s data, so without Reign of the Warlock the skill trees showed shuffled icons over the normal skills',
      'The seven original classes are shuffled and the Warlock is left out. Race Mode, monster shuffle and the other options work as usual; mutations, Open Acts and the challenges still need the expansion',
      'Base-game mods get their own folder name (for example seed12345base) and their own save folder, so they never mix with the expansion version of the same seed',
    ],
  },
  {
    version: 'v0.341',
    date: 'November 2026',
    tagline: 'Updated for D2R patch 3.4 (Season 16)',
    notes: [
      'New mods are built from the game data of patch 3.4.95032, so the game no longer asks about a data version mismatch when you launch one',
      'Mods now carry the patch’s own changes instead of older copies: the reworked uniques (Griswold’s Edge, The Atlantian, Veil of Steel and more), the new Worldstone Shard drops and retuned Hell drop rates, Bind Demon’s flat damage bonus, the Hell rift upgrade recipes at level 75, and updated translations',
      'Your seed still generates the same skill trees. Mods you already installed keep working; download yours again to get the 3.4 data',
    ],
  },
  {
    version: 'v0.340',
    date: 'November 2026',
    tagline: 'Simpler install: the downloaded folder is the mod',
    notes: [
      'Downloads are now named after the mod, such as seed12345.zip, and Extract All gives you one seed12345 folder that is the mod itself. Move that whole folder into the game’s mods folder and you’re done: mods\\seed12345\\seed12345.mpq',
      'Before, the extracted folder had the mod folder inside it, and moving the outer folder was the most common reason a mod loaded the normal skill trees',
      'Each download has a short README.txt with the install steps, and the launch shortcut now sits inside the mod folder',
      'Mods you already installed keep working. Only the layout of new downloads changed',
    ],
  },
  {
    version: 'v0.339',
    date: 'November 2026',
    tagline: 'Build every class at once, shuffle only part of the trees, and use any class item',
    notes: [
      'The Class Builder can now build several classes in one mod, even all eight, for example one each for a group of friends. Each skill can only be on one class, and every class you leave alone is still randomized. Old build links work as before',
      'New Shuffle amount option on the Generate page: shuffle 100%, 50% or 25% of each class’s tree. At 50% or 25% every class keeps its own tree pages and the rest of its skills stay exactly where they are in the normal game',
      'New option: any class can use class items. Orbs, shrunken heads, Paladin shields, Barbarian helms, Druid pelts, Amazon bows, spears and javelins, cloaks and grimoires can be equipped by everyone. Their skill bonuses still only count for the class they name, and claws stay Assassin-only',
      'New option: skip seasonal decorations. Leaves the autumn and winter town decorations out, so the download is about 50 MB smaller and easier to combine with other mods. The FAQ now explains which files the randomizer writes and how to merge it with another mod',
    ],
  },
  {
    version: 'v0.338',
    date: 'November 2026',
    tagline: 'More skill points, shortcuts for any install folder, clearer tab names',
    notes: [
      'New Skill points option on the Generate page and in the Class Builder: get 1, 2 or 3 skill points each level, so you can use more of your shuffled skills. Quest rewards are unchanged, and challenges always use 1',
      'Game installed outside the default folder? Paste your folder under the shortcut step after generating and download a shortcut that launches the game from there',
      'Skill tabs are now called Skill Tree 1, 2 and 3 instead of Random 1, 2 and 3, in the skill window, on items and in the spoiler. Your seed still generates exactly the same trees',
      'New Copy seed info button under the install steps. It copies the site version, mod folder, seed and link, ready to paste into a bug report on Discord',
    ],
  },
  {
    version: 'v0.337',
    date: 'October 2026',
    tagline: 'Add mutations to your own mods',
    notes: [
      'New Mutations section on the Generate page, for random seeds and the Class Builder. Pick as many as you like',
      'Every challenge mutation is available except Forgotten Arts. Mutations that clash are greyed out',
      'Your picks are saved in the share link, and a mutated mod uses its own save folder, so start a new character to play it',
    ],
  },
  {
    version: 'v0.336',
    date: 'October 2026',
    tagline: 'Open Acts: shuffle the quest items across Acts I–III and start with any of Acts II–V already open',
    notes: [
      'New Open Acts options (experimental) on the Generate page',
      'Shuffle quest items: the Scroll of Inifuss, the Horadric Cube, the Staff of Kings and Khalim\'s Eye, Brain and Heart move to new spots across Acts I–III. Every seed is checked to be finishable, so work out which act to visit next',
      'Bosses can carry quest items too, dropping them on every kill. Optional quest-log hints say which act each item is in, and an optional spoiler file lists every exact spot',
      'Start with acts open: the download includes level-1 starter characters with Acts II to V (your pick) already unlocked on the waypoint and quest tabs in every difficulty. Copy them into your save folder; the install steps show where',
      'Starter characters can be hardcore and can carry your own name, with a class tag so the eight saves don\'t collide',
      'Open Acts works in the Class Builder too, and there\'s a new Open Acts preset in the preset menu',
    ],
  },
  {
    version: 'v0.335',
    date: 'October 2026',
    tagline: 'New guides: install, FAQ and mutations, plus About, Contact and Terms pages',
    notes: [
      'New install guide that walks through Battle.net, Steam and Game Pass setups, launch options, switching seeds, uninstalling and troubleshooting',
      'New FAQ page covering safety, seeds, Race Mode, the Class Builder, challenges, leaderboards and multiplayer',
      'New mutations guide: every challenge mutation explained, with strategy tips and the challenges that featured it',
      'New About, Contact and Terms of Use pages. You can now reach us by email at diablo2randomizer@gmail.com as well as on Discord',
      'The Generate page now explains how the generator, Race Mode and the Class Builder work, and links to the guides',
      'New Guides menu in the site header, and the Ko-fi request on the archive page no longer pops up over the page',
    ],
  },
  {
    version: 'v0.334',
    date: 'September 2026',
    tagline: 'Class Builder: design your own class, and let the rest randomize',
    notes: [
      'New Class Builder tab on the Generate page. Pick a class, choose a layout for each of its three tabs from any of the 24 vanilla skill trees, and place any skill from any class wherever you want it',
      'The other seven classes are randomized from the skills you left out, just like a normal seed. Reroll them as often as you like and preview them before you build',
      'Skills that only work on their own class, such as Assassin claw skills or Barbarian Whirlwind, can only go on that class. Leave them out and they are replaced by a stand-in on another class, as in a normal seed',
      'Every build has a short share link that carries the whole tree and your game options, so friends can download the exact same mod',
    ],
  },
  {
    version: 'v0.333',
    date: 'September 2026',
    tagline: 'Race Mode mercenaries keep their skills, and item procs no longer roll auras',
    notes: [
      'Race Mode mercenaries keep their own skills again. Turning the seven unused classes into Prayer was also turning every mercenary skill into Prayer, so your Rogue, Desert Mercenary, Iron Wolf or Barbarian had nothing but Prayer',
      'Mercenary skills that land on an unused class in Race Mode show up there with a required level of 100, so those classes stay unplayable',
      'Items no longer roll a chance to cast an aura or passive skill, which did nothing when it triggered. Any item proc that would have landed on one now casts a castable skill of a similar level instead',
    ],
  },
  {
    version: 'v0.332',
    date: 'September 2026',
    tagline: 'Controller fix — shuffled skills work on any button',
    notes: [
      'Controller players can now bind any shuffled skill and have it work. The game decides how each skill behaves on a gamepad (whether it’s a toggle, needs a corpse, targets the ground, and so on) by the skill’s old slot, not the skill itself, so a skill that moved could inherit the wrong behavior. For example, Fire Ball landing where an aura used to be turned into a toggle and the button did nothing',
      'Every mod now tells the game where each skill moved, so gamepad behavior follows the skill. Keyboard and mouse play is unchanged',
    ],
  },
  {
    version: 'v0.331',
    date: 'September 2026',
    tagline: 'Rabies and Hunger fixed on non-Druid shapeshifters',
    notes: [
      'Fixed Rabies and Hunger when Werewolf or Werebear lands on a class other than the Druid. Your next attack could cut the bite short, so it rarely landed, and your mana dropped sharply before bouncing back to the right amount',
      'The game only holds that bite animation to the end for Druids, so on every other class these attacks now use the form’s normal attack animation and always finish',
    ],
  },
  {
    version: 'v0.33',
    date: 'September 2026',
    tagline: 'Winter comes to Sanctuary',
    notes: [
      'Every mod generated in December and January, every year, gets a winter makeover. Like the autumn one, it’s purely visual, changes nothing about gameplay, and is HD only',
      'Snowmen with carrot noses, top hats and striped scarves, piles of wrapped gifts and candle-lit lanterns in all five towns: around the Rogue Encampment bonfire, by Akara, Gheed, Charsi and the stash, and near the vendors of Lut Gholein, Kurast, the Pandemonium Fortress and Harrogath',
      'Act I outdoors is snowed in: the grass is buried in snow with dry winter grass poking through, puddles freeze over, footsteps kick up snow, the trees are frosted, and the light turns cool and pale',
      'The decorations have no collision, so they never block your path',
    ],
  },
  {
    version: 'v0.32',
    date: 'September 2026',
    tagline: 'Autumn comes to Sanctuary',
    notes: [
      'Every mod generated in October and November, every year, gets an autumn makeover. It’s purely visual and changes nothing about gameplay, and it’s HD only; the classic graphics mode looks the same as always',
      'Pumpkins and glowing jack-o’-lanterns in all five towns: around the Rogue Encampment bonfire, by Akara, Gheed, Charsi and the stash, and near the vendors of Lut Gholein, Kurast, the Pandemonium Fortress and Harrogath',
      'Act I outdoors turns to fall: red and orange maples, red hawthorn and golden witch hazel, fallen leaves on the grass, trees swaying in a stronger wind, and warmer, golden light',
      'The Cow King becomes the Pumpkin King for the season, with a big glowing jack-o’-lantern where his head used to be',
      'The decorations have no collision, so they never block your path',
      'Monster randomization is now much more varied. Before, each act drew from nearly the same set of monsters every seed, just shuffled into different areas. Now every seed picks its own lineup for each act, so you’ll meet different enemies from one run to the next',
      'Challenge 15 keeps its current monsters until it ends on September 30, so runs in progress aren’t affected. The new variety starts with Challenge 16',
      'Forgotten Arts synergies now scale with how rare the source spell is. Common Act I spells give 20% of their usual bonus per level, rising to 50% for the rarest. Scrolls, books and gear all feed synergies, so full vanilla rates made stacked Act I scrolls far too strong',
      'Forgotten Arts now has summons: Raise Skeleton, Skeletal Mage, all four golems, Revive, and the Warlock’s Goatman, Tainted and Defiler. Skeleton Mastery, Golem Mastery, Summon Resist and Demonic Mastery come as scrolls too, so your pets can scale. Raise Skeleton replaces Bone Armor. To make room, Bone Armor, Telekinesis, Dim Vision, Terror, Confuse, Attract and Weaken have been removed',
    ],
  },
  {
    version: 'v0.31',
    date: 'September 2026',
    tagline: 'Forgotten Arts: learn magic from the books you carry',
    notes: [
      'New experimental mutation, Forgotten Arts, exclusive to October’s challenge. Skill trees are gone and levelling gives no skill points. Your spells come from scrolls and books in your inventory instead, a nod to how magic worked in the first Diablo',
      'A scroll takes one inventory slot and gives +1 to its spell. A book takes two and gives +3. Copies of the same spell stack, and dropping one takes its levels with it. Scrolls stored in the stash or Cube don’t count',
      'Every character starts with a Fire Bolt scroll and a Horadric Cube. Cube three matching copies into the next tier: three scrolls make a book, three books a grimoire, three grimoires a codex. You never lose levels doing it',
      'Spell items have no level requirement, so a strong book you find early is usable right away. Stronger spells only start dropping in later acts',
      'Scrolls drop from monsters, chests and bookshelves. Corpsefire, Bone Ash and Griswold each drop a bonus scroll on top of their normal loot. Corpsefire still drops a Teleport staff too',
      'The potion vendor in each act sells a random selection of spells that changes when their stock refreshes. The pool grows from 6 spells in Act I to all 35 by Act V',
      'Magic, rare and unique gear can roll bonuses to specific spells, or charges for them. Runewords and set items are unchanged for now',
      '35 spells to start with: elemental attacks, bone spells, curses and utility spells like Teleport. Summons, shapeshifting, channelled skills and class-specific attacks aren’t in this first version',
      'Mutation challenges now run for a calendar month instead of two weeks. Each one starts at midnight Pacific on the 1st. Challenge 15 runs until September 30. Past challenges and leaderboards stay as they were',
      'October’s challenge is Return to Tristram: Forgotten Arts, Molasses and Entropy on seed 21392. The skill-tree spoiler is hidden for this one, since there are no trees to spoil',
    ],
  },
  {
    version: 'v0.301',
    date: 'September 2026',
    tagline: 'Skeleton Mastery and summon tooltip fixes',
    notes: [
      'Fixed Skeleton Mastery bonuses being replaced by random synergies. It now always improves skeleton summons',
      'Fixed summon tooltips showing the wrong bonus skills',
      'Fixed the data version warning when launching newly generated mods',
    ],
  },
  {
    version: 'v0.30',
    date: 'September 2026',
    tagline: 'Monster randomization brings new enemies to familiar areas',
    notes: [
      'New monster randomizer shuffles enemies between acts, bringing fresh encounters to familiar areas',
      'Shuffled monsters keep their distinctive strengths and behavior, scaled for their new areas. Bosses and special encounters stay in place',
      'Use the Randomize monsters checkbox on the Generate page to turn it on or off. Enabled by default for Season Beta Race',
      'Mutation challenges include randomized monsters starting with Challenge 15 on September 21. Earlier challenges keep their original enemies',
    ],
  },
  {
    version: 'v0.262',
    date: 'September 2026',
    tagline: "No Guard strips enemy defence too, and Titan’s Grip asks for less strength",
    notes: [
      'No Guard now sets monster defence to zero as well as yours. Taking away all of your armour and every defensive skill while enemies kept their full defence left you missing a lot of swings on top of it — now nobody on the field has defence, and the danger is how hard the hits that do land on you hit',
      'Your own side keeps its defence under No Guard — hirelings, golems, skeletons, Valkyries and the rest are untouched, so a summoner is not left with a wall of paper',
      'Being underlevelled still costs you accuracy under No Guard. Chance to hit also depends on the gap between your level and the monster’s, so a character fighting well above its level will keep missing even against an enemy with no defence at all',
      "Titan's Grip now raises weapon strength and dexterity requirements by 30% instead of 50%. At 50% the best bases sat out of reach for so long that the doubled damage they carry rarely got used — a Colossus Blade now asks 246 strength instead of 284, and the requirement still costs you real stat points",
      'Both changes affect any challenge running No Guard or Titan’s Grip. Skill trees are untouched, so a seed still generates exactly the same trees — only the monster and weapon numbers changed. Re-download the mod for the current challenge to pick them up',
    ],
  },
  {
    version: 'v0.261',
    date: 'August 2026',
    tagline: 'Four new mutations join the challenge rotation',
    notes: [
      'Molasses — every monster moves at half speed, but every blow they land hits twice as hard. Your own speed is untouched, so there is room to kite if you can make it count',
      'No Guard — armour provides no defence at all, and every defence-granting skill is pulled out of the skill trees and replaced with something else. Resistances and blocking are all that is left between you and the floor',
      'Court of Kings — three times as many champion and unique packs roam every area, with a third fewer common monsters between them. Almost everything you meet has a title and an aura to match',
      'Band of Brothers — your hireling is the hero of the run: far tougher, far deadlier, and casting at much higher skill levels. In exchange you gain a quarter less life per point of vitality, so your place is behind them',
      'Each of the four has its own icon on the challenge page, matching the rest of the set',
      'Some mutation pairings can no longer turn up in the same challenge. A few combinations either cancelled each other out or stacked into something unplayable',
    ],
  },
  {
    version: 'v0.260',
    date: 'August 2026',
    tagline: 'The seed spoiler now shows the real skill icons, with tooltips',
    notes: [
      'The spoiler now shows the actual in-game skill icons laid out like the skill window, three trees side by side for each class, instead of a list of names in boxes',
      'Hover or tap any icon for the skill name and its description, styled like the tooltip you see in game',
      'Each icon is framed in the colour of the class the skill came from, so you can see at a glance how mixed a tree is',
      'Classes start collapsed so you can open just the one you are playing instead of scrolling past all eight',
      'Fixed a handful of skills being labelled with the wrong name in the spoiler. Where one shuffled skill had been chained onto another, the spoiler credited the skill in the middle of the chain — the game itself was always right, only the spoiler was lying',
      'Your seed still generates exactly the same trees — this only changes what the spoiler shows you',
    ],
  },
  {
    version: 'v0.259',
    date: 'August 2026',
    tagline: 'Skill tree bonuses on items now name the tree they actually boost',
    notes: [
      'Fixed items naming the wrong skill tree. An amulet reading "+1 to Random 3" was buffing the tree labelled Random 1 — the item text and the skill window numbered the trees in opposite directions. Random 2 lined up either way, which is why it only looked broken half the time',
      'Skill tabs are now numbered left to right for every class, so the leftmost tab in the skill window is Random 1',
      'Your seed still generates exactly the same trees — only the labels changed',
    ],
  },
  {
    version: 'v0.256',
    date: 'July 2026',
    tagline: 'Synergies actually boost your damage now, plus mana, icon and Zeal fixes',
    notes: [
      'Synergy bonuses now actually apply. A skill would list the right synergy, say Skeleton Mastery boosting Zeal, but the damage was still coming from whatever skill that synergy replaced. Points you spent did nothing',
      'Fixed synergy lines naming the wrong skill. On skills with several synergies, like Vengeance and the resistance auras, most lines credited a skill that was not driving that number',
      'Revive, the Druid wolf and bear summons, and Health Link now get their synergy bonuses. They were silently giving nothing',
      'Fixed skills costing thousands of mana under Arcane Surge. Iron Golem wanted 8,685 mana instead of 88, and Revive, the other golems, Blizzard, Enchant and Valkyrie were hit the same way',
      'Fixed skills showing a completely unrelated icon. The name, tooltip and behaviour were right, only the picture was wrong',
      'Zeal is pinned to the Paladin again. It can still be dropped from a seed like the other pinned skills, in which case another skill takes its slot',
      'These fixes re-roll every seed, so a seed number now generates different trees than it did before',
    ],
  },
  {
    version: 'v0.255',
    date: 'June 2026',
    tagline: 'New Hell leaderboard, per-difficulty XP Boost, and a round of balance fixes',
    notes: [
      'New Hell leaderboard on each weekly challenge — a single top spot crowning the fastest Baal kill on Hell, shown alongside the existing Normal board',
      'XP Boost can now be toggled per difficulty — turn the bonus on for Normal, Nightmare, and Hell independently instead of all or nothing',
      'The challenge leaderboard now spells out how runs are timed: In-Game Time is used, falling back to real time (RTA) when no IGT is shown',
      'Fixed summoned pets missing their synergy bonuses — summon synergies now properly scale your pets’ damage',
      'Reworked the bonus skill procs that can roll on items and rebalanced Arcane Surge',
      'House Always Wins tweaks: monsters no longer drop bows or melee weapons, and the gamble pool now includes more item types — daggers, throwing weapons, and class-specific items',
      'Weekly Mutation Challenges can no longer accidentally generate in Race Mode',
    ],
  },
  {
    version: 'v0.254',
    date: 'June 2026',
    tagline: 'Fixed crashes when fighting the Ancients, Duriel, and other skill-using monsters',
    notes: [
      'Fixed a crash when fighting the Ancients: on some seeds Korlic’s Whirlwind had its underlying skill data reshuffled into a different skill, and the game would crash the instant he tried to use it — which is why it could crash before any whirlwind even appeared',
      'The same crash could hit any monster that performs a reshuffled skill — including Duriel and the Act 2 mercenary (Jab), and the Assassin’s Shadow Warrior and Shadow Master (their martial-arts skills)',
      'The fix is entirely on the monster’s side: when a monster’s skill has been reshuffled this way, it simply drops that skill and falls back to a basic attack. Your skill trees are untouched, so existing characters and the current challenge seed play exactly the same — only the crash is gone',
    ],
  },
  {
    version: 'v0.253',
    date: 'June 2026',
    tagline: 'Melee skills now hit properly on Sorceress and Warlock',
    notes: [
      'Melee skills shuffled onto the Sorceress and Warlock now keep their real weapon-swing animation (A1) instead of being downgraded to a cast, so they look and feel like proper attacks',
      'Fixed a vanilla data bug where the Warlock’s attack animations had mismatched frame data — the cause of swings that played but never landed a hit. Every generated mod now ships a repaired animdata.d2',
      'Zeal is no longer locked to the Paladin — it can now shuffle onto any class and performs its full multi-hit swing correctly, the same way the Passion runeword grants it to off-class characters',
      'Sacrifice can now be shuffled onto the Sorceress and Warlock, and Smite now plays a proper attack animation when shuffled to other classes',
      'Fixed a vanilla gap where three Amazon animations were missing their hit trigger — without this, Smite shuffled onto the Amazon could swing without connecting while holding certain weapons',
      'Race Mode and weekly Mutation Challenge runs now save into their own character folders, so competitive characters no longer mix in with your casual randomizer saves',
    ],
  },
  {
    version: 'v0.252',
    date: 'June 2026',
    tagline: 'Race Mode now locks the field to a single class',
    notes: [
      'Race Mode now randomizes only one class — chosen automatically from the seed, so everyone racing the same seed plays the same class. The generate page tells you which class to use after generating',
      'Every other class is filled with 30 Prayer skills, leaving exactly one usable class for a fair, focused race',
    ],
  },
  {
    version: 'v0.251',
    date: 'June 2026',
    tagline: 'Three mutations per challenge, plus two new mutations',
    notes: [
      'Future Mutation Challenges now run with three mutations instead of two, for a tougher and more varied twist each cycle. Past and current challenges keep their original two',
      'New mutation — House Always Wins: vendors no longer sell weapons or armor, and monsters drop gold instead of gear. Gold drops are massively increased, and gambling becomes the only way to arm yourself',
      'New mutation — Mystery Box: every skill in the tree is disguised, with identical icons and "???" for every name and description. You pick blind and find out what you got by using it',
    ],
  },
  {
    version: 'v0.25',
    date: 'May 2026',
    tagline: 'Turbo preset and Race Mode toggle',
    notes: [
      'New Turbo preset: 3× XP across all acts, Horadric Cube from the start, a Teleport Staff (req. level 6) dropped by Corpsefire, +15% Faster Run/Walk, and auras on all mercenaries — great for casual or power-levelling runs',
      'New Race Mode toggle on the generate page: when enabled, the included shortcut launches the game in race-friendly configuration. On by default for the Season Beta Race preset, off for Turbo',
    ],
  },
  {
    version: 'v0.244',
    date: 'May 2026',
    tagline: 'Downloaded zip renamed so it no longer looks like the mod folder inside it',
    notes: [
      'The downloaded file is now named d2rr_export_[seed].zip instead of d2rr_seed[seed].zip. The mod folder inside (seed[seed]) keeps the same name — only the archive you download has changed',
    ],
  },
  {
    version: 'v0.243',
    date: 'May 2026',
    tagline: 'Skill icons now shuffle correctly on low graphics settings',
    notes: [
      'Skill icons were showing the wrong (vanilla) layout for players using low graphics settings. The mod now includes the correct shuffled icons for all quality levels',
    ],
  },
  {
    version: 'v0.242',
    date: 'May 2026',
    tagline: 'Mutation Challenge — 14-day cycle, rebalanced mutations, new item procs',
    notes: [
      'The Weekly Challenge is now the Mutation Challenge and runs every 14 days instead of 7. Each challenge is numbered and shown as "Challenge X" throughout the site',
      'Heavy Burden: magic body armor, helmets, and shields with any affix now gain a 10% chance to cast a random skill when hit — skill power scales with item level',
      "Titan's Grip: proc chances on qualifying weapons are doubled, and proc skill level scales with item level",
      'Procs can now roll higher-tier skills — powerful items can proc Blizzard, Meteor, Hydra, and similar top-end skills',
      'Bloodthirst: monster life regen dialed back (4× instead of 7×)',
      'The Horde: XP penalty reduced — you keep 66% of XP per kill instead of 50%',
      'Entropy: equipment now degrades 4× as fast (up from 3×)',
      'Tempered Edge: physical resistance penalty increased to −40 (from −30)',
      'Pestilence: poison damage tuned down — Act 1 max reduced from 90 to 60, full table is now 45–60 / 55–75 / 65–90 / 75–105 / 85–120 across Acts 1–5',
      'Holy Shield caused the equipped shield to go invisible when randomized to any non-Paladin class — fixed',
      'Fixed golem synergy tooltips still showing the vanilla Necromancer skills (Blood Golem, Iron Golem, etc.) after shuffling',
    ],
  },
  {
    version: 'v0.241',
    date: 'May 2026',
    tagline: 'Controller fix — bind any shuffled skill to left trigger',
    notes: [
      'Controller players can now bind shuffled skills to the left trigger. Before, the game only let you put certain skills there, so a lot of cross-class skills (e.g. Fireball on a Barbarian) could only go on the right side. Auras are unchanged',
    ],
  },
  {
    version: 'v0.24',
    date: 'May 2026',
    tagline: 'Seed spoiler now shows the in-game skill names',
    notes: [
      'The seed spoiler preview now displays the names you actually see in-game. No more head-scratching at "Fire Trauma" — it shows up as "Fire Blast", "Shock Field" as "Shock Web", "Royal Strike" as "Phoenix Strike", "Wearwolf"/"Wearbear" as "Werewolf"/"Werebear", and so on',
      'Skill tooltips on the in-game skill tree now tag every shapeshift-usable skill with "Usable while Shapeshifted", so you can tell at a glance which randomized skills fire in werewolf/werebear form',
    ],
  },
  {
    version: 'v0.233',
    date: 'May 2026',
    tagline: 'Ironclad reworked into Tempered Edge — armor against spells, openings for steel',
    notes: [
      'Ironclad is gone. In its place is Tempered Edge: monsters gain +30 to all four elemental resistances (Cold, Fire, Lightning, Poison) and lose 30 physical resistance. Spell builds get squeezed; physical builds get a real opening',
      'The weekly challenge now reveals a seed spoiler after generating, matching the main generator',
    ],
  },
  {
    version: 'v0.232',
    date: 'April 2026',
    tagline: 'Weekly Challenge Leaderboard — submit runs, claim the crown',
    notes: [
      'Added a Leaderboard to the weekly challenge. Submit your fastest time to beat Baal on Normal — pick a class, paste a YouTube/Twitch/Streamable link as proof, and your run lands on the board. Top 3 show on the challenge page with a "Show all" toggle for the full list',
      'The week\'s #1 is immortalized on the Challenge Archive: each past week\'s card now carries a "Champion: name · class · time" line, frozen the moment the week ends',
      'A crown rides the #1 spot — gilded gold when claimed, awaiting a monarch when empty',
      'New runs ping a Discord channel',
      'Anti-spam: one submission per IP per hour (same player can still tighten their own time), 30-minute minimum run, video link required from a known host, plus the standard name validation and profanity filter',
    ],
  },
  {
    version: 'v0.231',
    date: 'April 2026',
    tagline: 'Challenge Archive + weekly challenge cache fix',
    notes: [
      'Added the Challenge Archive — every past weekly challenge is now playable from a single page. Each entry generates the original seed with the same mutation pair that was active that week',
      'Fixed a weekly-challenge cache bug where archived seeds would fail to download with "Zip not found." Generation and download now agree on the cache key for any past week',
    ],
  },
  {
    version: 'v0.23',
    date: 'April 2026',
    tagline: 'Item procs fixed and randomized per seed',
    notes: [
      'Fixed item proc effects (chance-to-cast and charges) that were silently broken — many were trying to cast passives like Cold Mastery, which the engine can\'t cast',
      'Procs now roll a fresh active skill per seed. Class-restricted items stay in their class so themes hold up',
      'Only vanilla level 1–18 skills are eligible — no random Hydra or Whirlwind procs from cheap items',
    ],
  },
  {
    version: 'v0.222',
    date: 'April 2026',
    tagline: 'Fury and Shock Wave pinned to Druid — engine-hardcoded handlers',
    notes: [
      'Fixed Fury playing no animation when Werewolf landed on a non-Druid class (e.g. Warlock). Fury\'s multi-hit handler is hardcoded to Druid in the D2R engine — same family as Zeal (Paladin) and Strafe (Amazon) — so even though the wolf form\'s animation was preserved, no swing or hit ever fired',
      'Pinned Fury and Shock Wave to Druid alongside the existing Strafe/Zeal/Sacrifice pins. Whenever Werewolf travels to another class, Fury is dropped and replaced by a substitute on the Druid tree (no orphaned form-only skill stranded with no wolf form to use it in). Same treatment for Shock Wave + Werebear',
    ],
  },
  {
    version: 'v0.221',
    date: 'April 2026',
    tagline: 'Shapeshift attack animations restored to vanilla',
    notes: [
      'Fixed shapeshift-form attacks playing the wrong animation when Werewolf/Werebear landed on a non-Druid class. Rabies, Hunger, and other form attacks now keep their vanilla wolf/bear animations regardless of host class — the form model owns the animation, not the base class model',
    ],
  },
  {
    version: 'v0.22',
    date: 'April 2026',
    tagline: 'Shapeshift overhaul — forms, attacks, and Lycanthropy travel together',
    notes: [
      'Shapeshift skills now follow whichever class gets Werewolf or Werebear, instead of being stranded on Druid. If your Sorceress gets Werewolf, she also gets Fury, Feral Rage, and Rabies',
      'Wolf-only attacks (Feral Rage, Fury, Rabies) follow Werewolf; bear-only attacks (Maul, Shock Wave) follow Werebear; Fire Claws, Hunger, and Lycanthropy can land with either form',
      'Cross-class melee skills on the form-host class are now usable while shifted — your shapeshifter Sorceress can swing Bash as a bear',
      'Each shapeshift attack skill now has a 50% drop chance per seed, matching how Zeal/Leap/Whirlwind already worked. Adds variety to which form attacks any given seed actually gives you',
      'Tiger Strike, Cobra Strike, and Phoenix Strike are now blocked while shifted — their charge-up mechanic can\'t release in wolf/bear form, so they\'d just stack uncastable charges',
    ],
  },
  {
    version: 'v0.214',
    date: 'April 2026',
    tagline: 'Controller skill tree fix + Remove Teleport option retired',
    notes: [
      'Controller skill tree menus now show the shuffled trees correctly — D2R loads a separate set of skill tree backgrounds in controller mode (with prerequisite arrows baked in), and those weren\'t being regenerated. Gamepad players were seeing vanilla arrows pointing at the wrong skills',
      'Removed the "Remove Teleport from skill pool" option',
    ],
  },
  {
    version: 'v0.213',
    date: 'April 2026',
    tagline: 'Synergies now work across all skill types',
    notes: [
      'Fixed synergies silently doing nothing on many skills — skills like Cleave, Bash, most auras, many passives, and summon bonuses had their named synergies point at skills that had been shuffled to other classes, so pouring points into the listed synergy skill did nothing. Synergies are now wired correctly across every skill',
    ],
  },
  {
    version: 'v0.212',
    date: 'April 2026',
    tagline: 'Real substitutes for dropped skills',
    notes: [
      'Fixed phantom tree slots — when a hardcoded skill (Zeal, Leap, Whirlwind, Dragon Flight, Fend, Inferno, Arctic Blast) lost its 50% coin flip, or when Teleport was excluded, the vacated slot previously had no icon or tooltip in-game. Dropped skills now get a real, functional substitute: another pool skill is cloned into the vacated row so the slot has a working icon, tooltip, and cast behavior',
      'Substitutes can cause the same skill to appear on two classes at once (e.g., Charged Bolt on both Amazon and Barbarian). A skill will never appear twice on the same class',
      'Zeal animation fix — hardcoded-animation skills (Zeal, Leap, Whirlwind, etc.) now animate correctly when kept on their native class',
    ],
  },
  {
    version: 'v0.211',
    date: 'April 2026',
    tagline: 'Season Beta Race retune',
    notes: [
      'Season Beta Race preset retuned based on race feedback: chat stays on, /players set to 1, XP boost lowered to 1.5× over Acts I–II, starting Horadric Cube removed',
      'New option: "Remove Teleport from skill pool" — drops Teleport from the shuffle entirely (Sorceress slot filled by a duplicate pool skill). On by default in the Season Beta Race preset',
      '/players input removed from the generator form (can still be driven via URL params for programmatic use)',
    ],
  },
  {
    version: 'v0.21',
    date: 'April 2026',
    tagline: 'Astral Wayfarer tuning for beta race',
    notes: [
      'Astral Wayfarer: +15% Faster Run/Walk is now an opt-in toggle (off by default on the Season Beta Race preset)',
      'Season Beta Race: Astral Wayfarer required level raised from 6 to 18',
      'Teleport skill and Astral Wayfarer repair/recharge costs reset to vanilla values',
      'Pestilence: gentler per-act poison ramp (+10 min / +15 max per act instead of +15 / +30); Act 5 now 85-150 over 8s (was 105-210)',
      'Pestilence: poison damage now scales with difficulty (×1.5 in Nightmare, ×2 in Hell) so it stays relevant as monster physical damage ramps up',
    ],
  },
  {
    version: 'v0.2',
    date: 'April 2026',
    tagline: 'Post-beta polish and stability pass',
    notes: [
      'No game mechanic changes — all 14 mutations behave identically to v0.15',
      'Pestilence: corrected card description to match actual antidote drop behavior (no gameplay change)',
      'Full traffic-spike optimization sweep under stress-test harness (faster mod generation under load)',
      'Open Graph preview images unified across all four pages; fixed broken challenge preview',
      'Footer refined: removed border, dropped redundant divider, added fade-to-black gradient',
      'Challenge page: removed redundant divider below How It Works',
    ],
  },
  {
    version: 'v0.15',
    date: 'April 2026',
    tagline: 'Home preview refresh and beta-launch polish',
    notes: [
      'Home page now previews the active mutation pair and themed week name instead of the raw seed number',
      '"Play The Challenge" CTA on the home page links straight through to the full weekly challenge',
      'The Horde: pack size and XP gain softened for a less punishing density curve',
      'Pestilence: smoother poison ramp across acts and broader monster coverage (no more blank poison slots)',
      'Hardcoded-class skills (Zeal, bow skills, etc.) now stay with their original class during shuffling',
      'Beta launch polish: legal footer, per-IP rate limit, proper OG image and favicon',
    ],
  },
  {
    version: 'v0.14',
    date: 'April 2026',
    tagline: 'Weekly challenge polish',
    notes: [
      'Live countdown to the next weekly challenge seed',
      'Install instructions now appear on the challenge page after generating',
      'Challenge settings (players, XP, teleport staff) shown alongside the weekly seed',
      'Weekly challenge now resets at midnight Pacific time (was midnight UTC)',
      'Improved typography, contrast, and mobile support on the challenge page',
    ],
  },
  {
    version: 'v0.13',
    date: 'April 2026',
    tagline: 'XP options and weekly challenge system',
    notes: [
      'XP multiplier option — scale experience gain per act',
      'Horadric Cube starting item option',
      'Weekly challenge seed system',
      'Performance improvements to mod generation',
    ],
  },
];

/** The entries public at `now`: every entry whose publishAt has passed (or has none). */
export function publishedChangelog(now: Date = new Date()): ChangelogEntry[] {
  return CHANGELOG.filter(e => !e.publishAt || new Date(e.publishAt).getTime() <= now.getTime());
}

/** Most recent public release — used by OG previews and navigation badges. */
export function latestChangelog(now: Date = new Date()): ChangelogEntry {
  return publishedChangelog(now)[0];
}
