/**
 * The one line shown after a mod is made: "Your Barbarian has Blizzard."
 *
 * Reads the preview the page already has, so it costs no request and changes nothing in
 * the mod. Callers must not show it in Race Mode, where the trees stay hidden.
 *
 * Only skills in KNOWN can be named. They are ones most players know by name, and they
 * work on any class on their own. Left out on purpose: skills that stay on their class
 * (HARDCODED_CLASS_SKILLS in randomizer/skill-placer.ts), skills that need a partner
 * skill or an animal form, and quiet ones such as masteries and auras.
 * scripts/verify-strange-skill.mjs checks the list against the real placement rules.
 */
import type { PreviewData } from './randomizer/types';

/** Spells look odd on fighters, weapon skills on casters, summons on classes with none. */
type Kind = 'spell' | 'weapon' | 'summon';

/** In-game name → kind. */
export const KNOWN: Readonly<Record<string, Kind>> = {
  // Sorceress
  'Nova': 'spell', 'Fire Wall': 'spell', 'Chain Lightning': 'spell', 'Teleport': 'spell',
  'Glacial Spike': 'spell', 'Meteor': 'spell', 'Thunder Storm': 'spell', 'Energy Shield': 'spell',
  'Blizzard': 'spell', 'Hydra': 'spell', 'Frozen Orb': 'spell',
  // Necromancer
  'Corpse Explosion': 'spell', 'Bone Spear': 'spell', 'Bone Spirit': 'spell', 'Poison Nova': 'spell',
  'Decrepify': 'spell', 'Lower Resist': 'spell', 'Revive': 'summon', 'Iron Golem': 'summon', 'Fire Golem': 'summon',
  // Paladin
  'Blessed Hammer': 'spell', 'Fist of the Heavens': 'spell', 'Holy Shield': 'weapon',
  // Amazon
  'Lightning Fury': 'weapon', 'Guided Arrow': 'weapon', 'Multiple Shot': 'weapon', 'Valkyrie': 'summon',
  // Barbarian
  'Battle Orders': 'weapon', 'War Cry': 'weapon', 'Berserk': 'weapon',
  // Druid
  'Tornado': 'spell', 'Hurricane': 'spell', 'Armageddon': 'spell', 'Volcano': 'spell', 'Fissure': 'spell',
  'Summon Grizzly': 'summon',
  // Assassin
  'Lightning Sentry': 'spell', 'Death Sentry': 'spell', 'Mind Blast': 'spell', 'Shadow Master': 'summon',
};

const ODD_KINDS: Readonly<Record<string, readonly Kind[]>> = {
  bar: ['spell', 'summon'],
  pal: ['spell', 'summon'],
  ama: ['spell'],
  ass: ['spell'],
  sor: ['weapon', 'summon'],
  nec: ['weapon'],
  dru: ['weapon'],
  war: ['weapon'],
};

/** "Late in the tree": rows 4 to 6, which open at level 18, 24 and 30. */
const LATE_ROW = 4;

export interface StrangeSkill {
  className: string;
  skillName: string;
}

/** The oddest skill in a preview, always the same one for the same mod. Null when there isn't one. */
export function pickStrangeSkill(preview: PreviewData): StrangeSkill | null {
  if (preview.masked) return null;

  // A stand-in shows another skill's name, so its name appears twice. Skip those names.
  const count = new Map<string, number>();
  for (const cls of preview.classes) {
    for (const tab of cls.tabs) for (const s of tab.skills) count.set(s.name, (count.get(s.name) ?? 0) + 1);
  }

  let bestScore = -1;
  let best: StrangeSkill[] = [];
  for (const cls of preview.classes) {
    for (const s of cls.tabs.flatMap(tab => tab.skills)) {
      const kind = Object.hasOwn(KNOWN, s.name) ? KNOWN[s.name] : undefined;
      if (!kind || s.originalClass === cls.code || s.row < LATE_ROW || count.get(s.name) !== 1) continue;
      const score = (ODD_KINDS[cls.code]?.includes(kind) ? 10 : 0) + s.row;
      if (score > bestScore) { bestScore = score; best = []; }
      if (score === bestScore) best.push({ className: cls.name, skillName: s.name });
    }
  }
  // Ties go by seed, so the same class isn't named every time.
  return best.length ? best[(preview.seed >>> 0) % best.length] : null;
}
