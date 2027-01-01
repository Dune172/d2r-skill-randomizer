import type { MutationContext } from './index';
import { addGiftPool, GIFT_TYPE } from './gift-pool';
import { addExtraDrop, insertTreasureClasses } from './treasure-drops';

/**
 * Heartbreaker (mutation 26): monsters drop Hearts, the game's own unused body part (it
 * has finished HD art and a ground model). Three Hearts in the Horadric Cube make a Box of
 * Chocolates, and the box alone in the cube becomes a random unique weapon, armor, ring or
 * amulet around the player's level. Where the rolled base has no unique that low, the game
 * makes it a rare instead, so early boxes hold both.
 *
 * The box is a base item of its own, appended to misc.txt like Forgotten Arts' scrolls.
 */
export const HEART_CODE = 'hrt';
export const BOX_CODE = 'bxc';
export const BOX_NAME_KEY = 'D2RR_ChocolateBox';
export const HEART_HINT_KEY = 'D2RR_HeartHint';
export const BOX_HINT_KEY = 'D2RR_ChocolateBoxHint';
export const HEARTS_PER_BOX = 3;
/** The box's item level, as a percentage of the character's level. */
export const BOX_LEVEL_PERCENT = 120;
export const heartChanceTc = (n: number) => `D2RR Heart 1 in ${n}`;
/**
 * 1 in N per kill. Bosses are random uniques, Soulmates partners, superuniques and act bosses,
 * and champions too: their treasure classes share the bosses' upgrade group, so the game can
 * swap one for the other.
 */
export const HEART_ODDS = { boss: 8, monster: 250 } as const;
const ACT_BOSSES = ['andariel', 'duriel', 'mephisto', 'diablo', 'baalcrab', 'nihlathakboss'];
/** The guaranteed Teleport staff (starting-items.ts): a heart must never take its place. */
const STAFF_TC = /^TC_AstralWayfarer/;

export function applyHeartbreaker(ctx: MutationContext): void {
  const { misc, cubemain, itemtypes } = ctx;
  if (!cubemain?.headers.length || !itemtypes?.headers.length) throw new Error('Heartbreaker: cubemain.txt and itemtypes.txt are required');
  const mcol = (name: string) => { const i = misc.headers.indexOf(name); if (i === -1) throw new Error(`Heartbreaker: misc.txt has no ${name} column`); return i; };
  const codeCol = mcol('code');
  const heart = misc.rows.find(r => r[codeCol] === HEART_CODE);
  if (!heart) throw new Error('Heartbreaker: no Heart in misc.txt');
  if (misc.rows.some(r => r[codeCol] === BOX_CODE)) throw new Error('Heartbreaker: applied twice');
  const set = (row: string[], cells: Record<string, string>) => { for (const [c, v] of Object.entries(cells)) row[mcol(c)] = v; };
  // The hint replaces a line the game has no text for ("convertsto").
  set(heart, { spelldesc: '1', spelldescstr: HEART_HINT_KEY, Transmogrify: '0', TMogType: 'xxx' });
  const box = [...heart];
  set(box, { name: 'Box of Chocolates', code: BOX_CODE, namestr: BOX_NAME_KEY, spelldescstr: BOX_HINT_KEY });
  misc.rows.push(box);

  addGiftPool(itemtypes, 'Heartbreaker');
  const recipe = (cells: Record<string, string>) => {
    const row = cubemain.headers.map(() => '');
    for (const [c, v] of Object.entries({ enabled: '1', version: '100', '*eol': '0', ...cells })) {
      const i = cubemain.headers.indexOf(c);
      if (i === -1) { if (c === '*eol') continue; throw new Error(`Heartbreaker: cubemain.txt has no ${c} column`); }
      row[i] = v;
    }
    cubemain.rows.push(row);
  };
  recipe({ description: `${HEARTS_PER_BOX} Hearts -> Box of Chocolates`, numinputs: String(HEARTS_PER_BOX), 'input 1': `"${HEART_CODE},qty=${HEARTS_PER_BOX}"`, output: BOX_CODE });
  recipe({ description: 'Box of Chocolates -> random unique near your level', numinputs: '1', 'input 1': BOX_CODE, output: `"${GIFT_TYPE},uni"`, plvl: String(BOX_LEVEL_PERCENT) });

  insertTreasureClasses(ctx.treasureclass, 'Heartbreaker', Object.values(HEART_ODDS).map(n =>
    [heartChanceTc(n), { Picks: '1', NoDrop: String(n - 1), Item1: HEART_CODE, Prob1: '1' }] as const));
  addExtraDrop(ctx, {
    who: 'Heartbreaker',
    item: HEART_CODE,
    chanceTc: heartChanceTc,
    scale: 50,
    monster: (id, c) => ACT_BOSSES.includes(id) || /Champ|Unique|Quest|Herald/.test(c) ? HEART_ODDS.boss : HEART_ODDS.monster,
    superunique: () => HEART_ODDS.boss,
    skip: tc => STAFF_TC.test(tc),
  });
}
