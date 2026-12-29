/**
 * How strong an item property line is, as one number, so the item randomizer
 * (item-randomizer.ts) can swap a line for one of similar strength.
 *
 * One point is worth about 1% to all resistances. The numbers are hand-set judgements, not
 * game data: they only have to rank lines roughly right, because a swap accepts a window
 * around the old line's strength. Lines that grow with the character are read at level 60.
 * Damage, defense, attack rating and thorns use a square root, since their size in the
 * tables grows much faster than their worth (500 fire damage is not 50 times 10).
 *
 * A drawback (-3 light radius, -90% fire resistance) has a negative strength.
 */

export interface StrengthLine { code: string; par: string; min: string; max: string }

const READ_AT_LEVEL = 60;

const linear = (perPoint: number) => (n: number) => n * perPoint;
const root = (scale: number) => (n: number) => Math.sign(n) * scale * Math.sqrt(Math.abs(n));
const flat = (points: number) => () => points;

type Score = (amount: number) => number;

/** Strength by property code, from the line's average value. */
const BY_CODE: Record<string, Score> = {
  // Skills
  allskills: linear(38), fireskill: linear(11), skilltab: linear(16), skill: linear(5),
  ama: linear(32), sor: linear(32), nec: linear(32), pal: linear(32),
  bar: linear(32), dru: linear(32), ass: linear(32), war: linear(32),

  // Attributes, life, mana
  str: linear(0.5), dex: linear(0.6), vit: linear(0.6), enr: linear(0.3), 'all-stats': linear(1.8),
  hp: linear(0.35), 'hp%': linear(2), mana: linear(0.2), 'mana%': linear(1.2), stam: linear(0.05),
  regen: linear(0.6), 'regen-mana': linear(0.4), 'regen-stam': linear(0.08), stamdrain: linear(0.08),
  // Past 15% there is little left to gain (vanilla has one 100% mana steal item).
  lifesteal: n => Math.min(n, 15) * 2.2, manasteal: n => Math.min(n, 15) * 1.8, 'heal-kill': linear(0.8), 'mana-kill': linear(0.8),
  'demon-heal': linear(0.6), 'dmg-to-mana': linear(0.3),

  // Resistances, absorb, damage reduction
  'res-all': linear(1), 'res-fire': linear(0.35), 'res-cold': linear(0.3), 'res-ltng': linear(0.35),
  'res-pois': linear(0.2), 'res-mag': linear(0.8), 'res-pois-len': linear(0.1),
  'res-all-max': linear(8), 'res-fire-max': linear(2.2), 'res-cold-max': linear(2.2),
  'res-ltng-max': linear(2.2), 'res-pois-max': linear(1.5),
  'abs-fire': linear(1.2), 'abs-ltng': linear(1.2), 'abs-cold': linear(1.2), 'abs-mag': linear(1.5),
  'abs-fire%': linear(1.6), 'abs-ltng%': linear(1.6), 'abs-cold%': linear(1.6),
  'red-dmg': linear(1), 'red-mag': linear(0.8), 'red-dmg%': linear(1.6),
  nofreeze: flat(20), 'half-freeze': flat(6),

  // Defense and block
  ac: root(0.7), 'ac-miss': root(0.4), 'ac-hth': root(0.4), 'ac%': linear(0.12),
  block: linear(0.4), block2: linear(0.3), block3: linear(0.3),
  thorns: root(0.8), 'light-thorns': root(0.8),

  // Speed
  swing1: linear(0.55), swing2: linear(0.55), swing3: linear(0.55),
  cast1: linear(0.8), cast2: linear(0.8), cast3: linear(0.8),
  balance1: linear(0.4), balance2: linear(0.4), balance3: linear(0.4),
  move1: linear(0.6), move2: linear(0.6), move3: linear(0.6),

  // Damage
  'dmg%': linear(0.15), dmg: root(2.5), 'dmg-norm': root(2.5), 'dmg-min': root(2.5), 'dmg-max': root(2),
  'dmg-fire': root(1.6), 'dmg-ltng': root(1.6), 'dmg-cold': root(1.8), 'dmg-mag': root(2), 'dmg-elem': root(2.5),
  'fire-min': root(1.2), 'fire-max': root(1.2), 'ltng-min': root(1.2), 'ltng-max': root(1.2),
  'cold-min': root(1.2), 'cold-max': root(1.2), 'cold-len': flat(2),
  'pois-min': root(0.5), 'pois-max': root(0.5), 'pois-len': flat(2),
  'dmg-undead': linear(0.05), 'dmg-demon': linear(0.06), 'dmg-und': linear(0.05), 'dmg-dem': linear(0.06),
  att: root(0.7), 'att%': linear(0.08), 'att-undead': root(0.3), 'att-demon': root(0.3),
  'att-und': root(0.3), 'att-dem': root(0.3),
  crush: linear(0.8), deadly: linear(0.7), openwounds: linear(0.25), pierce: linear(0.35),
  'extra-fire': linear(1.2), 'extra-cold': linear(1.2), 'extra-ltng': linear(1.2), 'extra-pois': linear(1.2), 'extra-mag': linear(2.5),
  'pierce-fire': linear(1.4), 'pierce-cold': linear(1.4), 'pierce-ltng': linear(1.4), 'pierce-pois': linear(1.4),
  'pierce-mag': linear(3), 'pierce-dmg': linear(3),
  'ignore-ac': flat(20), 'reduce-ac': linear(0.4),
  // -N defense per hit helps the wielder.
  'dmg-ac': n => -n * 0.08,
  explosivearrow: n => 6 + n * 0.6, magicarrow: n => 4 + n * 0.4,

  // On-hit effects
  noheal: flat(8), knock: flat(4), howl: linear(0.08), slow: linear(0.4), freeze: linear(6),
  stupidity: linear(1.5), rip: flat(5), bloody: linear(1),

  // Finding things, comfort
  'mag%': linear(0.35), 'gold%': linear(0.06), light: linear(0.5), addxp: linear(4), cheap: linear(0.5),
  // Requirements: -N% helps, +N% hurts.
  ease: n => -n * 0.2,
};

/** Skills far stronger than their level says: extra points on an aura, proc or oskill. */
const STRONG_AURAS: Record<string, number> = {
  conviction: 45, fanaticism: 40, concentration: 30, might: 25, 'holy freeze': 25, 'holy shock': 20, 'holy fire': 15,
  meditation: 20, vigor: 15, defiance: 12, sanctuary: 15, redemption: 12, thorns: 8,
};
const STRONG_OSKILLS: Record<string, number> = {
  teleport: 60, 'battle orders': 30, 'battle command': 20, whirlwind: 20, 'critical strike': 10, enchant: 10,
  'fire mastery': 10, valkyrie: 10, revive: 8,
};
const STRONG_PROCS: Record<string, number> = {
  'amplify damage': 12, decrepify: 14, 'life tap': 14, 'lower resist': 12, fade: 12, venom: 4, 'mind blast': 5,
};
const STRONG_CHARGES: Record<string, number> = {
  teleport: 25, 'lower resist': 15, 'life tap': 8, decrepify: 10, revive: 6, enchant: 8, venom: 5,
};

const num = (s: string): number => {
  const n = Number(s);
  return s.trim() !== '' && Number.isFinite(n) ? n : 0;
};

/** Chance to cast: how often it fires, for a spell of that level (0 or less = by level). */
function procStrength(chance: number, level: number, skill: string, weight: number): number {
  const often = Math.min(1, chance / 25);
  return weight * Math.sqrt(often) * ((level > 0 ? level : 10) * 0.6 + 2 + (STRONG_PROCS[skill] ?? 0));
}

/**
 * The line's strength, or undefined for a code this table does not know (the test suite
 * checks that every line the randomizer can move is known).
 * `skillName` turns a line's skill reference (row number or name) into the vanilla name.
 */
export function lineStrength(line: StrengthLine, skillName: (par: string) => string): number | undefined {
  const code = line.code.toLowerCase();
  const min = num(line.min);
  const max = num(line.max);
  const amount = (min + max) / 2;
  const skill = () => skillName(line.par).toLowerCase();

  switch (code) {
    case 'hit-skill':
    case 'att-skill': return procStrength(min, max, skill(), 1);
    case 'gethit-skill': return procStrength(min, max, skill(), 0.7);
    case 'kill-skill': return procStrength(min, max, skill(), 0.5);
    case 'death-skill':
    case 'levelup-skill': return 3;
    case 'charged': return 3 + max * 0.2 + (STRONG_CHARGES[skill()] ?? 0);
    case 'oskill': return 4 + amount * 1.5 + (STRONG_OSKILLS[skill()] ?? 0);
    case 'aura': return 5 + amount * 0.8 + (STRONG_AURAS[skill()] ?? 5);
    // The param is the duration in frames, the values poison per frame (x256).
    case 'dmg-pois': return 1.2 * Math.sqrt((amount * num(line.par)) / 256);
  }

  if (code.endsWith('/lvl')) {
    const base = code.slice(0, -4);
    const score = BY_CODE[base];
    if (!score) return undefined;
    // itemstatcost op param: attack rating counts halves per level, everything else eighths.
    const per = base.startsWith('att') ? 2 : 8;
    return score(((num(line.par) || amount) / per) * READ_AT_LEVEL);
  }
  return BY_CODE[code]?.(amount);
}
