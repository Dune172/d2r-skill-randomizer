import type { MutationContext } from './index';

/**
 * Lovestruck (mutation 25): every new character wears a Promise Ring, a unique ring with
 * charges of Attract. The player casts it like any charged skill (a right-click skill, no
 * mana): the monster they pick becomes the target of every monster near it, for 12 seconds
 * on Normal (the game shortens it on Nightmare and Hell). A vendor recharges the ring with
 * a repair.
 *
 * The ring casts a copy of Attract, appended after every other skills.txt row, because the
 * shuffle can drop Attract and give its row to another skill, and because its level 24 would
 * become the ring's level requirement. Apart from that and the recharge price it is the
 * game's Attract, with its own name, text and icon. The copy has no class, so no tree, save
 * or +class-skills item sees it. Attract has no damage missile, which is what makes skill
 * copies risky elsewhere (merc-skill-copies.ts).
 *
 * Boss pack leaders, random or named, can't be attracted and don't turn on the target; their
 * followers, Soulmates partners included, can and do (D2MOO SKILLS_SrvDo059_Attract,
 * SKILLS_CanSwitchAi).
 */
export const RING_SKILL_SOURCE = 'Attract';
export const RING_SKILL = 'D2RR Attract';
const RING_SKILL_DESC = 'd2rr attract';
export const RING_NAME = 'Promise Ring';
const RING_CODE = 'rin';
const UNIQUE_QUALITY = '7';
/** The ring's charges, and the level Attract is cast at. */
export const RING_CHARGES = 10;
export const RING_SKILL_LEVEL = 1;
/** Gold for a full recharge, before a small share of the ring's price. Part used costs its share. */
export const RECHARGE_GOLD = 5000;

type Table = { headers: string[]; rows: string[][] };
const col = (t: Table, file: string, name: string) => {
  const i = t.headers.indexOf(name);
  if (i === -1) throw new Error(`Lovestruck: ${file} has no ${name} column`);
  return i;
};
const onto = (from: Table, row: string[], to: Table) => to.headers.map(h => { const i = from.headers.indexOf(h); return i === -1 ? '' : row[i] ?? ''; });

export function applyLovestruck(ctx: MutationContext): void {
  const { skills, skilldesc, vanillaSkills, vanillaSkilldesc, ringIconCel } = ctx;
  if (!skilldesc || !vanillaSkills || !vanillaSkilldesc || ringIconCel === undefined) {
    throw new Error('Lovestruck: skilldesc.txt, the vanilla skill tables and the icon are required');
  }
  if (skills.rows.some(r => r[0] === RING_SKILL)) throw new Error('Lovestruck: applied twice');
  const source = vanillaSkills.rows.find(r => r[0] === RING_SKILL_SOURCE);
  const sourceDesc = source && vanillaSkilldesc.rows.find(r => r[0] === source[col(vanillaSkills, 'skills.txt', 'skilldesc')]);
  if (!source || !sourceDesc) throw new Error(`Lovestruck: ${RING_SKILL_SOURCE} not found`);

  const skillId = skills.rows.length;
  const row = onto(vanillaSkills, source, skills);
  const put = (name: string, v: string) => { row[col(skills, 'skills.txt', name)] = v; };
  row[0] = RING_SKILL;
  put('*Id', String(skillId)); // the game reads the physical row; *Id is a label
  put('charclass', '');
  put('skilldesc', RING_SKILL_DESC);
  for (const c of ['reqskill1', 'reqskill2', 'reqskill3']) put(c, '');
  put('reqlevel', '1');
  // Recharging (a vendor repair) costs "cost add" plus a share of the ring's price.
  // Attract's 32,000 gold is out of reach for a new character.
  put('cost mult', '64');
  put('cost add', String(RECHARGE_GOLD));
  skills.rows.push(row);

  const desc = onto(vanillaSkilldesc, sourceDesc, skilldesc);
  const putDesc = (name: string, v: string) => { desc[col(skilldesc, 'skilldesc.txt', name)] = v; };
  desc[0] = RING_SKILL_DESC;
  for (const c of ['SkillPage', 'SkillRow', 'SkillColumn', 'ListRow']) putDesc(c, '0');
  putDesc('IconCel', String(ringIconCel));
  if (skilldesc.headers.includes('HireableIconCel')) putDesc('HireableIconCel', '0');
  skilldesc.rows.push(desc);

  addRing(ctx, skillId);
}

function addRing(ctx: MutationContext, skillId: number): void {
  const { uniqueitems: ui, charstats: cs } = ctx;
  const u = ui.headers.map(() => '');
  const put = (name: string, v: string) => { u[col(ui, 'uniqueitems.txt', name)] = v; };
  put('index', RING_NAME);
  put('version', '100');
  // Spawnable at level 1: the only unique ring a new character's item can be (Hollow Shell).
  put('spawnable', '1');
  // Otherwise a second player's ring could not exist in the same game.
  put('nolimit', '1');
  put('rarity', '1');
  put('lvl', '1');
  put('lvl req', '1');
  put('code', RING_CODE);
  put('cost mult', '1');
  put('cost add', '1');
  // "charged": par = skill row, min = charges, max = skill level.
  put('prop1', 'charged');
  put('par1', String(skillId));
  put('min1', String(RING_CHARGES));
  put('max1', String(RING_SKILL_LEVEL));
  if (ui.headers.includes('*eol')) put('*eol', '0');
  ui.rows.push(u);

  const c = (name: string) => col(cs, 'charstats.txt', name);
  for (const row of cs.rows) {
    const cls = row[c('class')];
    if (!cls || cls === 'Expansion') continue;
    const slot = Array.from({ length: 10 }, (_, i) => i + 1).find(i => { const v = row[c(`item${i}`)]; return !v || v === '0'; });
    if (slot === undefined) throw new Error(`Lovestruck: ${cls} has no free starting item slot`);
    row[c(`item${slot}`)] = RING_CODE;
    row[c(`item${slot}loc`)] = 'rrin';
    row[c(`item${slot}count`)] = '1';
    row[c(`item${slot}quality`)] = UNIQUE_QUALITY;
  }
}

/** The controller file with an entry for the ring skill's row: Attract's own, under a new name. */
export function controllerSettingsWithRingSkill(json: string, skillId: number): string {
  const settings = JSON.parse(json) as { controllerskilldata: { name: string; id: number }[] };
  const source = settings.controllerskilldata.find(e => e.name === 'Attract');
  if (!source) throw new Error('Lovestruck: no Attract in controllerskillsettings.json');
  if (settings.controllerskilldata.some(e => e.id === skillId)) throw new Error(`Lovestruck: controller id ${skillId} is taken`);
  settings.controllerskilldata.push({ ...source, name: 'D2RR_Attract', id: skillId });
  return JSON.stringify(settings);
}
