/**
 * Shared by /mutations and the challenge pages (/archive/[challenge]).
 */

/** Hand-written strategy notes, keyed by mutation id. */
export const MUTATION_TIPS: Record<string, string[]> = {
  hyperdrive: [
    'Ranged monsters close the gap almost instantly, so standing still to cast is risky. Keep moving and fight from doorways.',
    'Crowd control (freezes, slows, stuns and knockback) is worth more than usual. Faster Hit Recovery helps you get out of hit-lock.',
    'Your own +30% movement makes town runs and backtracking quicker, which partly offsets the danger.',
  ],
  'heavy-burden': [
    'Plan for extra Strength. Heavy armor that you could normally wear at a given level may now be out of reach.',
    'Magic armor is unusually valuable: the chance-to-cast-when-hit effects grow stronger with item level, so a blue chest can beat a rare one early.',
    'Light armor with low requirements still gets the defense bonus and keeps your stat points free.',
  ],
  'hollow-shell': [
    'Keep the Hollow Locket equipped. Its regeneration is your main source of sustain, since potions cost five times as much.',
    'With half the life, burst damage is the main threat. Lightning-heavy monsters and archers deserve respect.',
    'Faster mana regeneration rewards spending mana freely between fights. Rest briefly instead of drinking.',
  ],
  bloodthirst: [
    'Spreading damage across a pack lets every monster heal back up. Finish one target before moving to the next.',
    'Burst damage and high single-target damage beat slow damage-over-time builds here.',
    'Gear with Prevent Monster Heal is worth looking for, and your hireling adds steady pressure that keeps targets from recovering.',
  ],
  'the-horde': [
    'Area damage shines. Skills that hit many monsters at once clear huge packs far faster than single-target attacks.',
    'Fight in corridors and doorways so the pack has to come to you a few at a time.',
    'Experience per kill is lower, but there are many more kills, and more monsters means more drops.',
  ],
  'glass-cannon': [
    'Fights end quickly in both directions. Kill first: everything has half its usual life.',
    'Resistances and life matter more than usual because every hit lands twice as hard.',
    'Ranged builds and anything that controls distance have a big advantage. Do not let packs surround you.',
  ],
  pestilence: [
    'Poison resistance becomes a top priority. Look for it on rings, amulets, shields and charms.',
    'Antidote potions are expensive. Keep a few for bosses and rely on resistance and Poison Length Reduced for everyday fights.',
    'Poison keeps ticking after you retreat, so drink a healing potion early rather than waiting.',
  ],
  'arcane-surge': [
    'Every skill costs two and a half times its normal mana. Mana leech, mana regeneration and Energy are worth more than usual.',
    'Elemental skills hit 50% harder, so fire, cold, lightning and poison builds get the payoff. Physical skills pay the cost with no bonus.',
    'Carry mana potions, and lean on cheap filler skills for trash monsters.',
  ],
  'house-always-wins': [
    'Gambling is the only way to upgrade weapons and armor. Spend gold at Gheed, Elzix and the other gamble vendors whenever you are in town.',
    'Starting gear, quest rewards and Charsi’s imbue have to carry you early, so use them carefully.',
    'Gold drops are massive. Keep an eye on your gold cap and visit the gamble screen before your stash fills.',
  ],
  'tempered-edge': [
    'Physical damage builds get stronger: monsters lose 40 physical resistance.',
    'Monsters that already resist an element heavily can now reach 100% and become immune. Have a second damage type, or lean on your hireling.',
    'Casters should look for -enemy resistance gear and skills that pierce resistance.',
  ],
  'titans-grip': [
    'Weapons with stat requirements deal double damage, so it pays to put more points into Strength and Dexterity.',
    'Magic weapons can roll chance-to-cast effects from a wide pool of skills, and existing procs trigger twice as often. Even casters can benefit from a good proc weapon.',
    'Proc skill level scales with item level, so weapons found later in the game cast much stronger skills.',
  ],
  'mystery-box': [
    'You will not know what a skill is until you use it. Put single points into several top-row skills early and test them.',
    'Completing the Den of Evil lets Akara reset your skills and stats once, so early mistakes can be undone.',
    'Write down what each slot turned out to be. The trees stay disguised for the whole run.',
  ],
  'dead-reckoning': [
    'Fewer stat points per level means you cannot afford to waste any. Put in exactly what your gear needs and the rest into Vitality.',
    'Items drop more often and at higher quality, so gear with stat bonuses and good charms make up the difference.',
    'Check item requirements before investing; a lucky drop may be worth reshaping your build around.',
  ],
  entropy: [
    'Equipment wears out four times as fast, and repairs cost ten times as much. Watch the durability warning icons.',
    'Carry a backup weapon on weapon swap, and keep enough gold for repairs before you buy anything else.',
    'Items that repair themselves over time or are indestructible are especially valuable.',
  ],
  molasses: [
    'Monsters are slow but every hit lands twice as hard. Kiting is the plan: attack, step back, attack again.',
    'Ranged builds and anything with knockback or slows are comfortable. Melee builds should avoid getting surrounded.',
    'Do not trade hits with bosses. Their damage is doubled too.',
  ],
  'no-guard': [
    'Defense does nothing, so monsters will hit you almost every time. Life, resistances, block chance and damage reduction are your protection.',
    'You also hit almost every time, because monsters have zero defense. Attack Rating barely matters.',
    'Skills that grant defense are removed from the trees, so you may find different skills in their place.',
  ],
  'court-of-kings': [
    'Champion and unique packs are everywhere, and many carry auras. Watch for Fanaticism, Might and Conviction.',
    'These monsters drop better items and give more experience than common monsters, so the run rewards you for fighting them.',
    'Learn the dangerous modifier combinations, such as Lightning Enchanted with Multiple Shots, and pull them away from their pack.',
  ],
  'band-of-brothers': [
    'Your hireling does the heavy lifting. Give them your best weapon and armor upgrades before your own.',
    'You gain much less life per point of Vitality, so let the hireling stand in front and support from behind.',
    'An Act II mercenary’s aura or an Act III mercenary’s spells become far more important with their boosted skill levels.',
  ],
  'krampus': [
    'Krampus is hiding somewhere in every act, and nobody is going to tell you where. Explore.',
    'Come prepared when you go looking for him, or come back later.',
    'Every new character starts with a Wrapped Present. Keep it or open it: choose when.',
  ],
  'cold-snap': [
    'Every unique and superunique bursts into a frost nova when it dies. Back off before the killing blow, or finish them from range.',
    'Every monster’s cold attacks pierce 10 of your cold resistance, even at the 75% cap, so Thawing Potions and spare cold resistance matter more than usual.',
    'Their attacks chill too, which slows you down. Don’t fight a unique pack with nowhere to retreat.',
  ],
  'holy-cow': [
    'Don’t be fooled by the cow. Each act boss fights with its own spells, so bring the resistances you would for the original.',
    'Their casts look like ordinary cow swings. Watch the ground and the missiles, because the wind-up you know is gone.',
    'Cow superuniques keep their usual enchantments and bring a herd. Fight them at a doorway instead of in the open.',
  ],
  'hunting-season': [
    'Bows, crossbows, javelins and throwing weapons hit 50% harder, so a ranged weapon is worth a look on any class.',
    'Beasts give double experience and drop better loot. Clear quill rats, spiders and bats instead of running past them.',
    'They also have 50% more life. Early on, take a pack a few at a time.',
  ],
  'soulmates': [
    'Every monster in a boss pack has a boss’s life. Pull them apart at a doorway and kill one at a time.',
    'Partners share the leader’s strength, speed and elemental damage, so read its modifiers before you fight.',
    'Each partner drops a boss’s loot, so a pack you can handle is worth the trouble.',
  ],
  'lovestruck': [
    'Put Attract on your right mouse button or a hotkey and cast it on a monster in the middle of a pack. The rest turn on it.',
    'The leader of a boss pack can’t be attracted, but its partners can, and they will fight each other.',
    'Any vendor who repairs gear can recharge the ring. A full recharge costs about 5,000 gold, so save the charges for packs you can’t handle.',
  ],
  'heartbreaker': [
    'You need the Horadric Cube from Act II to use Hearts. Pick them up from the start and keep them in your stash.',
    'Boss packs are where the Hearts are: about 1 in 8 bosses and champions drops one.',
    'A box gives an item near your own level, so open boxes as you go. At low levels some of them are rares instead of uniques.',
  ],
  'forgotten-arts': [
    'Skill trees are disabled. Buy early spell books from Akara and pick up every spell you find while exploring.',
    'Cube three matching copies into a stronger book. You keep your levels when you upgrade, so hold on to duplicates.',
    'Keep the Horadric Cube you start with close at hand; it is how your character grows.',
  ],
};
