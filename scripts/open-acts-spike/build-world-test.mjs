// TEST-ONLY mod d2rr_world_test: the Expedition go/no-go session (named monsters and
// dungeon entrances in new places). Runs the real shuffle modules on the vanilla tables,
// on the first seed whose result puts every check near a waypoint. Monsters have 1 HP and
// deal no attack damage, and characters run fast without tiring.
// Also writes the test character (level 1, every waypoint, all difficulties) and
// world-test.json, the answers check-world.mjs grades against.
// With --guests it writes d2rr_guests_test instead: only the doors, with dungeons from other
// acts behind them (dungeon-guests.ts).
// Usage: node build-world-test.mjs <modsDir> [--guests]
import fs from 'fs';
import path from 'path';
import { load, root } from '../lib/load-ts.mjs';
import { readStats, withStats } from './save-stats.mjs';

const args = process.argv.slice(2), GUESTS_MODE = args.includes('--guests');
const [modsDir] = args.filter(a => a !== '--guests');
if (!modsDir || !fs.existsSync(modsDir)) throw new Error('usage: node build-world-test.mjs <modsDir> [--guests]');
const MOD = GUESTS_MODE ? 'd2rr_guests_test' : 'd2rr_world_test';
const NAME = 'Explorer';

const { loadTxtFile, serializeTxtFile } = load('src/lib/data-loader.ts');
const { shuffleNamedMonsters, NAMED_MONSTER_SLOTS } = load('src/lib/randomizer/named-monsters.ts');
const { ENTRANCES, shuffleEntrances, UNKNOWN_DUNGEON } = load('src/lib/randomizer/entrance-shuffle.ts');
const { planGuests, applyGuests, dungeonInside } = load('src/lib/randomizer/dungeon-guests.ts');
const { cainClues } = load('src/lib/randomizer/clues.ts');
const { applyDialogue } = load('src/lib/randomizer/open-acts/hints.ts');
const { bountyTargets } = load('src/lib/bounties.ts');
const { patchStarterSave, d2sChecksum, startSkillSlot } = load('src/lib/randomizer/open-acts/starter-save.ts');
const json = p => JSON.parse(fs.readFileSync(path.join(root, 'data', p), 'utf8').replace(/^\uFEFF/, ''));
const strings = json('local/strings/monsters.json');
const nameOf = key => strings.find(e => e.Key === key)?.enUS ?? key;

function build(seed) {
  const t = Object.fromEntries(['monstats', 'superuniques', 'levels'].map(f => [f, loadTxtFile(`${f}.txt`)]));
  const graphics = json('hd/character/monsters.json');
  const named = shuffleNamedMonsters({ seed, ...t, graphics, monstats2: loadTxtFile('monstats2.txt'), missiles: loadTxtFile('missiles.txt') });
  return { seed, t, graphics, named, links: shuffleEntrances(seed, t.levels, UNKNOWN_DUNGEON.key) };
}

/** What the session needs close to a waypoint; see README "World test session". */
function suitable({ named, links }) {
  const door = dungeon => links.find(l => l.entrance.dungeon === dungeon).leadsTo;
  const at = slot => named.moves.find(m => m.slot.superunique === slot);
  const actOf = m => m && NAMED_MONSTER_SLOTS.find(s => s.superunique === m.monster).act;
  return door(9).dungeon === 8                               // Den of Evil: from the Cold Plains
    && door(8).dungeon !== 8 && door(18).field !== 17 && door(20).field !== 6
    && [43, 44].includes(links.find(l => l.leadsTo.dungeon === 56).entrance.field) // Halls of the Dead
    && door(94).field !== 80 && door(94).dungeon >= 94       // Kurast Bazaar: another two-exit temple
    && door(114).dungeon !== 114
    && actOf(at('Bishibosh')) > 1                            // Cold Plains: small, from another act
    && [1, 2, 3].includes(actOf(at('Megaflow Rectifier')))   // Frigid Highlands: large, from another act
    && ['Bishibosh', 'Ancient Kaa the Soulless', 'Witch Doctor Endugu'].includes(at('Dac Farren')?.monster); // own pack type
}
/** One door per kind of dungeon and place, each in a field with a waypoint. */
function suitableGuests(plan, links) {
  const inside = vanilla => dungeonInside(plan, links.find(l => l.entrance.dungeon === vanilla).leadsTo.dungeon);
  const place = vanilla => links.find(l => l.entrance.dungeon === vanilla).leadsTo.dungeon;
  const some = (doors, ok) => doors.some(d => place(d) !== inside(d) && ok(inside(d), place(d)));
  const cave = g => [9, 11, 12].includes(g), temple = g => g >= 95 && g <= 99, crypt = g => g === 18 || g === 19;
  return some([9], g => g === 55)                           // Cold Plains: Stony Tomb, the case that crashed
    && some([56, 62, 65], g => cave(g))                     // Act II: a cave with two floors
    && some([94, 95, 96, 97], (g, p) => crypt(g) && p >= 95) // Kurast: a maze where a small temple was
    && some([10, 11, 20], g => temple(g))                   // Act I: a fixed-map temple
    && some([10, 11, 20], g => g === 86)                    // Act I: Swampy Pit, two floors
    && some([114, 116, 119], g => g === 84);                // Act V: Arachnid Lair, exit in slot 1
}
let world;
for (let seed = 1; seed <= 500000 && GUESTS_MODE && !world; seed++) {
  const plan = planGuests(seed);
  if (!plan.some(g => g.host < 20 && g.guest === 55) || !plan.some(g => g.host > 100 && g.guest === 84)) continue;
  const levels = loadedLevels(), links = shuffleEntrances(seed, levels, UNKNOWN_DUNGEON.key);
  if (!suitableGuests(plan, links)) continue;
  const t = { monstats: loadTxtFile('monstats.txt'), superuniques: loadTxtFile('superuniques.txt'), levels, lvlmaze: loadTxtFile('lvlmaze.txt'), lvlprest: loadTxtFile('lvlprest.txt') };
  applyGuests(plan, t, UNKNOWN_DUNGEON.key);
  world = { seed, t, plan, links, graphics: json('hd/character/monsters.json'), named: { moves: [] } };
}
for (let seed = 1; seed <= 20000 && !world && !GUESTS_MODE; seed++) {
  // Entrances are cheap, monsters are not: only build seeds whose doors already fit.
  const links = shuffleEntrances(seed, loadedLevels());
  if (links.find(l => l.entrance.dungeon === 9).leadsTo.dungeon !== 8) continue;
  const w = build(seed);
  if (suitable(w)) world = w;
}
function loadedLevels() {
  loadedLevels.base ??= loadTxtFile('levels.txt');
  return { headers: loadedLevels.base.headers, rows: loadedLevels.base.rows.map(r => [...r]) };
}
if (!world) throw new Error('no seed puts every check near a waypoint');

const { monstats, superuniques, levels, lvlmaze, lvlprest } = world.t;
const set = (t, r, c, v) => { const i = t.headers.indexOf(c); if (i < 0) throw new Error(`no column ${c}`); r[i] = v; };
for (const r of monstats.rows) {
  if (!r[0] || r[0] === 'Expansion') continue;
  monstats.headers.forEach((h, i) => {
    if (r[i] === '') return;
    if (/^(minHP|maxHP|MinHP\((N|H)\)|MaxHP\((N|H)\))$/.test(h)) r[i] = '1';
    else if (/^AC(\((N|H)\))?$/.test(h) || /^(A1|A2|S1|El1|El2|El3)M(in|ax)D(\((N|H)\))?$/.test(h)) r[i] = '0';
  });
}
const charstats = loadTxtFile('charstats.txt');
for (const r of charstats.rows) if (r[0] && r[0] !== 'Expansion') {
  set(charstats, r, 'WalkVelocity', '14'); set(charstats, r, 'RunVelocity', '20'); set(charstats, r, 'RunDrain', '0');
}
const locales = Object.keys(strings[0]).filter(k => k !== 'id' && k !== 'Key');
strings.push({ id: UNKNOWN_DUNGEON.id, Key: UNKNOWN_DUNGEON.key, ...Object.fromEntries(locales.map(l => [l, UNKNOWN_DUNGEON.text])) });

// Cain's clues and the bounty list, as a site mod writes them (no quest items are shuffled here).
const bounty = bountyTargets(world.seed).map(t => {
  const move = world.named.moves.find(m => m.monster === t.superunique);
  return { name: t.name, act: move?.slot.act ?? t.act, place: move?.slot.place ?? t.place, moved: !!move };
});
const cain = cainClues({ seed: world.seed, clues: true, bounty, moved: [], doors: world.links, quest: null });
const vo = json('local/strings/vo.json');
if (!GUESTS_MODE) applyDialogue(vo, cain); // the clues don't know about guests yet

// ── the character ──────────────────────────────────────────────────────────
const saveFile = patchStarterSave(fs.readFileSync(path.join(root, 'data/starter-saves/barbarian.d2s')),
  { name: NAME, startSkillSlot: null, openActs: [2, 3, 4, 5], rescueCain: true });
saveFile[21] = 10; // Normal and Nightmare finished: Hell selectable
for (let d = 0; d < 3; d++) for (let bit = 0; bit <= 38; bit++) saveFile[701 + 8 + d * 24 + 2 + (bit >> 3)] |= 1 << (bit & 7);
saveFile.writeUInt32LE(d2sChecksum(saveFile), 12);

// Hell needs more than a level 1 character with a starting axe: 1 HP becomes about 42 there.
// The Hand Axe both characters start with hits for 250 or more (the field is one byte).
const weapons = loadTxtFile('weapons.txt');
const axe = weapons.rows.find(r => r[weapons.headers.indexOf('code')] === 'hax');
for (const [c, v] of Object.entries({ mindam: 250, maxdam: 255, speed: -40, rangeadder: 4 })) set(weapons, axe, c, String(v));
const veteran = Buffer.from(saveFile);
veteran.fill(0, 299, 315); veteran.write('Veteran', 299, 'latin1');
const tough = withStats(veteran, {
  level: 80, experience: Number(loadTxtFile('experience.txt').rows.find(r => r[0] === '80')[1]),
  mana: 2000 * 256, maxmana: 2000 * 256,
  strength: 200, dexterity: 200, vitality: 200, hitpoints: 5000 * 256, maxhp: 5000 * 256, stamina: 1000 * 256, maxstamina: 1000 * 256,
});

// Skill points, by row order within the class. Berserk's magic damage is for physical immunes.
const VETERAN_SKILLS = {
  Bash: 1, 'Double Swing': 1, Stun: 1, Concentrate: 1, Howl: 1, Taunt: 1, Shout: 1, Leap: 10, 'Leap Attack': 5, 'Battle Orders': 5,
  'Axe Mastery': 10, 'Increased Stamina': 1, 'Increased Speed': 10, 'Iron Skin': 1, 'Natural Resistance': 3, Whirlwind: 20, Berserk: 20,
};
const skillsTxt = loadTxtFile('skills.txt');
const slots = tough.indexOf('if', readStats(tough).end, 'latin1') + 2;
for (const [skill, points] of Object.entries(VETERAN_SKILLS)) tough[slots + startSkillSlot(skillsTxt.headers, skillsTxt.rows, 'bar', skill)] = points;
tough.writeUInt32LE(d2sChecksum(tough), 12);

// ── write ──────────────────────────────────────────────────────────────────
const modDir = path.join(modsDir, MOD), mpq = path.join(modDir, `${MOD}.mpq`);
const put = (rel, body) => { const f = path.join(mpq, 'data', rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); };
for (const [name, t] of Object.entries({ monstats, superuniques, levels, charstats, weapons, ...(GUESTS_MODE && { lvlmaze, lvlprest }) })) put(`global/excel/${name}.txt`, serializeTxtFile(t.headers, t.rows));
put('hd/character/monsters.json', JSON.stringify(world.graphics, null, 2));
put('local/lng/strings/monsters.json', '\uFEFF' + JSON.stringify(strings, null, 2).replace(/\n/g, '\r\n'));
put('local/lng/strings/vo.json', '\uFEFF' + JSON.stringify(vo, null, 2).replace(/\n/g, '\r\n'));
put('global/DataVersionBuild.txt', fs.readFileSync(path.join(root, 'data', 'dataversionbuild.txt'), 'utf8').trim());
fs.writeFileSync(path.join(mpq, 'modinfo.json'), JSON.stringify({ name: MOD, savepath: MOD }));
fs.mkdirSync(path.join(modDir, 'starter-saves'), { recursive: true });
fs.writeFileSync(path.join(modDir, 'starter-saves', `${NAME}.d2s`), saveFile);
fs.writeFileSync(path.join(modDir, 'starter-saves', 'Veteran.d2s'), tough);

const ids = new Map(monstats.rows.filter(r => r[0] !== 'Expansion').map((r, i) => [r[0], i]));
const answers = {
  seed: world.seed, character: NAME,
  doors: world.links.map(l => ({ act: l.entrance.act, field: l.entrance.field, fieldName: l.entrance.fieldName, vanilla: l.entrance.dungeon, dungeon: l.leadsTo.dungeon, dungeonName: l.leadsTo.dungeonName, ...guestOf(l.leadsTo) })),
  monsters: world.named.moves.map(m => ({
    areas: m.slot.areas, place: m.slot.place, name: nameOf(m.nameKey), was: nameOf(superVanilla(m.slot.superunique)),
    row: ids.get(m.id), pack: ids.get(`${m.id}m`) ?? null, level: m.level,
  })),
};
/** The dungeon a player finds there, and the level its stairs lead down to. */
function guestOf({ dungeon }) {
  if (!world.plan) return {};
  const guest = dungeonInside(world.plan, dungeon), name = ENTRANCES.find(e => e.dungeon === guest).dungeonName;
  const c = n => levels.headers.indexOf(n), row = levels.rows.find(r => Number(r[c('Id')]) === dungeon);
  const fields = new Set(world.links.map(l => l.entrance.field));
  const down = [0, 1, 2, 3, 4, 5, 6, 7].map(i => Number(row[c(`Vis${i}`)])).find(to => to && !fields.has(to) && to !== 5);
  return { guest, dungeonName: name, second: down ?? null };
}
function superVanilla(key) { return loadTxtFile('superuniques.txt').rows.find(r => r[0] === key)[1]; }
fs.writeFileSync(path.join(modDir, 'world-test.json'), JSON.stringify(answers, null, 1));
console.log(`wrote ${modDir} (seed ${world.seed})`);
if (!GUESTS_MODE) for (const [key, line] of Object.entries(cain)) console.log(`  ${key}: ${line}`);
for (const d of answers.doors) console.log(`  ${d.act}  ${d.fieldName} -> ${d.dungeonName}${d.vanilla === d.dungeon && !(d.guest && d.guest !== d.dungeon) ? ' (unchanged)' : ''}${d.guest && d.guest !== d.dungeon ? ` (inside level ${d.dungeon}${d.second ? `, stairs to ${d.second}` : ''})` : ''}`);
for (const m of answers.monsters) console.log(`  ${m.place}: ${m.name} (was ${m.was})${m.pack ? ' + own pack' : ''}`);
