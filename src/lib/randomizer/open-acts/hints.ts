import type { ManifestEntry } from './fill';
import type { ItemCode, PoolVersion } from './pool';

/**
 * Vague quest-log hints: each key item's act, never its exact spot. They replace the
 * vanilla lines that name the vanilla locations, which would be wrong after a shuffle.
 *
 * NPC subtitles that named the vanilla spots are rewritten the same way (dialogueStrings,
 * vo.json); the voices still speak the vanilla lines. Act III's Khalim quest only shows
 * once the player enters the Great Marsh, so Cain's gossip covers every item from the start:
 * how many lie in each act, and up to pool version 2 also which ones (the Den of Evil quest-log line used to carry that summary; it is vanilla again).
 *
 * Quest-log text has no line breaks and stays under HINT_MAX_LENGTH characters, like the
 * vanilla lines (longest 173), so it fits above the Play Quest Dialogue button.
 */

export const HINT_MAX_LENGTH = 175;

const ACT_NAMES = { 1: 'Act I', 2: 'Act II', 3: 'Act III' } as const;

export interface QuestString {
  id: number;
  Key: string;
  enUS: string;
  [locale: string]: string | number;
}

function actOf(manifest: ManifestEntry[], code: ItemCode): string | null {
  const e = manifest.find(m => m.item === code);
  return e ? ACT_NAMES[e.act] : null;
}

/** English text for every quest-log key Open Acts rewrites. */
export function hintStrings(manifest: ManifestEntry[]): Record<string, string> {
  const at = (code: ItemCode) => actOf(manifest, code);
  const cube = at('box');
  const out: Record<string, string> = {};

  // Not in the shuffle when Cain starts rescued (pool version 3): his quest is done then.
  if (at('bks')) out.qstsa1q41 = `Search for the Scroll of Inifuss. It lies somewhere in ${at('bks')}.`;
  // The fillers move too, and their vanilla lines name the Barracks and Kurast's temples.
  out.qstsa1q31 = `Look for the Horadric Malus somewhere in ${at('hdm')}. Beware of the Smith in the Barracks.`;
  out.qstsa3q11 = `Search for Lam Esen's Tome. It lies somewhere in ${at('bbb')}.`;
  const viper = at('vip');
  out.qstsa2q22 = [
    cube ? `The Horadric Cube is somewhere in ${cube}.` : null,
    `The Staff of Kings is somewhere in ${at('msf')}.`,
    viper ? `The Amulet is somewhere in ${viper}.` : 'Search the Claw Viper Temple for the Amulet.',
  ].filter(Boolean).join(' ');
  out.qstsa3q21 = `Find Khalim's relics. His Eye is somewhere in ${at('qey')}.`;
  out.qstsa3q22 = `Khalim's Brain is somewhere in ${at('qbr')}.`;
  out.qstsa3q24 = `Khalim's Heart is somewhere in ${at('qhr')}.`;
  // Pool version 2: the altar's handler goes wherever the Amulet does, and the Gidbinn
  // drops from a boss.
  if (viper) out.qstsa2q32 = `Find the source of the eclipse. It lies somewhere in ${viper}.`;
  const gidbinn = at('g33');
  if (gidbinn) out.qstsa3q31 = `Look for the Gidbinn somewhere in ${gidbinn}.`;
  return out;
}

/**
 * Quest-log text for a shuffle played without hints. The vanilla lines name the vanilla
 * spots, which would now be wrong, so they say only what to look for. `pooled` holds the
 * items the shuffle moved (pool version 2 adds the Amulet and the Gidbinn).
 */
export function neutralStrings(startWithCube: boolean, pooled: ReadonlySet<ItemCode>): Record<string, string> {
  return {
    qstsa1q31: 'Look for the Horadric Malus. Its hiding place is unknown. Beware of the Smith in the Barracks.',
    qstsa3q11: "Search for Lam Esen's Tome. Its hiding place is unknown.",
    ...(pooled.has('bks') ? { qstsa1q41: 'Search for the Scroll of Inifuss. Its hiding place is unknown.' } : {}),
    qstsa2q22: [
      startWithCube ? null : 'Find the Horadric Cube.',
      'Find the Staff of Kings.',
      pooled.has('vip') ? 'Find the Amulet.' : 'Search the Claw Viper Temple for the Amulet.',
    ].filter(Boolean).join(' '),
    qstsa3q21: "Find Khalim's relics. Their hiding places are unknown.",
    qstsa3q22: "Khalim's Brain lies hidden somewhere.",
    qstsa3q24: "Khalim's Heart lies hidden somewhere.",
    ...(pooled.has('vip') ? { qstsa2q32: 'Find the source of the eclipse. Its hiding place is unknown.' } : {}),
    ...(pooled.has('g33') ? { qstsa3q31: 'Look for the Gidbinn. Its hiding place is unknown.' } : {}),
  };
}

/**
 * NPC dialogue subtitles (vo.json) that send the player to an item's vanilla spot, rewritten
 * to its shuffled act (hints on, pass the manifest) or to nowhere in particular (hints off,
 * pass null). Only the text changes: the voice still speaks the vanilla line.
 *
 * These are every line in vo.json (D2R 3.4.95032) that names where a shuffled item lies.
 * The Cube, Staff of Kings and Khalim's relics are never placed by name in dialogue. The
 * Viper Amulet (Drognan) and the Gidbinn (Cain) are, when `pooled` says they moved.
 */
export function dialogueStrings(
  manifest: ManifestEntry[] | null, pooled: ReadonlySet<ItemCode>, pool: PoolVersion = 1,
): Record<string, string> {
  const spot = (code: ItemCode) => {
    const act = manifest ? actOf(manifest, code) : null;
    return act ? `somewhere in ${act}` : 'somewhere in these lands';
  };
  return {
    // Akara, when the Search for Cain starts.
    ...(pooled.has('bks') ? {
      A1Q4AfterInitScrollAkara:
        'Tristram is too far to journey by foot...  Cain would likely be dead, when you arrived. '
        + 'However, there is a magical portal that will take you there instantly.\n\n'
        + 'To open it, one must stand within the circle of Cairn Stones and touch them in a certain order. '
        + 'The proper order is written in the runes on the Scroll of Inifuss.\n\n'
        + `The Scroll lies ${spot('bks')}. Bring it back, and I will translate the runes to unlock the Stones' mystic pattern.`,
      A1Q4EarlyReturnSAkara:
        'How will you find Cain without going to Tristram? Finding the Scroll of Inifuss is the first step '
        + `on your journey. It lies ${spot('bks')}.`,
      A1Q4EarlyReturnSKashya: `The Scroll of Inifuss lies ${spot('bks')}. It is hard to find, but you'll know it when you see it.`,
    } : {}),
    // Charsi and Cain on the Horadric Malus (vanilla: the Monastery Barracks).
    A1Q3InitCharsi:
      'When I fled the Monastery, I lost the Horadric Malus, my enchanted smithing hammer. '
      + `It has turned up ${spot('hdm')}. If you can retrieve it for me, I'll use its magic to strengthen your equipment.`,
    A1Q3EarlyReturnCain: `The Malus has eluded you so far. It lies ${spot('hdm')}, far from the Rogues' forge. Search thoroughly.`,
    // Cain on Lam Esen's Tome (vanilla: Kurast's ruined temples).
    A3Q1EarlyReturnCainAct3: `I have heard that the Black Book lies ${spot('bbb')}. Perhaps you will find it there.`,
    // Drognan on the Tainted Sun altar, and Cain on the Gidbinn (pool version 2).
    ...(pooled.has('vip') ? {
      A2Q3EarlyReturnDrognan:
        "I've discovered a reference to a similar eclipse several hundred years ago. It says that some desert-dwelling "
        + 'snake demons had erected an evil altar, which caused the sun to go black.\n\n'
        + `Perhaps we are dealing with something similar here. The source of the curse lies ${spot('vip')}.`,
    } : {}),
    ...(pooled.has('g33') ? {
      A3Q3EarlyReturnCainAct3: `Since you haven't come across the Gidbinn yet, the dagger must lie ${spot('g33')}.`,
    } : {}),
    ...(manifest ? cainGossip(manifest, pool < 3) : {}),
  };
}

/**
 * Cain's everyday gossip in Acts I–III (picked at random when you choose Talk and he has no
 * quest news). With hints on, every line tells how many of the items you need lie in each
 * act. Up to pool version 2 it also names them; from version 3 the names come only from the
 * quest log, once that item's quest starts.
 */
export const CAIN_GOSSIP_KEYS = [
  'CainGossip1', 'CainGossip2', 'CainGossip3', 'CainGossip4', 'CainGossip5',
  'CainAct2Gossip1', 'CainAct2Gossip2', 'CainAct2Gossip3', 'CainAct2Gossip4', 'CainAct2Gossip5',
  'CainAct3Gossip1', 'CainAct3Gossip2', 'CainAct3Gossip3', 'CainAct3Gossip4', 'CainAct3Gossip5', 'CainAct3Gossip6',
] as const;

const NUMBER_WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** Item names as Cain says them, in the order he lists them. */
const SPOKEN_NAMES: Partial<Record<ItemCode, string>> = {
  box: 'the Horadric Cube', msf: 'the Staff of Kings', vip: 'the Amulet of the Viper', bks: 'the Scroll of Inifuss',
  qey: "Khalim's Eye", qbr: "Khalim's Brain", qhr: "Khalim's Heart",
};

function andList(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * "two in Act I (the Staff of Kings and Khalim's Eye), none in Act II and one in Act III
 * (Khalim's Heart)", plus the total; without `named`, only the counts. Counts only the items
 * you need (key items).
 */
export function keyItemCounts(manifest: ManifestEntry[], named = true): { total: number; perAct: string } {
  const keys = manifest.filter(m => m.key);
  const order = Object.keys(SPOKEN_NAMES) as ItemCode[];
  const parts = ([1, 2, 3] as const).map(act => {
    const here = keys.filter(m => m.act === act).sort((x, y) => order.indexOf(x.item) - order.indexOf(y.item));
    const names = here.map(m => SPOKEN_NAMES[m.item] ?? m.itemName);
    return `${NUMBER_WORDS[here.length]} in ${ACT_NAMES[act]}${named && names.length ? ` (${andList(names)})` : ''}`;
  });
  return { total: keys.length, perAct: andList(parts) };
}

function cainGossip(manifest: ManifestEntry[], named: boolean): Record<string, string> {
  const { total, perAct } = keyItemCounts(manifest, named);
  const n = NUMBER_WORDS[total];
  const N = n[0].toUpperCase() + n.slice(1);
  const lines = [
    `Stay awhile and listen. ${N} of the quest items you need were scattered across the land: ${perAct}.`,
    `By my reckoning, the ${n} quest items you seek were hidden away: ${perAct}.`,
    `I have pored over the Horadric records, my friend. Of the ${n} quest items you need, there are ${perAct}.`,
    `Do not lose heart. The ${n} quest items you need are out there: ${perAct}.`,
  ];
  return Object.fromEntries(CAIN_GOSSIP_KEYS.map((key, i) => [key, lines[i % lines.length]]));
}

/**
 * Write dialogue lines into vo.json entries, in every locale (English text, like the quest
 * log). Each locale keeps its own leading number: the game reads it before the text and
 * does not show it (it appears to pace the subtitle).
 */
export function applyDialogue(entries: QuestString[], lines: Record<string, string>): void {
  const locales = Object.keys(entries[0] ?? {}).filter(k => k !== 'id' && k !== 'Key');
  for (const [key, text] of Object.entries(lines)) {
    const entry = entries.find(e => e.Key === key);
    if (!entry) throw new Error(`open-acts: vo.json has no ${key}`);
    for (const locale of locales) {
      const prefix = String(entry[locale] ?? '').match(/^\d*/)![0];
      entry[locale] = prefix + text;
    }
  }
}

/**
 * Write the hints into the game's quests.json entries, in every locale. Other languages
 * get the English hint: a hint in English beats a vanilla line that names the wrong place.
 */
export function applyHints(entries: QuestString[], hints: Record<string, string>): void {
  const locales = Object.keys(entries[0] ?? {}).filter(k => k !== 'id' && k !== 'Key');
  for (const [key, text] of Object.entries(hints)) {
    const entry = entries.find(e => e.Key === key);
    if (!entry) throw new Error(`open-acts: quests.json has no ${key}`);
    for (const locale of locales) entry[locale] = text;
  }
}
