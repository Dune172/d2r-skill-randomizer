import type { ChangelogEntry } from './entries';

/**
 * Notes for what is still in playtest (src/lib/playtest.ts), shown nowhere yet. At the release,
 * turn them into one entry of entries.ts, and put back:
 * - the FAQ answer below
 * - the two passages on stand-ins and partner skills in the off-class skills guide (commit abdab3f)
 */
export const EXPEDITION_FAQ = {
  q: 'What is the Expedition preset?',
  text: 'Expedition is an experimental preset that changes the world as well as your character. It shuffles the quest items across Acts I to III like Open Acts, moves ordinary monsters between acts, and makes 28 named monsters such as Bishibosh, Fangskin and Pindleskin trade places, each at the level of its new home. Loot stays with the place, and quest monsters such as the Countess never move. Dungeon doors change too: 25 side dungeons and the Underground Passage trade entrances within their act, so the cave in the Blood Moor could lead to the Mausoleum. Thirteen of them can even be in another act, so the cave in the Cold Plains could hold the Stony Tomb. Enemies inside match the level of the door. Going back out returns you to the door you came in by, and you can always walk on to the next area. Play one of the starter characters in the download, as with Open Acts. The townspeople of Acts I to III give clues when you ask them for gossip: which region holds something you need, and which one to leave until you are stronger. Deckard Cain names places to skip, says where some doors lead (or, if you leave the dungeon doors alone, where some named monsters went), and ends every line with where to begin and what to leave for last. Each person says one thing per visit to town, so ask again after you have been out. Only the subtitles change; the voices still speak the original lines. You can also set the goal to a bounty hunt, where you kill any five of seven named monsters before Baal. The Seed Tracker, linked under the download button, is a page for noting what you find; it never shows answers. Each of these is also a separate option on the Generate page and in the Class Builder. You can race an Expedition seed too: turn on Race Mode, and everyone on that seed gets the same doors, monsters, clues and bounties, with no spoiler file in the download. These options are not available in challenges yet.',
};

export const EXPEDITION_CHANGELOG: ChangelogEntry[] = [
  {
    version: 'v0.381',
    date: 'January 2027',
    tagline: 'No more skills your class can’t use',
    notes: [
      'A Barbarian could end up with Dragon Claw, which needs claws he can’t wear. When a seed leaves a skill out, another skill stands in for it, and that could be one that only works on its own class: claw skills, kicks, Leap, Whirlwind, Double Swing or a shapeshift attack. Stand-ins are now always skills that work on any class',
      'Skills that do nothing alone now always share a class with one they work with. Golem Mastery comes with a golem, Summon Resist with skeletons or a golem, Enhanced Entropy with a Miasma skill or Abyss, and the Warlock’s Demonic Mastery, Death Mark, Blood Oath, Engorge, Blood Boil and Consume with a demon to use them on',
      'The Class Builder warns you when one of those skills is missing its partner',
      'Playing a seed from the Generate page or the Class Builder? Finish that character on the mod you have. Most seeds now make different skill trees, so a new download would scramble that character’s skills',
      'The January challenge and Archipelago rooms keep their skill trees. Challenges use the new rules from February',
      'The winter snow in Act I no longer glares around your character. The light you carry is dimmer and less shiny on it, and reaches just as far. New downloads have this, and the January challenge is safe to download again to get it',
    ],
  },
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
];
