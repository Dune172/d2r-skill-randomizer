/**
 * The townspeople's hints: node --test scripts/verify-town-gossip.mjs
 * Every line is read back as text and proven against the seed's item logic and finished tables,
 * worked out here again rather than with the code that wrote it (danger.ts, road, regionOf).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { load, root } from './lib/load-ts.mjs';

process.chdir(root);
const { loadTxtFile } = load('src/lib/data-loader.ts');
const { hostModes } = load('src/lib/randomizer/open-acts/apply.ts');
const { shuffleOpenActs } = load('src/lib/randomizer/open-acts/fill.ts');
const pool = load('src/lib/randomizer/open-acts/pool.ts');
const { CAIN_GOSSIP_KEYS, dialogueStrings } = load('src/lib/randomizer/open-acts/hints.ts');
const { ENTRANCES, shuffleEntrances } = load('src/lib/randomizer/entrance-shuffle.ts');
const { applyGuests, planGuests, withGuests, SPOTS_CLOSED_BY_GUESTS } = load('src/lib/randomizer/dungeon-guests.ts');
const { dungeonFloorLevels, matchDungeonLevels } = load('src/lib/randomizer/dungeon-levels.ts');
const { shuffleNamedMonsters } = load('src/lib/randomizer/named-monsters.ts');
const { NAMED_MONSTER_SLOTS } = load('src/lib/randomizer/named-slots.ts');
const { bountyTargets } = load('src/lib/bounties.ts');
const { dangerMap } = load('src/lib/randomizer/danger.ts');
const { SAYINGS, TOWNSPEOPLE } = load('src/lib/randomizer/gossip-lines.ts');
const { cainClues, spotPlace, townGossip } = load('src/lib/randomizer/clues.ts');

const vo = new Map(JSON.parse(fs.readFileSync('data/local/strings/vo.json', 'utf8').replace(/^\uFEFF/, '')).map(e => [e.Key, e.enUS]));
const modes = hostModes(loadTxtFile('objects.txt'));
const models = JSON.parse(fs.readFileSync('data/hd/character/monsters.json', 'utf8').replace(/^\uFEFF/, ''));
const col = (t, name) => { const i = t.headers.indexOf(name); assert.ok(i >= 0, name); return i; };

/** The tables as generate-mod.ts leaves them, for the parts that decide where and how strong things are. */
function world(seed, doorsOn, cross) {
  const t = { levels: loadTxtFile('levels.txt'), monstats: loadTxtFile('monstats.txt'), superuniques: loadTxtFile('superuniques.txt') };
  const missiles = loadTxtFile('missiles.txt'), graphics = { ...models };
  let links = doorsOn ? shuffleEntrances(seed, t.levels) : null, levels = null;
  if (links) {
    const before = cross ? dungeonFloorLevels(t.levels, t.monstats) : null;
    if (cross) {
      const plan = planGuests(seed);
      applyGuests(plan, { levels: t.levels, lvlmaze: loadTxtFile('lvlmaze.txt'), lvlprest: loadTxtFile('lvlprest.txt') });
      links = withGuests(links, plan);
    }
    levels = matchDungeonLevels({ links, ...t, graphics, guests: before ? { before, missiles } : undefined });
  }
  const { moves } = shuffleNamedMonsters({ seed, monstats: t.monstats, monstats2: loadTxtFile('monstats2.txt'), missiles, superuniques: t.superuniques,
    graphics, spellLevels: levels?.spellLevels, reserved: cross ? SPOTS_CLOSED_BY_GUESTS : new Set() });
  const moved = moves.map(m => ({ name: NAMED_MONSTER_SLOTS.find(s => s.superunique === m.monster).name, act: m.slot.act, place: m.slot.place }));
  return { t, links, moved };
}

/** levels.txt Ids by place, written out here on purpose. */
const AREAS = {
  'the Cold Plains': [3], 'the Stony Field': [4], 'the Dark Wood': [5], 'the Burial Grounds': [17], Tristram: [38], 'the Barracks': [28],
  'the Cathedral': [33], 'the Catacombs': [37], "Radament's Lair": [49], 'the Far Oasis': [43], 'the Lost City': [44], 'the Palace Cellar': [54],
  'the Arcane Sanctuary': [74], "Duriel's Lair": [73], 'the Flayer Jungle': [78], 'Lower Kurast': [79], 'the Kurast Sewers': [92, 93],
};
/** What the townspeople call each of those: [name, where, part of the road]. */
const W = 'the Rogue wilderness', M = 'the Rogue Monastery', D = 'the desert of Lut Gholein', P = "Jerhyn's palace", J = 'the Kurast jungles', C = 'the city of Kurast';
const CALLED = {
  'the Cold Plains': ['the Cold Plains', 'in the Cold Plains', W], 'the Stony Field': ['the Stony Field', 'in the Stony Field', W],
  'the Dark Wood': ['the Dark Wood', 'in the Dark Wood', W], 'the Burial Grounds': ['the Burial Grounds', 'in the Burial Grounds', W], Tristram: ['Tristram', 'in Tristram', W],
  'the Barracks': [M, `inside ${M}`, M], 'the Cathedral': [M, `inside ${M}`, M], 'the Catacombs': [M, `inside ${M}`, M],
  "Radament's Lair": ['the sewers of Lut Gholein', 'in the sewers beneath Lut Gholein', D], 'the Far Oasis': ['the Far Oasis', 'in the Far Oasis', D],
  'the Lost City': ['the Lost City', 'in the Lost City', D], 'the Palace Cellar': [P, `beyond the doors of ${P}`, P], 'the Arcane Sanctuary': [P, `beyond the doors of ${P}`, P],
  "Duriel's Lair": ["Tal Rasha's tomb", "in Tal Rasha's tomb", "Tal Rasha's tomb"], 'the Flayer Jungle': ['the Flayer Jungle', 'in the Flayer Jungle', J],
  'Lower Kurast': ['Lower Kurast', 'in Lower Kurast', C], 'the Kurast Sewers': ['the sewers of Kurast', 'in the sewers beneath Kurast', C],
};
const FIELD_PARTS = { 1: () => W, 2: () => D, 3: f => (['the Spider Forest', 'the Flayer Jungle'].includes(f) ? J : C) };

/** Enemy levels [Normal, Nightmare, Hell] of a set of areas: the strongest of them. */
function strength(t, ids) {
  const id = col(t.levels, 'Id'), mid = col(t.monstats, 'Id'), lv = col(t.monstats, 'Level');
  t.byId ??= new Map(t.monstats.rows.map(r => [r[mid], r]));
  const each = ids.map(a => {
    const row = t.levels.rows.find(r => Number(r[id]) === a);
    const own = Array.from({ length: 25 }, (_, i) => row[t.levels.headers.indexOf(`mon${i + 1}`)]).filter(Boolean).map(m => Number(t.byId.get(m)?.[lv])).filter(Boolean);
    return [own.length ? own.reduce((a, b) => a + b) / own.length : 0, Number(row[col(t.levels, 'MonLvlEx(N)')]), Number(row[col(t.levels, 'MonLvlEx(H)')])];
  });
  return [0, 1, 2].map(i => Math.max(...each.map(e => e[i])));
}
/** A dungeon's floors from the door inward, never back out to a field. */
function floors(t, from) {
  const id = col(t.levels, 'Id'), fields = new Set([...ENTRANCES.map(e => e.field), 5]), seen = [from];
  for (const a of seen) {
    const row = t.levels.rows.find(r => Number(r[id]) === a);
    for (let i = 0; i < 8; i++) { const to = Number(row[col(t.levels, `Vis${i}`)]); if (to && !fields.has(to) && !seen.includes(to)) seen.push(to); }
  }
  return seen;
}
const quoted = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reader = template => {
  const names = [], source = template.split(/(\{\w+\})/).map(p => (/^\{/.test(p) ? (names.push(p.slice(1, -1).toLowerCase()), '(.+?)') : quoted(p))).join('');
  return line => { const m = new RegExp(`^${source}$`).exec(line); return m && Object.fromEntries(names.map((n, i) => [n, m[i + 1].replace(/^The /, 'the ')])); };
};
const READ = Object.fromEntries(Object.entries(SAYINGS).map(([who, s]) => [who, { nudge: reader(s.nudge), order: reader(s.order) }]));

const QUESTS = [];
for (const version of [3, 1]) for (const openActs of [[2, 3], [], [2], [2, 3, 4, 5]]) for (const bossLocations of [true, false]) for (const startWithCube of [false, true])
  QUESTS.push({ pool: version, openActs, bossLocations, startWithCube });
const DOORS = [[true, true], [true, false], [false, false]];
const PART = Number(process.env.PART ?? 0), PARTS = Number(process.env.PARTS ?? 1), SEEDS = 400;

test(`every hint is true and everyone has one: ${SEEDS} seeds`, () => {
  const vanilla = { levels: loadTxtFile('levels.txt'), monstats: loadTxtFile('monstats.txt'), superuniques: loadTxtFile('superuniques.txt') };
  const before = dangerMap(vanilla, null), count = { nudge: 0, order: 0, danger: 0, nothing: 0, skip: 0, retiring: 0, last: 0, people: 0, silent: 0 };
  let longest = 0, longestCain = 0, noQuest = 0;
  for (let seed = 1 + PART; seed <= SEEDS; seed += PARTS) {
    // Half the seeds use the Expedition preset's own settings; the rest go through every setup.
    const usual = seed % 2 === 0, opts = usual ? QUESTS[0] : QUESTS[(seed >> 1) % QUESTS.length], [doorsOn, cross] = usual ? DOORS[0] : DOORS[seed % 3];
    const { t, links, moved } = world(seed, doorsOn, cross), why = `seed ${seed} ${JSON.stringify(opts)} ${doorsOn} ${cross}`;
    const shuffle = shuffleOpenActs(seed, opts, modes), { placements } = shuffle;
    const quest = { placements, opts }, bounty = bountyTargets(seed, cross).map(b => ({ name: b.name, act: b.act, place: b.place, moved: true }));
    const clues = cainClues({ seed, clues: true, bounty, moved, doors: links, quest });
    const danger = dangerMap(t, links), input = { seed, quest, doors: links, danger, vanilla: before, cain: clues, bounty };
    const { lines, cainRoad } = townGossip(input);
    assert.deepEqual(townGossip(input), { lines, cainRoad });

    // The needed spots: leave an item out and see whether Mephisto can still be reached.
    const start = [...(opts.startWithCube ? ['box'] : []), ...(opts.openActs.includes(2) ? ['bks'] : [])];
    const locs = pool.activeLocations(opts);
    const collect = allowed => { const owned = new Set(start); for (let n = -1; n !== owned.size;) { n = owned.size; for (const l of locs) if (placements.has(l.id) && allowed(l) && pool.canReach(l, owned, opts)) owned.add(placements.get(l.id)); } return owned; };
    assert.ok(pool.goalReached(collect(() => true)), why);
    const su = new Map(t.superuniques.rows.map(r => [r[0], r[col(t.superuniques, 'Class')]]));
    const needed = locs.filter(l => placements.has(l.id) && !start.includes(placements.get(l.id)) && pool.keyItems(opts).includes(placements.get(l.id)) && !pool.goalReached(collect(o => o !== l))).map(l => {
      const place = spotPlace(l), door = (links ?? ENTRANCES.map(e => ({ entrance: e, leadsTo: e, inside: e }))).find(d => d.entrance.act < 4 && d.inside.dungeonName === place);
      const field = door?.entrance.fieldName;
      const [name, where, part] = door ? [field, `behind a door in ${field}`, FIELD_PARTS[door.entrance.act](field)] : CALLED[place] ?? assert.fail(`${place} has no name`);
      const level = strength(t, door ? floors(t, door.leadsTo.dungeon) : AREAS[place]);
      if (l.kind === 'boss') {
        const row = t.byId.get(su.get(l.superunique) ?? l.monstats), own = c => Number(row[col(t.monstats, c)]);
        level[0] = Math.max(level[0], own('Level'));
        if (row[col(t.monstats, 'boss')] === '1') { level[1] = Math.max(level[1], own('Level(N)')); level[2] = Math.max(level[2], own('Level(H)')); }
      }
      return { l, name, where, part, level };
    });
    assert.ok(needed.length, why);

    const known = new Set(TOWNSPEOPLE.flatMap(p => [...p.keys, ...Object.values(p.untilDone).flat()]));
    for (const [key, line] of Object.entries(lines)) {
      assert.ok(known.has(key) && vo.has(key), key);
      assert.doesNotMatch(line, /undefined|null|the the |[{}]/i);
      longest = Math.max(longest, line.length);
    }
    const nudged = { 1: new Set(), 2: new Set(), 3: new Set() };
    // Who said what in each town, by meaning rather than wording. Cain's places to skip count too.
    const told = new Map();
    const tell = (act, who, fact) => { const k = `${act} ${fact}`; assert.equal(told.get(k) ?? who, who, `${why}: ${who} and ${told.get(k)} both say ${fact}`); told.set(k, who); };
    for (const [key, line] of Object.entries(clues)) { const m = /nothing you need in (.+)\.$/.exec(line); if (m) tell(Number(/Act([23])/.exec(key)?.[1] ?? 1), 'Cain', `skip ${m[1]}`); }
    for (const p of TOWNSPEOPLE) {
      const every = [...p.keys, ...Object.values(p.untilDone).flat()], mine = every.filter(k => lines[k]);
      count.people++;
      // With no new hint left, someone keeps all of the game's own lines, never half of them.
      if (!mine.length) { count.silent++; continue; }
      assert.equal(mine.length, every.length, `${why}: ${p.who}`);
      for (const key of every) {
        const line = lines[key];
        const n = READ[p.who].nudge(line), o = !n && READ[p.who].order(line);
        const stronger = /^Beware of (.+)\. What/.exec(line), weaker = /^Do not fear (.+) as the old/.exec(line);
        const skip = /^Save your strength\. There is nothing you need in (.+)\.$/.exec(line);
        tell(p.act, p.who, n ? `at ${n.where}` : o ? `${o.easy} < ${o.hard}` : skip ? `skip ${skip[1]}` : line);
        if (n) { count.nudge++; assert.ok(needed.some(s => s.where === n.where), `${why}: ${line}`); nudged[p.act].add(n.where); }
        else if (o) {
          count.order++;
          const [a, b] = [o.easy, o.hard].map(name => needed.filter(s => s.name === name));
          assert.ok(a.length && b.length, `${why}: ${line}`);
          for (const x of a) for (const y of b) assert.ok(y.level[0] - x.level[0] >= 4 && y.level[1] >= x.level[1] && y.level[2] >= x.level[2], `${why}: ${line} ${x.level} ${y.level}`);
          // Doing as told never gets a player stuck.
          const owned = collect(l => !b.some(y => y.l === l));
          for (const x of a) assert.ok(owned.has(placements.get(x.l.id)), `${why}: ${line}`);
        } else if (stronger || weaker) {
          count.danger++;
          const name = (stronger ?? weaker)[1], link = links.find(d => d.entrance.act < 4 && d.inside.dungeonName === name);
          assert.equal(link.entrance.act, p.act);
          const now = strength(t, floors(t, link.leadsTo.dungeon)), was = strength(vanilla, floors(vanilla, link.inside.dungeon)), sign = stronger ? 1 : -1;
          assert.ok(sign * (now[0] - was[0]) >= 5 && sign * (now[1] - was[1]) >= 0 && sign * (now[2] - was[2]) >= 0, `${why}: ${line} ${was} ${now}`);
        } else if (skip) {
          count.skip++;
          const here = locs.filter(l => spotPlace(l) === skip[1]);
          assert.ok(here.length && here.every(l => l.act === p.act) && !bounty.some(b => b.place === skip[1]), `${why}: ${line}`);
          assert.ok(!here.some(l => pool.keyItems(opts).includes(placements.get(l.id)) && !start.includes(placements.get(l.id))), `${why}: ${line}`);
        } else {
          count.nothing++;
          assert.match(line, /^Nothing you need/);
          assert.ok(!needed.some(s => s.l.act === p.act), `${why}: ${line}`);
        }
      }
      // Whoever knows that quest's place says so in the lines that go away with the quest.
      for (const [quest, keys] of Object.entries(p.untilDone)) for (const key of keys) {
        const s = needed.find(x => (quest === 'taintedSun' ? placements.get(x.l.id) === 'vip' : x.l.id === quest));
        if (s && p.keys.some(k => READ[p.who].nudge(lines[k])?.where === s.where)) { count.retiring++; assert.equal(READ[p.who].nudge(lines[key])?.where, s.where, `${why}: ${key}`); }
      }
    }
    for (const s of needed) assert.ok(nudged[s.l.act].has(s.where), `${why}: nobody in Act ${s.l.act} mentions ${s.where}`);

    // Cain: something needed is open from the start where he says to begin, and everything
    // needed outside the part he leaves for last can be had without it.
    const [, first, last] = /^I would begin in (.+?)(?:, and leave (.+) for last)?\.$/.exec(cainRoad);
    const begin = new Set(start);
    assert.ok(needed.some(s => s.part === first && pool.canReach(s.l, begin, opts)), `${why}: ${cainRoad}`);
    if (last) {
      count.last++;
      const late = needed.filter(s => s.part === last), rest = needed.filter(s => s.part !== last);
      const owned = collect(l => !late.some(s => s.l === l));
      assert.ok(late.length && rest.length && first !== last, `${why}: ${cainRoad}`);
      for (const s of rest) assert.ok(owned.has(placements.get(s.l.id)), `${why}: ${s.part} needs ${last} first: ${cainRoad}`);
    }
    assert.ok(cainRoad.length <= 110, cainRoad);
    const cain = { ...dialogueStrings(shuffle.manifest, new Set(placements.values()), opts.pool), ...clues };
    if (opts.pool === 3) longestCain = Math.max(longestCain, ...CAIN_GOSSIP_KEYS.map(k => `${cain[k]} ${cainRoad}`.length));

    // Without the quest shuffle or its hints: only changed dungeons, and never where an item is.
    const alone = townGossip({ ...input, quest: null });
    assert.equal(alone.cainRoad, '');
    for (const line of Object.values(alone.lines)) { noQuest++; assert.match(line, /^(Beware of|Do not fear) /); }
    if (!links) assert.deepEqual(alone.lines, {});
  }
  // The base game's own town lines run to 1,000 characters and more; Cain's longest gossip is 434.
  assert.ok(longest <= 200 && longestCain <= 434, `${longest} ${longestCain}`);
  assert.ok(Object.entries(count).every(([k, n]) => n || k === 'silent') && noQuest, JSON.stringify(count));
  console.log(`  ${JSON.stringify(count)}, ${noQuest} without quest items; longest ${longest}, Cain ${longestCain}`);
});

test('the lines used are ones the game can always draw', () => {
  const all = TOWNSPEOPLE.flatMap(p => [...p.keys, ...Object.values(p.untilDone).flat()]);
  assert.equal(new Set(all).size, all.length);
  for (const key of all) { assert.ok(vo.has(key), key); assert.doesNotMatch(key, /Intro|^Cain/); }
  // Entries of the game's own table that ask for a class (first line of ten people) or belong to no one.
  for (const key of ['KashyaGossip1', 'WarrivGossip1', 'AkaraGossip1', 'GheedGossip1', 'CharsiGossip1', 'DrognanGossip1', 'ElzixGossip1', 'GeglashGossip1', 'FaraGossip1',
    'OrmusGossip1', 'AlkorGossip1', 'MeshifAct3Gossip1', 'AshearaGossip1', 'HratliGossip1', 'OrmusGossip2', 'AlkorGossip5', 'AshearaGossip8', 'HratliGossip11']) assert.ok(!all.includes(key), key);
  for (const p of TOWNSPEOPLE) assert.ok(p.keys.length >= 4, p.who);
});
