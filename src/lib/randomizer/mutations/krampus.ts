import type { MutationContext } from './index';
import { balanceEnemy } from '../enemy-balance';

/**
 * Krampus Is Coming — Krampus takes over one superunique in every act.
 *
 * New spawn points need map edits (superuniques are placed by level presets via
 * hcIdx), so Krampus replaces existing superuniques in place: same spot, same hcIdx,
 * new monster. Acts I, II, III and V give up a non-quest superunique. Act IV's only
 * superuniques are the Chaos Sanctuary seal bosses; Krampus takes Lord De Seis's seal.
 * Diablo comes from opening the seals, and Krampus keeps De Seis's superunique slot,
 * so anything tied to that boss's death still fires when Krampus dies.
 *
 * Where he is stays off the site (registry, tips, changelog): players find him.
 *
 * THE MONSTER. Each Krampus is a new monstats row, built the way the enemy shuffle
 * builds its clones (balanceEnemy): the goat-demon donor (goatman1–5, the variant
 * nearest in level) keeps its coefficients, AI and animations, and takes the
 * replaced superunique's own monster's Normal level, so monlvl scales it to the
 * spot it guards. Nightmare/Hell superuniques use area level anyway. On top:
 *  - four times the life (min/max HP in every difficulty);
 *  - the replaced monster's experience, so XP stays tuned to the area;
 *  - his minions are a matching balanced goat-man row rather than more Krampuses,
 *    named "Krampus's Helper";
 *  - his own monprop.txt row per act (d2rr_krampus<act>): a Holy Freeze aura that
 *    chills and slows everyone near him, and a chance to lob Fire Blast bombs (the
 *    Assassin's Fire Trauma) when he attacks, as if throwing nasty things out of his
 *    sack, and his curse (CURSE). The skill levels climb with the act and the difficulty. These are
 *    item stats (aura, att-skill) given to a monster; mercenaries are monsters and
 *    use the same stats from their gear. NOT SEEN IN PLAY yet.
 * MonStatsEx still points at the donor's monstats2 row, as enemy-shuffle clones do,
 * so collision, modes and SD graphics are the goatman's.
 *
 * THE LOOK. The new rows start mapped to the donor's HD token. src/lib/krampus-assets.ts
 * then points the Krampus rows at the d2rr_krampus unit (an enlarged goatman with a
 * gift stack on its back, data/krampus/) when that unit matches the game build.
 *
 * THE SUPERUNIQUE. Name → "Krampus" (D2RR_Krampus, added to the monster strings),
 * fixed modifiers Cold Enchanted (frost nova on death), Cursed and Extra Strong,
 * and a treasure class that drops that act boss's haul twice (D2RR Krampus Sack - <boss
 * TC>, Picks -2: the sack bursts open), Terror Zone columns included where vanilla has them.
 *
 * THE PRESENT. Every new character starts with a Wrapped Present: a new unique small
 * charm (lvl 1, so a starting cm1 of unique quality rolls it; Annihilus needs item
 * level 110) in its first free charstats item slot. Its name string and HD inventory
 * art ship from src/lib/krampus-assets.ts. Cubed on its own it unwraps into a random
 * unique at item level 50 (Nightmare): a cubemain recipe whose output is an item TYPE,
 * as vanilla's Savage Polearm recipe outputs "pole". The type is a new itemtypes row,
 * Gift Pool (gift), made a parent of weapons, armor, rings and amulets (their free
 * Equiv2), so one roll covers all four. Right-click can't do it: item use effects are
 * hard-coded per item kind. A base with no unique at that level comes out rare, as a
 * failed unique drop does. NOT SEEN IN GAME yet.
 *
 * PRESENTS DROP. Krampus 1 in 10; act bosses (and Nihlathak) and superuniques in
 * Nightmare and Hell 1 in 100; every other monster, and Normal bosses, 1 in 10,000.
 * The present is a treasure class that drops cm1 at unique 1024 (always unique; the
 * Wrapped Present is the only cm1 unique below item level 110). Every treasure class
 * a monster or superunique names, plus the rest of its upgrade group, gets it without
 * moving other drop rates:
 *  - negative Picks (each entry drops Prob times): a "1 in N" entry inserted FIRST
 *    with Picks one more negative, so every original entry still drops exactly as
 *    before (a short negative count can stop before the last entries);
 *  - positive Picks: every weight (and NoDrop) scaled by the same integer, keeping
 *    their ratios, plus the present at weight m, so a kill rolls it at about the
 *    target. Other outcomes lose about the target / Picks of their share.
 * Not carry-one, so presents stack up; whether a second one in the same game still
 * rolls unique is NOT SEEN IN GAME.
 */

export const KRAMPUS_NAME_KEY = 'D2RR_Krampus';
export const KRAMPUS_HELPER_KEY = 'D2RR_KrampusHelper';
const KRAMPUS_MODS = ['18', '7', '5']; // cold (Cold Enchanted), curse (Cursed), strong (Extra Strong)
const HP_MULT = 4;
/**
 * His colour. A superunique's whole body is coloured by entry Utrans of
 * hd/global/palette/randtransforms.json, over its clan colour; he used to keep the
 * replaced superunique's, so he was green, cyan or blue. Entry 28 is plain in vanilla and
 * frost-white in the copy the mod ships (scripts/build-krampus-assets.mjs). Its only
 * vanilla user, Nihlathak, moves to 27, which is plain too. NOT SEEN IN GAME yet.
 */
export const KRAMPUS_UTRANS = '28';
const PLAIN_UTRANS = '27';
const UTRANS_COLS = ['Utrans', 'Utrans(N)', 'Utrans(H)'];
export const krampusMonprop = (act: number) => `d2rr_krampus${act}`;
/**
 * Holy Freeze aura level and Fire Blast (chance %, level) by difficulty (Normal,
 * Nightmare, Hell), then act (I-V). His own level and life already follow the spot:
 * Normal uses the replaced monster's level (2, 16, 23, 30, 43 across the acts),
 * Nightmare and Hell the area level.
 */
export const AURA = { skill: 'Holy Freeze', level: [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [11, 12, 13, 14, 15]] };
export const BOMBS = { skill: 'Fire Trauma', chance: 20, level: [[2, 4, 6, 8, 10], [11, 13, 15, 17, 19], [20, 22, 24, 26, 28]] };
/**
 * His curse. The Cursed modifier (Mod 7) casts skill id 66, Amplify Damage in vanilla, but
 * the shuffle puts another skill at that row (Multiple Shot on seed 24066), so it does
 * nothing; it stays for the "Cursed" label. This hit-skill is the same curse with the
 * modifier's own odds (75% per hit) and level (monster level / 5 + 1), by id looked up in
 * the shuffled skills.txt. The level only sets range and duration. NOT SEEN IN PLAY yet.
 */
export const CURSE = { skill: 'Amplify Damage', chance: 75, level: [[1, 4, 5, 7, 9], [8, 9, 10, 11, 13], [14, 16, 16, 17, 18]] };
const MONPROP_DIFFS = ['', ' (N)', ' (H)'];
export const SACK_TC = (tc: string) => `D2RR Krampus Sack - ${tc}`;
const SACK_PICKS = 2;
export const PRESENT_NAME = 'Wrapped Present';
const PRESENT_CODE = 'cm1';
/** Stats: magic find only (+10%). */
export const PRESENT_PROPS: readonly [string, string, string][] = [['mag%', '10', '10']];
const UNIQUE_QUALITY = '7';
export const GIFT_TYPE = 'gift';
/**
 * The tooltip line telling players to cube it: a text-only stat (descfunc 19, no value,
 * as Forgotten Arts' synergy lines), a property for it, and that property on the present.
 * The text is item-names string PRESENT_HINT_KEY (src/lib/krampus-assets.ts).
 */
export const PRESENT_HINT_STAT = 'd2rr_present_hint';
export const PRESENT_HINT_PROPERTY = 'd2rr-present-hint';
export const PRESENT_HINT_KEY = 'D2RR_PresentHint';
/** Treasure class that always drops a Wrapped Present, and its "1 in N" wrappers. */
export const PRESENT_TC = 'D2RR Wrapped Present';
export const presentChanceTc = (n: number) => `${PRESENT_TC} 1 in ${n}`;
/** Per-kill chance of a present: Krampus, Nightmare/Hell bosses, everything else. */
export const PRESENT_ODDS = { krampus: 10, boss: 100, monster: 10000 } as const;
/** Monsters treated as bosses (with every superunique) in Nightmare and Hell. */
export const PRESENT_BOSSES = ['andariel', 'duriel', 'mephisto', 'diablo', 'baalcrab', 'nihlathakboss'];
/** Item level of the unique a Wrapped Present unwraps into (Nightmare). */
export const GIFT_LEVEL = 50;
const GIFT_PARENTS = ['weap', 'armo', 'ring', 'amul'];
const DONOR_FAMILY = 'goatman1';

interface Spawn { superunique: string; act: number; tc: [string, string, string] }

export const KRAMPUS_SPAWNS: readonly Spawn[] = [
  { superunique: 'Bishibosh',   act: 1, tc: ['Andariel', 'Andariel (N)', 'Andariel (H)'] },
  { superunique: 'Beetleburst', act: 2, tc: ['Duriel - Base', 'Duriel (N) - Base', 'Duriel (H) - Base'] },
  { superunique: 'Stormtree',   act: 3, tc: ['Mephisto', 'Mephisto (N)', 'Mephisto (H)'] },
  { superunique: 'Lord De Seis', act: 4, tc: ['Diablo', 'Diablo (N)', 'Diablo (H)'] },
  { superunique: 'Frozenstein', act: 5, tc: ['Baal', 'Baal (N)', 'Baal (H)'] },
];

export const krampusId = (act: number) => `d2rr_krampus${act}`;
export const krampusMinionId = (act: number) => `d2rr_krampusgoat${act}`;

const TC_COLS: readonly (readonly [string, string])[] = [
  ['TC', 'TC Desecrated'], ['TC(N)', 'TC(N) Desecrated'], ['TC(H)', 'TC(H) Desecrated'],
];
const HP_COLS = ['minHP', 'maxHP', 'MinHP(N)', 'MaxHP(N)', 'MinHP(H)', 'MaxHP(H)'];
const EXP_COLS = ['Exp', 'Exp(N)', 'Exp(H)'];

type Monster = Record<string, string>;
const n = (v: string | undefined) => Number(v) || 0;

export function applyKrampus(ctx: MutationContext): void {
  const graphics = ctx.monsterGraphics;
  if (!graphics) throw new Error('Krampus: monster graphics map is required');
  const { headers: mh, rows: mr } = ctx.monstats;
  const { headers: sh, rows: sr } = ctx.superuniques;
  for (const c of ['Id', '*hcIdx', 'BaseId', 'Level', 'NameStr', 'minion1', 'minion2', ...HP_COLS, ...EXP_COLS]) {
    if (!mh.includes(c)) throw new Error(`Krampus: monstats.txt has no ${c} column`);
  }
  for (const c of ['Superunique', 'Name', 'Class', 'Mod1', 'Mod2', 'Mod3', ...UTRANS_COLS, ...TC_COLS.flat()]) {
    if (!sh.includes(c)) throw new Error(`Krampus: superuniques.txt has no ${c} column`);
  }
  const tcNames = new Set(ctx.treasureclass.rows.map(r => r[0]));
  if (tcNames.has(SACK_TC(KRAMPUS_SPAWNS[0].tc[0]))) throw new Error('Krampus: applied twice');
  for (const s of [BOMBS.skill, CURSE.skill]) allowProc(ctx, s);
  for (const spawn of KRAMPUS_SPAWNS) addMonprop(ctx, spawn.act);
  const sackTc = sackTreasureClass(ctx, tcNames);
  addPresentHint(ctx);
  addPresent(ctx);
  addPresentRecipe(ctx);
  addPresentTreasureClasses(ctx);

  const record = (row: string[]): Monster => Object.fromEntries(mh.map((h, i) => [h, row[i] ?? '']));
  const byId = new Map(mr.map(r => [r[0], record(r)]));
  if (byId.has(krampusId(1))) throw new Error('Krampus: applied twice');
  const donors = mr.map(record).filter(m => m.BaseId === DONOR_FAMILY && m.Id.startsWith('goatman'));
  if (!donors.length) throw new Error('Krampus: no goatman rows in monstats.txt');
  let nextIndex = Math.max(...mr.map(r => n(r[mh.indexOf('*hcIdx')]))) + 1;

  const append = (m: Monster) => {
    m['*hcIdx'] = String(nextIndex++);
    mr.push(mh.map(h => m[h] ?? ''));
  };

  for (const row of sr) {
    for (const c of UTRANS_COLS) if (row[sh.indexOf(c)] === KRAMPUS_UTRANS) row[sh.indexOf(c)] = PLAIN_UTRANS;
  }
  for (const spawn of KRAMPUS_SPAWNS) {
    const su = sr.find(r => r[sh.indexOf('Superunique')] === spawn.superunique);
    if (!su) throw new Error(`Krampus: superunique ${spawn.superunique} not found`);
    const dest = byId.get(su[sh.indexOf('Class')]);
    if (!dest) throw new Error(`Krampus: ${spawn.superunique}'s class ${su[sh.indexOf('Class')]} not found`);
    const donor = [...donors].sort((a, b) =>
      Math.abs(n(a.Level) - n(dest.Level)) - Math.abs(n(b.Level) - n(dest.Level)) || (a.Id < b.Id ? -1 : 1))[0];

    const minion = balanceEnemy(donor, dest);
    minion.Id = krampusMinionId(spawn.act);
    minion.NameStr = KRAMPUS_HELPER_KEY;
    minion.NextInClass = '';
    append(minion);
    graphics[minion.Id] = graphics[donor.Id] ?? donor.Id;

    const krampus = balanceEnemy(donor, dest);
    krampus.Id = krampusId(spawn.act);
    krampus.NameStr = KRAMPUS_NAME_KEY;
    krampus.NextInClass = '';
    krampus.minion1 = minion.Id;
    krampus.minion2 = '';
    for (const c of HP_COLS) krampus[c] = String(Math.round(n(krampus[c]) * HP_MULT));
    for (const c of EXP_COLS) krampus[c] = dest[c];
    krampus.MonProp = krampusMonprop(spawn.act);
    append(krampus);
    graphics[krampus.Id] = graphics[donor.Id] ?? donor.Id;

    su[sh.indexOf('Class')] = krampus.Id;
    su[sh.indexOf('Name')] = KRAMPUS_NAME_KEY;
    ['Mod1', 'Mod2', 'Mod3'].forEach((c, i) => { su[sh.indexOf(c)] = KRAMPUS_MODS[i]; });
    for (const c of UTRANS_COLS) su[sh.indexOf(c)] = KRAMPUS_UTRANS;
    TC_COLS.forEach(([col, desecrated], d) => {
      const tc = spawn.tc[d];
      if (!tcNames.has(tc)) throw new Error(`Krampus: treasure class ${tc} not found`);
      su[sh.indexOf(col)] = sackTc(tc);
      // Terror Zones: vanilla fills only some of these. Keep the boss haul there too.
      if (su[sh.indexOf(desecrated)]) {
        const zoned = `${tc} Desecrated`;
        su[sh.indexOf(desecrated)] = sackTc(tcNames.has(zoned) ? zoned : tc);
      }
    });
  }
  addPresentDrops(ctx);
}

/** Row index (= skill id) of a skill in this seed's reordered skills.txt. */
function skillId(ctx: MutationContext, name: string): string {
  const i = ctx.skills.rows.findIndex(r => r[0] === name);
  if (i === -1) throw new Error(`Krampus: skill ${name} not found`);
  return String(i);
}

/**
 * Lets a skill be cast by a "chance to cast" stat. The game skips any skill whose
 * ItemEffect is empty (D2MOO SKILLITEM_HandleItemEffectSkill); vanilla Fire Blast's is,
 * so until v76 Krampus never threw a bomb. 1 means "as the skill normally casts". Nothing
 * but these stats reads the column.
 */
function allowProc(ctx: MutationContext, name: string): void {
  const c = ctx.skills.headers.indexOf('ItemEffect');
  if (c === -1) throw new Error('Krampus: skills.txt has no ItemEffect column');
  const row = ctx.skills.rows[Number(skillId(ctx, name))];
  if (!row[c] || row[c] === '0') row[c] = '1';
}

/** monprop.txt row d2rr_krampus<act>: Holy Freeze aura, Fire Blast on attack and Amplify Damage on hit, per difficulty. */
function addMonprop(ctx: MutationContext, act: number): void {
  const { headers: ph, rows: pr } = ctx.monprop;
  if (!ph.length) throw new Error('Krampus: monprop.txt is required');
  const id = krampusMonprop(act);
  if (pr.some(r => r[0] === id)) throw new Error('Krampus: applied twice');
  const col = (name: string) => { const i = ph.indexOf(name); if (i === -1) throw new Error(`Krampus: monprop.txt has no ${name} column`); return i; };
  const row = ph.map(() => '');
  row[0] = id;
  if (ph.includes('*eol')) row[col('*eol')] = '0';
  const aura = skillId(ctx, AURA.skill), bombs = skillId(ctx, BOMBS.skill), curse = skillId(ctx, CURSE.skill);
  MONPROP_DIFFS.forEach((d, k) => {
    const set = (slot: number, prop: string, par: string, min: number, max: number) => {
      row[col(`prop${slot}${d}`)] = prop;
      row[col(`chance${slot}${d}`)] = '100';
      row[col(`par${slot}${d}`)] = par;
      row[col(`min${slot}${d}`)] = String(min);
      row[col(`max${slot}${d}`)] = String(max);
    };
    set(1, 'aura', aura, AURA.level[k][act - 1], AURA.level[k][act - 1]);
    // Skill-on-event properties: par = skill, min = chance %, max = skill level.
    set(2, 'att-skill', bombs, BOMBS.chance, BOMBS.level[k][act - 1]);
    set(3, 'hit-skill', curse, CURSE.chance, CURSE.level[k][act - 1]);
  });
  pr.push(row);
}

/** A wrapper per boss treasure class that drops it SACK_PICKS times. Returns the name for a TC. */
function sackTreasureClass(ctx: MutationContext, tcNames: Set<string>): (tc: string) => string {
  const { headers: th, rows: tr } = ctx.treasureclass;
  const col = (name: string) => { const i = th.indexOf(name); if (i === -1) throw new Error(`Krampus: treasureclassex.txt has no ${name} column`); return i; };
  const made = new Set<string>();
  return (tc: string) => {
    const name = SACK_TC(tc);
    if (!made.has(name)) {
      const row = th.map(() => '');
      row[0] = name;
      // Negative: drop each entry Prob times. A 1-in-10 present first, then the haul twice.
      row[col('Picks')] = String(-(SACK_PICKS + 1));
      row[col('Item1')] = presentChanceTc(PRESENT_ODDS.krampus);
      row[col('Prob1')] = '1';
      row[col('Item2')] = tc;
      row[col('Prob2')] = String(SACK_PICKS);
      if (th.includes('*eol')) row[col('*eol')] = '0';
      tr.push(row);
      tcNames.add(name);
      made.add(name);
    }
    return name;
  };
}

/** The text-only stat and property behind the present's "cube it" tooltip line. */
function addPresentHint(ctx: MutationContext): void {
  const { itemstatcost: isc, properties: pr } = ctx;
  if (!isc?.headers.length || !pr?.headers.length) throw new Error('Krampus: itemstatcost.txt and properties.txt are required');
  if (isc.rows.some(r => r[0] === PRESENT_HINT_STAT) || pr.rows.some(r => r[0] === PRESENT_HINT_PROPERTY)) throw new Error('Krampus: applied twice');
  const append = (t: { headers: string[]; rows: string[][] }, cells: Record<string, string>) => {
    const row = t.headers.map(() => '');
    for (const [c, v] of Object.entries(cells)) {
      const i = t.headers.indexOf(c);
      if (i === -1) throw new Error(`Krampus: no ${c} column`);
      row[i] = v;
    }
    t.rows.push(row);
  };
  const idCol = isc.headers.indexOf('*ID');
  const id = Math.max(...isc.rows.map(r => Number(r[idCol]) || 0)) + 1;
  if (id >= 511) throw new Error('Krampus: no saved stat id left for the present hint');
  append(isc, {
    Stat: PRESENT_HINT_STAT, '*ID': String(id), 'Send Bits': '1', 'Save Bits': '1', 'Save Add': '0', Add: '0',
    Multiply: '0', descpriority: '1', descfunc: '19', descval: '0', descstrpos: PRESENT_HINT_KEY,
    descstrneg: PRESENT_HINT_KEY, '*eol': '0',
  });
  append(pr, { code: PRESENT_HINT_PROPERTY, '*Id': String(pr.rows.length), '*Enabled': '1', func1: '1', stat1: PRESENT_HINT_STAT, '*eol': '0' });
}

/** The Wrapped Present unique small charm, and one in every class's starting items. */
function addPresent(ctx: MutationContext): void {
  const { headers: uh, rows: ur } = ctx.uniqueitems;
  if (!uh.length) throw new Error('Krampus: uniqueitems.txt is required');
  if (ur.some(r => r[0] === PRESENT_NAME)) throw new Error('Krampus: applied twice');
  const ucol = (name: string) => { const i = uh.indexOf(name); if (i === -1) throw new Error(`Krampus: uniqueitems.txt has no ${name} column`); return i; };
  const u = uh.map(() => '');
  const put = (name: string, v: string) => { u[ucol(name)] = v; };
  put('index', PRESENT_NAME);
  put('version', '100');
  // Spawnable so the starting unique roll (and present drops) can pick it; lvl 1 so it
  // is the only cm1 unique a low-level roll can make. Not carry-one: presents drop.
  put('spawnable', '1');
  // The game won't generate a unique that already exists in the game unless nolimit is
  // set. Every character carries its starting present, so without this a dropped present
  // could not roll the unique and would fall back to a magic small charm: the likely
  // reason no present dropped from Krampus in game (2026-11-29).
  put('nolimit', '1');
  put('rarity', '1');
  put('lvl', '1');
  put('lvl req', '1');
  put('code', PRESENT_CODE);
  put('cost mult', '1');
  put('cost add', '1');
  put('invfile', 'invchm');
  [...PRESENT_PROPS, [PRESENT_HINT_PROPERTY, '1', '1'] as const].forEach(([prop, min, max], i) => { put(`prop${i + 1}`, prop); put(`min${i + 1}`, min); put(`max${i + 1}`, max); });
  if (uh.includes('*eol')) put('*eol', '0');
  ur.push(u);

  const { headers: ch, rows: cr } = ctx.charstats;
  const ccol = (name: string) => { const i = ch.indexOf(name); if (i === -1) throw new Error(`Krampus: charstats.txt has no ${name} column`); return i; };
  for (const row of cr) {
    const cls = row[ccol('class')];
    if (!cls || cls === 'Expansion') continue;
    const slot = Array.from({ length: 10 }, (_, i) => i + 1).find(i => { const v = row[ccol(`item${i}`)]; return !v || v === '0'; });
    if (slot === undefined) throw new Error(`Krampus: ${cls} has no free starting item slot`);
    row[ccol(`item${slot}`)] = PRESENT_CODE;
    row[ccol(`item${slot}loc`)] = '';
    row[ccol(`item${slot}count`)] = String(ctx.presentCount ?? 1);
    row[ccol(`item${slot}quality`)] = UNIQUE_QUALITY;
  }
}

type Table = { headers: string[]; rows: string[][] };

/**
 * The Wrapped Present as an item in an Open Acts starter save (src/lib/randomizer/open-acts/
 * save-item.ts), read from the mod's own tables after applyKrampus: its unique id (row
 * position not counting the "Expansion" separator, as the *ID column numbers them) and
 * each property's stat with that stat's save encoding.
 */
export function presentSaveItem(t: { uniqueitems: Table; itemstatcost: Table; properties: Table }) {
  const real = t.uniqueitems.rows.filter(r => r[0] && r[0] !== 'Expansion');
  const uniqueId = real.findIndex(r => r[0] === PRESENT_NAME);
  if (uniqueId < 0) throw new Error('Krampus: no Wrapped Present in uniqueitems.txt');
  const col = (tb: Table, name: string) => { const i = tb.headers.indexOf(name); if (i === -1) throw new Error(`Krampus: no ${name} column`); return i; };
  const stats = [...PRESENT_PROPS, [PRESENT_HINT_PROPERTY, '1', '1'] as const].map(([prop, min, max]) => {
    if (min !== max) throw new Error(`Krampus: ${prop} must be a fixed value to go in a save`);
    const p = t.properties.rows.find(r => r[col(t.properties, 'code')] === prop);
    if (!p || p[col(t.properties, 'func1')] !== '1') throw new Error(`Krampus: property ${prop} is not a plain stat`);
    const stat = p[col(t.properties, 'stat1')];
    const s = t.itemstatcost.rows.find(r => r[col(t.itemstatcost, 'Stat')] === stat);
    if (!s) throw new Error(`Krampus: no stat ${stat}`);
    if (s[col(t.itemstatcost, 'Save Param Bits')]) throw new Error(`Krampus: stat ${stat} has a parameter`);
    return {
      id: Number(s[col(t.itemstatcost, '*ID')]),
      bits: Number(s[col(t.itemstatcost, 'Save Bits')]),
      add: Number(s[col(t.itemstatcost, 'Save Add')] || 0),
      value: Number(min),
    };
  });
  return { code: PRESENT_CODE, level: 1, quality: 7 as const, uniqueId, picture: 0, stats };
}

/** The Gift Pool item type and the cube recipe that unwraps a Wrapped Present into a random unique. */
function addPresentRecipe(ctx: MutationContext): void {
  const { cubemain, itemtypes } = ctx;
  if (!cubemain?.headers.length || !itemtypes?.headers.length) throw new Error('Krampus: cubemain.txt and itemtypes.txt are required');
  const tcol = (name: string) => { const i = itemtypes.headers.indexOf(name); if (i === -1) throw new Error(`Krampus: itemtypes.txt has no ${name} column`); return i; };
  if (itemtypes.rows.some(r => r[tcol('Code')] === GIFT_TYPE)) throw new Error('Krampus: applied twice');
  const type = itemtypes.headers.map(() => '');
  type[tcol('ItemType')] = 'Gift Pool';
  type[tcol('Code')] = GIFT_TYPE;
  // A grouping type only: no treasure classes of its own (TreasureClass 0), never a base.
  for (const [col, v] of [['Repair', '0'], ['Body', '0'], ['Throwable', '0'], ['Reload', '0'], ['ReEquip', '0'],
    ['AutoStack', '0'], ['Rare', '1'], ['Normal', '0'], ['Beltable', '0'], ['TreasureClass', '0'], ['Rarity', '3'], ['VarInvGfx', '0']] as const) {
    if (itemtypes.headers.includes(col)) type[tcol(col)] = v;
  }
  if (itemtypes.headers.includes('*eol')) type[tcol('*eol')] = '0';
  itemtypes.rows.push(type);
  for (const code of GIFT_PARENTS) {
    const row = itemtypes.rows.find(r => r[tcol('Code')] === code);
    if (!row) throw new Error(`Krampus: item type ${code} not found`);
    const free = ['Equiv1', 'Equiv2'].find(c => !row[tcol(c)]);
    if (!free) throw new Error(`Krampus: item type ${code} has no free Equiv slot`);
    row[tcol(free)] = GIFT_TYPE;
  }

  const ccol = (name: string) => { const i = cubemain.headers.indexOf(name); if (i === -1) throw new Error(`Krampus: cubemain.txt has no ${name} column`); return i; };
  const recipe = cubemain.headers.map(() => '');
  recipe[ccol('description')] = `${PRESENT_NAME} -> random Nightmare-level unique`;
  recipe[ccol('enabled')] = '1';
  recipe[ccol('version')] = '100';
  recipe[ccol('numinputs')] = '1';
  // The present itself, by its unique name (Forgotten Arts' recipes name uniques the
  // same way), so no other unique small charm (Annihilus) can be unwrapped by mistake.
  recipe[ccol('input 1')] = PRESENT_NAME;
  recipe[ccol('output')] = `"${GIFT_TYPE},uni"`;
  recipe[ccol('lvl')] = String(GIFT_LEVEL);
  if (cubemain.headers.includes('*eol')) recipe[ccol('*eol')] = '0';
  cubemain.rows.push(recipe);
}

/**
 * The always-a-present treasure class and its "1 in N" wrappers.
 *
 * They go at the top of the file (after the first row, whose id 0 the game treats as no
 * treasure class). The game resolves an entry's name while reading the file from top to
 * bottom (D2MOO DATATBLS_LoadTreasureClassExTxt), so it silently ignores an entry naming a
 * class defined further down; vanilla never has one. Until v76 these rows were last, and
 * only Krampus's sacks, which come after them, could drop presents.
 */
function addPresentTreasureClasses(ctx: MutationContext): void {
  const { headers: th, rows: tr } = ctx.treasureclass;
  const col = (name: string) => { const i = th.indexOf(name); if (i === -1) throw new Error(`Krampus: treasureclassex.txt has no ${name} column`); return i; };
  if (tr.some(r => r[0] === PRESENT_TC)) throw new Error('Krampus: applied twice');
  const add = (name: string, cells: Record<string, string>) => {
    const row = th.map(() => '');
    row[0] = name;
    for (const [c, v] of Object.entries(cells)) row[col(c)] = v;
    if (th.includes('*eol')) row[col('*eol')] = '0';
    tr.splice(at++, 0, row);
  };
  let at = 1;
  // Unique 1024: always unique, and the Wrapped Present is the only cm1 unique it can be.
  add(PRESENT_TC, { Picks: '1', Unique: '1024', Item1: PRESENT_CODE, Prob1: '1' });
  for (const n of new Set(Object.values(PRESENT_ODDS))) {
    add(presentChanceTc(n), { Picks: '1', NoDrop: String(n - 1), Item1: PRESENT_TC, Prob1: '1' });
  }
}

/**
 * Present drops in every treasure class a monster or superunique names (and the rest of
 * its upgrade group): 1 in 100 for Nightmare/Hell bosses and superuniques, 1 in 10,000
 * for everything else. Krampus's sacks already carry 1 in 10.
 */
function addPresentDrops(ctx: MutationContext): void {
  const { headers: th, rows: tr } = ctx.treasureclass;
  const col = (name: string) => { const i = th.indexOf(name); if (i === -1) throw new Error(`Krampus: treasureclassex.txt has no ${name} column`); return i; };
  const byName = new Map(tr.map(r => [r[0], r]));
  const odds = new Map<string, number>(); // treasure class -> 1 in N (smallest N wins)
  const want = (tc: string, n: number) => {
    if (!tc || tc.startsWith(SACK_TC(''))) return;
    if (!byName.has(tc)) throw new Error(`Krampus: treasure class ${tc} not found`);
    odds.set(tc, Math.min(odds.get(tc) ?? Infinity, n));
  };
  const { headers: mh, rows: mr } = ctx.monstats;
  const tcCols = mh.filter(h => /^TreasureClass/.test(h));
  for (const row of mr) {
    const boss = PRESENT_BOSSES.includes(row[0]);
    for (const c of tcCols) {
      const nightmareOrHell = /\((N|H)\)$/.test(c);
      want(row[mh.indexOf(c)], boss && nightmareOrHell ? PRESENT_ODDS.boss : PRESENT_ODDS.monster);
    }
  }
  const { headers: sh, rows: sr } = ctx.superuniques;
  for (const row of sr) {
    for (const c of sh.filter(h => /^TC/.test(h))) {
      want(row[sh.indexOf(c)], /^TC\((N|H)\)/.test(c) ? PRESENT_ODDS.boss : PRESENT_ODDS.monster);
    }
  }
  // A monster above its treasure class's level is upgraded within the group, so the
  // whole group gets the same odds.
  const groupOf = (r: string[]) => r[col('group')];
  for (const [tc, n] of [...odds]) {
    const g = groupOf(byName.get(tc)!);
    if (!g) continue;
    for (const r of tr) if (groupOf(r) === g && !r[0].startsWith(SACK_TC(''))) want(r[0], n);
  }

  const slots = Array.from({ length: 10 }, (_, i) => i + 1);
  for (const [tc, n] of odds) {
    const row = byName.get(tc)!;
    const used = slots.filter(i => row[col(`Item${i}`)]);
    if (used.length >= slots.length) throw new Error(`Krampus: treasure class ${tc} has no free item slot`);
    const picks = Number(row[col('Picks')]) || 0;
    if (picks < 0) {
      // Each entry drops Prob times, in order, until |Picks| drops: insert the present
      // first and count it, so every original entry still drops as before.
      for (let i = used.length; i >= 1; i--) {
        row[col(`Item${i + 1}`)] = row[col(`Item${i}`)];
        row[col(`Prob${i + 1}`)] = row[col(`Prob${i}`)];
      }
      row[col('Item1')] = presentChanceTc(n);
      row[col('Prob1')] = '1';
      row[col('Picks')] = String(picks - 1);
    } else {
      // Weighted picks. With total weight W (items + NoDrop) scaled by k and the present
      // at weight m, one pick finds it with m / (kW + m), a kill with about Picks times
      // that. Scale up (m = 1) when Picks / W is above the target, else raise m.
      const weight = (Number(row[col('NoDrop')]) || 0) + used.reduce((t, i) => t + (Number(row[col(`Prob${i}`)]) || 0), 0);
      const p = Math.max(1, picks), target = 1 / n;
      let k = 1, m = 1;
      if (p / weight >= target) k = Math.max(1, Math.round(p / (target * weight)));
      else m = Math.max(1, Math.round((target * weight) / p));
      if (k > 1) {
        if (row[col('NoDrop')]) row[col('NoDrop')] = String(Number(row[col('NoDrop')]) * k);
        for (const i of used) row[col(`Prob${i}`)] = String((Number(row[col(`Prob${i}`)]) || 0) * k);
      }
      row[col(`Item${used.length + 1}`)] = PRESENT_TC;
      row[col(`Prob${used.length + 1}`)] = String(m);
    }
  }
}

/** Monster ids whose HD token src/lib/krampus-assets.ts swaps to the Krampus unit. */
export const KRAMPUS_IDS: readonly string[] = KRAMPUS_SPAWNS.map(s => krampusId(s.act));
