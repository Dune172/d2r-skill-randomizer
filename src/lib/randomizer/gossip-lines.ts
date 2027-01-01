/**
 * Who gossips, and which of their lines can carry a hint.
 *
 * The client keeps a table of gossip lines per townsperson (npcmenu.cpp, read from the 1.10
 * reconstruction in d2hausos; string ids named by D2MOO's StringIds.h). It draws one at random
 * for a visit to town, says the same one however often you ask, and draws again once you have
 * heard it and left. Entries can ask for a class or a quest state, so:
 *  - `keys` are the lines everyone can hear at any time;
 *  - `untilDone` are lines the game drops once that quest is finished, so a hint about it there
 *    goes away by itself;
 *  - introductions, class-only lines, lines with another quest condition and the few vo.json
 *    lines no table uses are left out.
 *
 * Cain's lines are his own (open-acts/hints.ts CAIN_GOSSIP_KEYS).
 */
export type Speaker =
  | 'Akara' | 'Gheed' | 'Kashya' | 'Charsi' | 'Warriv'
  | 'Atma' | 'Drognan' | 'Elzix' | 'Lysander' | 'Greiz' | 'Fara' | 'Geglash'
  | 'Ormus' | 'Alkor' | 'Meshif' | 'Asheara' | 'Hratli' | 'Natalya';

/** Quests whose lines retire. Tainted Sun ends once Drognan has been told. */
export type RetiringQuest = 'radament' | 'taintedSun' | 'duriel';

export interface Townsperson {
  who: Speaker;
  act: 1 | 2 | 3;
  /** 'nudge': where something you need lies. 'warn': what to leave for later. */
  role: 'nudge' | 'warn';
  keys: readonly string[];
  untilDone: Partial<Record<RetiringQuest, readonly string[]>>;
}

const person = (
  who: Speaker, act: Townsperson['act'], role: Townsperson['role'], prefix: string, lines: readonly number[],
  untilDone: Partial<Record<RetiringQuest, readonly number[]>> = {},
): Townsperson => ({
  who, act, role, keys: lines.map(n => prefix + n),
  untilDone: Object.fromEntries(Object.entries(untilDone).map(([quest, ns]) => [quest, ns.map(n => prefix + n)])),
});

export const TOWNSPEOPLE: readonly Townsperson[] = [
  person('Akara', 1, 'nudge', 'AkaraGossip', [2, 3, 4, 5, 6, 7, 8, 9, 10]),
  person('Gheed', 1, 'nudge', 'GheedGossip', [3, 4, 5, 7]),
  person('Kashya', 1, 'warn', 'KashyaGossip', [4, 6, 7, 8, 9, 10]),
  person('Charsi', 1, 'warn', 'CharsiGossip', [3, 4, 5, 6, 7]),
  person('Warriv', 1, 'warn', 'WarrivGossip', [3, 4, 5, 6, 7]),
  person('Atma', 2, 'nudge', 'AtmaGossip', [1, 2, 4, 5, 6, 7, 8], { taintedSun: [3] }),
  person('Drognan', 2, 'nudge', 'DrognanGossip', [2, 3, 5, 6, 7, 10], { taintedSun: [9], duriel: [8] }),
  person('Elzix', 2, 'nudge', 'ElzixGossip', [2, 3, 7, 8, 9, 10], { radament: [5], taintedSun: [4, 6] }),
  person('Lysander', 2, 'nudge', 'LysanderGossip', [1, 2, 3, 4, 6, 7, 8, 10], { taintedSun: [5, 9] }),
  // The game's files spell Greiz both ways.
  person('Greiz', 2, 'warn', 'GriezGossip', [1, 3, 4, 5, 6, 7, 8, 10, 11, 12], { taintedSun: [2], duriel: [9] }),
  person('Fara', 2, 'warn', 'FaraGossip', [2, 4, 5, 6, 7, 8, 9], { taintedSun: [3] }),
  person('Geglash', 2, 'warn', 'GeglashGossip', [3, 4, 5, 6, 8, 9], { taintedSun: [2, 7] }),
  person('Ormus', 3, 'nudge', 'OrmusGossip', [3, 4, 5, 7, 8, 9, 10, 11]),
  person('Alkor', 3, 'nudge', 'AlkorGossip', [2, 3, 4, 6, 7, 8, 9, 10]),
  person('Meshif', 3, 'nudge', 'MeshifAct3Gossip', [2, 3, 4, 5, 6, 7, 8, 9]),
  person('Asheara', 3, 'warn', 'AshearaGossip', [2, 3, 4, 5, 6, 7]),
  person('Hratli', 3, 'warn', 'HratliGossip', [3, 4, 5, 6, 7, 8, 9]),
  person('Natalya', 3, 'warn', 'NatalyaGossip', [1, 2, 3, 4]),
];

/**
 * How each of them puts it. {where}: "behind a door in the Dry Hills". {easy} and {hard}: names
 * of regions. Every line must stay true all game, so it compares places and never judges the
 * player: the text can't change once the mod is made.
 */
export const SAYINGS: Readonly<Record<Speaker, { nudge: string; order: string }>> = {
  Akara: { nudge: 'I have seen it in my dreams. Something you need lies {where}.', order: 'The Sight is clear on this. Go to {easy} before you set foot in {hard}.' },
  Gheed: { nudge: 'I hear things, friend, and this one is free. Something you need lies {where}.', order: 'A little free advice, friend. See {easy} before {hard}. Dead customers buy nothing.' },
  Kashya: { nudge: 'My scouts bring word. Something you need lies {where}.', order: 'My scouts search {easy} before they go anywhere near {hard}. Do the same.' },
  Charsi: { nudge: 'One of the Rogues told me something. A thing you need lies {where}.', order: "If it were me, I'd go to {easy} first. What waits in {hard} hits a lot harder." },
  Warriv: { nudge: 'The caravans carry rumors. Something you need lies {where}.', order: 'I have traveled long enough to know this. {Easy} first, and only then {hard}.' },
  Atma: { nudge: 'My guests talk when they drink. They say something you need lies {where}.', order: 'My guests say you should see {easy} before {hard}.' },
  Drognan: { nudge: 'My scrying shows me little, but this much is certain. Something you need lies {where}.', order: 'I have studied this. The evil in {hard} is greater than the evil in {easy}.' },
  Elzix: { nudge: 'I was a thief once, and I still know where to look. Something you need lies {where}.', order: 'Take it from an old bandit. Rob {easy} before you try {hard}.' },
  Lysander: { nudge: "Eh? Speak up! Oh, that. Something you need lies {where}. Now don't shake anything.", order: 'Eh? {Easy} first, I say, and {hard} after! Now let me work.' },
  Greiz: { nudge: 'My men heard this on patrol. Something you need lies {where}.', order: 'I lost good men learning this. Take {easy} before you take {hard}.' },
  Fara: { nudge: 'I pray for those who search. Something you need lies {where}.', order: 'Do not let courage blind you. {Easy} will test you, but far worse waits in {hard}.' },
  Geglash: { nudge: "I may be drunk, but I'm not deaf! Something you need lies {where}.", order: "I'd fight anything in {easy}! But {hard}? Buy me a few more drinks first." },
  Ormus: { nudge: 'Ormus speaks plainly for once. Something you need lies {where}.', order: 'Ormus sees two roads. The wise walk {easy} before {hard}.' },
  Alkor: { nudge: "You again? Fine. Something you need lies {where}. Now leave me to my potions.", order: 'Go to {easy} before {hard}, unless you want to end up in one of my jars.' },
  Meshif: { nudge: 'Sailors hear everything. Something you need lies {where}.', order: 'You test the shallows before the deep. {Easy} first, my friend, then {hard}.' },
  Asheara: { nudge: 'My Iron Wolves noticed something. A thing you need lies {where}.', order: 'My Iron Wolves charge double for {hard}. Get your practice in {easy}.' },
  Hratli: { nudge: 'I hear much at my forge. Something you need lies {where}.', order: 'Good steel is tested slowly. Try yours in {easy} before {hard}.' },
  Natalya: { nudge: 'My order watches these lands. Something you need lies {where}.', order: 'Know your enemy. Those in {hard} are stronger than those in {easy}.' },
};
