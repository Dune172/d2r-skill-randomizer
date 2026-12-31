/**
 * Cain's clues, the bounty list and the tracker's options: node --test scripts/verify-clues.mjs
 * Clues are proven against the seed's own logic rather than against the code that made them.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { load, root } from './lib/load-ts.mjs';

process.chdir(root);
const { loadTxtFile } = load('src/lib/data-loader.ts');
const { hostModes } = load('src/lib/randomizer/open-acts/apply.ts');
const { shuffleOpenActs, sweep } = load('src/lib/randomizer/open-acts/fill.ts');
const pool = load('src/lib/randomizer/open-acts/pool.ts');
const { CAIN_GOSSIP_KEYS } = load('src/lib/randomizer/open-acts/hints.ts');
const { shuffleEntrances } = load('src/lib/randomizer/entrance-shuffle.ts');
const { NAMED_MONSTER_SLOTS } = load('src/lib/randomizer/named-slots.ts');
const { allClues, cainClues, placeVerdicts, spotPlace } = load('src/lib/randomizer/clues.ts');
const { planGuests, withGuests } = load('src/lib/randomizer/dungeon-guests.ts');
const { BOUNTY_COUNT, BOUNTY_KILLS, bountyTargets } = load('src/lib/bounties.ts');
const tracker = load('src/lib/tracker.ts');
const { DEFAULT_OPEN_ACTS } = load('src/lib/randomizer/open-acts/options.ts');
const { DEFAULT_EXPLORATION, hasClues } = load('src/lib/exploration.ts');
const { ENTRANCES } = load('src/lib/randomizer/entrance-shuffle.ts');
const { shuffleNamedMonsters } = load('src/lib/randomizer/named-monsters.ts');

const modes = hostModes(loadTxtFile('objects.txt'));
const levels = loadTxtFile('levels.txt');
const SEEDS = 400;
const SETUPS = [];
for (const version of [1, 3]) for (const openActs of [[], [2], [2, 3], [2, 3, 4, 5]]) for (const bossLocations of [true, false]) for (const startWithCube of [true, false])
  SETUPS.push({ pool: version, openActs, bossLocations, startWithCube });

test(`every clue is true: ${SETUPS.length} setups, ${SEEDS} seeds each`, () => {
  const count = { needed: 0, skip: 0, other: 0 };
  for (const opts of SETUPS) for (let seed = 1; seed <= SEEDS; seed++) {
    const { placements } = shuffleOpenActs(seed * 7919, opts, modes);
    const locs = pool.activeLocations(opts);
    const start = [...(opts.startWithCube ? ['box'] : []), ...(pool.cainRescued(opts) ? ['bks'] : [])];
    /** Can the seed be finished if nobody ever sets foot in `place`? */
    const without = place => pool.goalReached(sweep(locs.filter(l => spotPlace(l) !== place), placements, start, opts).owned);
    for (const { place, act, verdict } of placeVerdicts({ placements, opts })) {
      count[verdict]++;
      if (verdict === 'needed') assert.ok(!without(place), `seed ${seed} can do without ${place}: ${JSON.stringify(opts)}`);
      if (verdict === 'skip') {
        assert.ok(without(place), `seed ${seed} needs ${place}: ${JSON.stringify(opts)}`);
        for (const l of locs) if (spotPlace(l) === place) assert.ok(!pool.keyItems(opts).includes(placements.get(l.id)), `${place} holds a key item`);
        assert.ok(opts.pool >= 2 || place !== 'the Claw Viper Temple', 'the vanilla Amulet is there');
      }
      assert.ok(locs.some(l => spotPlace(l) === place && l.act === act));
    }
  }
  assert.ok(count.needed && count.skip && count.other, JSON.stringify(count));
  console.log(`  places: ${JSON.stringify(count)}`);
});

test('what Cain says: true clues, no repeats, never where an item is, no wasted lines', () => {
  const opts = { pool: 3, openActs: [2, 3], bossLocations: true, startWithCube: false };
  // A door's choices on the tracker always include the dungeon that is really there.
  for (let seed = 1; seed <= 300; seed++) {
    const links = shuffleEntrances(seed, { headers: levels.headers, rows: levels.rows.map(r => [...r]) });
    for (const l of links) assert.ok(tracker.doorChoices(l.entrance, { crossActs: false }).includes(l.inside));
    for (const l of withGuests(links, planGuests(seed))) assert.ok(tracker.doorChoices(l.entrance, { crossActs: true }).includes(l.inside), `${l.entrance.fieldName} ${l.inside.dungeonName}`);
  }
  let longest = 0;
  const kinds = {};
  for (let seed = 1; seed <= SEEDS; seed++) {
    // Every other seed with dungeons from other acts.
    const crossActs = seed % 2 === 0, links = shuffleEntrances(seed, { headers: levels.headers, rows: levels.rows.map(r => [...r]) });
    const doors = crossActs ? withGuests(links, planGuests(seed)) : links;
    const { placements } = shuffleOpenActs(seed, opts, modes);
    const targets = bountyTargets(seed, crossActs);
    // Any arrangement will do here: each target stands in the next one's place.
    const bounty = targets.map((t, i) => { const at = targets[(i + 1) % targets.length]; return { name: t.name, act: at.act, place: at.place, moved: true }; });
    const input = { seed, clues: true, bounty, moved: [], doors, quest: { placements, opts } };
    const lines = cainClues(input);
    // Named monsters that moved never change what he says about a seed with shuffled doors.
    assert.deepEqual(cainClues({ ...input, moved: NAMED_MONSTER_SLOTS.map(s => ({ name: s.name, act: s.act, place: s.place })) }), lines);
    assert.deepEqual(cainClues(input), lines);
    assert.deepEqual(Object.keys(lines).sort(), CAIN_GOSSIP_KEYS.filter(k => !/Gossip1$/.test(k)).sort());
    const clues = new Map(allClues(input).map(c => [c.text, c]));
    const said = Object.entries(lines).filter(([k]) => !/Gossip2$/.test(k)).map(([, v]) => v);
    assert.equal(new Set(said).size, said.length, 'a clue is repeated');
    assert.ok(said.every(s => clues.has(s)));
    for (const s of said) assert.doesNotMatch(s, /Something you need lies/);
    for (const s of said) { const k = clues.get(s).kind; kinds[k] = (kinds[k] ?? 0) + 1; }
    for (const c of clues.values()) if (c.kind === 'skip') assert.ok(!bounty.some(b => b.place === c.subject), `${c.subject} hides a bounty`);
    // A dungeon still in its own field, behind the other door, is no news.
    for (const d of doors) if (d.entrance.field === d.inside.field) assert.ok(![...clues.values()].some(c => c.kind === 'path' && c.act === d.entrance.act && c.subject === d.inside.dungeonName));
    longest = Math.max(longest, ...Object.values(lines).map(s => s.length));
    for (const s of Object.values(lines)) assert.doesNotMatch(s, /undefined|null|the the /);
    // Bounty only, and nothing to say.
    assert.equal(Object.keys(cainClues({ ...input, clues: false })).length, 3);
    assert.deepEqual(cainClues({ seed, clues: true, bounty: [], moved: [], doors: null, quest: null }), {});
  }
  assert.ok(longest <= 330, `longest line ${longest}`); // vanilla Cain gossip runs to 324
  console.log(`  longest line ${longest}; clues per seed: ${Object.entries(kinds).map(([k, v]) => `${k} ${(v / SEEDS).toFixed(1)}`).join(', ')}`);
});

test('entrances not shuffled: moved named monsters fill the lines Cain has no paths for', () => {
  const models = JSON.parse(fs.readFileSync('data/hd/character/monsters.json', 'utf8').replace(/^\uFEFF/, ''));
  const nameOf = key => NAMED_MONSTER_SLOTS.find(s => s.superunique === key).name;
  let filled = 0;
  for (let seed = 1; seed <= 96; seed++) {
    const { moves } = shuffleNamedMonsters({ seed, monstats: loadTxtFile('monstats.txt'), monstats2: loadTxtFile('monstats2.txt'), missiles: loadTxtFile('missiles.txt'),
      superuniques: loadTxtFile('superuniques.txt'), graphics: { ...models }, reserved: new Set() });
    const moved = moves.map(m => ({ name: nameOf(m.monster), act: m.slot.act, place: m.slot.place }));
    const opts = SETUPS[seed % SETUPS.length], quest = seed % 3 ? { placements: shuffleOpenActs(seed, opts, modes).placements, opts } : null;
    const bounty = seed % 2 ? bountyTargets(seed).map(t => { const m = moved.find(x => x.name === t.name); return { name: t.name, act: m?.act ?? t.act, place: m?.place ?? t.place, moved: !!m }; }) : [];
    const input = { seed, clues: true, bounty, moved, doors: null, quest }, lines = cainClues(input), why = `seed ${seed}`;
    assert.deepEqual(cainClues(input), lines);
    // Every line but the count of items, which quest hints put first in each act.
    assert.deepEqual(Object.keys(lines).sort(), CAIN_GOSSIP_KEYS.filter(k => !quest || !/Gossip1$/.test(k)).sort(), why);
    const seen = Object.entries(lines).flatMap(([key, line]) => {
      assert.doesNotMatch(line, /old paths|undefined|null|the the /, why);
      const m = /^Travelers speak of (.+)\. The fiend now haunts (.+)\.$/.exec(line);
      return m ? [{ town: Number(/Act([23])/.exec(key)?.[1] ?? 1), name: m[1], place: m[2] }] : [];
    });
    assert.equal(new Set(seen.map(s => s.name)).size, seen.length, `${why}: a monster is told of twice`);
    for (const s of seen) assert.ok(moved.some(m => m.name === s.name && m.place === s.place && Math.min(m.act, 3) === s.town), `${why}: ${s.name}`);
    filled += seen.length;
    // Only the clues option buys them, and nothing moved means nothing added.
    assert.equal(Object.keys(cainClues({ ...input, clues: false })).length, bounty.length ? 3 : 0);
    if (!quest && !bounty.length) assert.deepEqual(cainClues({ ...input, moved: [] }), {});
  }
  console.log(`  ${(filled / 96).toFixed(1)} sightings per seed`);
});

test('tracker with entrances not shuffled: the base game\'s doors, and only what the seed hides', () => {
  const off = tracker.parseTracker('#seed=5&namedMonsters=1&shuffleQuests=1'), on = tracker.parseTracker('#seed=5&entrances=1&goal=bounty');
  for (const e of ENTRANCES) {
    assert.equal(tracker.doorOf(e.dungeonName, off, tracker.NO_NOTES), e);
    assert.equal(tracker.doorOf(e.dungeonName, on, tracker.NO_NOTES), undefined); // never given away
  }
  const [door, dungeon] = [ENTRANCES[0], ENTRANCES[2]], noted = { ...tracker.NO_NOTES, doors: { [door.dungeon]: String(dungeon.dungeon) } };
  assert.equal(tracker.doorOf(dungeon.dungeonName, on, noted), door);
  assert.equal(tracker.doorOf(dungeon.dungeonName, off, noted), dungeon); // notes from another option don't matter
  for (const c of [off, on]) assert.equal(tracker.doorOf('the Cold Plains', c, tracker.NO_NOTES), undefined);
  // The game link: everything the page has a place for, and nothing else.
  const target = bountyTargets(5)[0].superunique, other = NAMED_MONSTER_SLOTS.find(s => !bountyTargets(5).includes(s)).superunique;
  const facts = [['door', '8'], ['monster', 'Coldcrow'], ['kill', target], ['kill', other], ['spot', 'malus'], ['spot', 'radament'], ['spot', 'smith'], ['have', 'box'], ['have', 'hdm']]
    .map(([kind, key], at) => ({ at: at + 1, kind, key, value: 'v' }));
  const told = hash => tracker.relevantFacts(tracker.parseTracker(hash), facts).map(f => `${f.kind} ${f.key}`);
  assert.deepEqual(told('#seed=5&namedMonsters=1&shuffleQuests=1&pool=3'), ['monster Coldcrow', 'spot malus', 'spot radament', 'spot smith', 'have box']);
  assert.deepEqual(told('#seed=5&shuffleQuests=1&questBosses=0&cube=1&pool=3'), ['spot malus']); // bosses hold nothing, and you start with the Cube
  assert.deepEqual(told('#seed=5&shuffleQuests=1&pool=1').slice(0, 2), ['spot malus', 'spot radament']); // the Smith came with pool 3
  assert.deepEqual(told('#seed=5&entrances=1&goal=bounty'), ['door 8', `kill ${target}`]);
  assert.deepEqual(told('#seed=5&namedMonsters=1&entrances=1&crossActs=1'), ['door 8']); // Coldcrow has no home then
  // Clues can be ticked whenever someone has something to tell.
  const e = DEFAULT_EXPLORATION;
  assert.deepEqual([hasClues(e, false), hasClues(e, true), hasClues({ ...e, entrances: true }, false), hasClues({ ...e, namedMonsters: true }, false), hasClues({ ...e, goal: 'bounty' }, false)],
    [false, true, true, true, false]);
});

test('bounty list: seven targets from the seed, at most two per act, under the names the game shows', () => {
  const strings = new Map(JSON.parse(fs.readFileSync('data/local/strings/monsters.json', 'utf8').replace(/^\uFEFF/, '')).map(e => [e.Key, e.enUS]));
  const su = loadTxtFile('superuniques.txt');
  for (const s of NAMED_MONSTER_SLOTS) {
    const row = su.rows.find(r => r[su.headers.indexOf('Superunique')] === s.superunique);
    assert.equal(s.name, strings.get(row[su.headers.indexOf('Name')]), s.superunique);
  }
  const seen = new Set();
  for (let seed = -500; seed < 3000; seed++) {
    const t = bountyTargets(seed);
    assert.equal(new Set(t.map(s => s.name)).size, BOUNTY_COUNT);
    for (const act of [1, 2, 3, 5]) assert.ok(t.filter(s => s.act === act).length <= 2);
    assert.deepEqual(t, bountyTargets(seed));
    t.forEach(s => seen.add(s.name));
  }
  assert.ok(BOUNTY_KILLS < BOUNTY_COUNT && seen.size === NAMED_MONSTER_SLOTS.length);
});

test('tracker: links carry the options and no answers, share links open too, damaged notes are dropped', () => {
  const quest = { ...DEFAULT_OPEN_ACTS, shuffle: true, bosses: false, acts: [2, 3], name: 'Someone', hardcore: true, spoiler: true };
  const c = { ...DEFAULT_EXPLORATION, namedMonsters: true, clues: true, goal: 'bounty', seed: -42, openActs: quest, startWithCube: true };
  const href = tracker.trackerHref(c);
  assert.match(href, /^\/tracker#seed=-42&/); // after the #, so it is never sent to the server
  assert.doesNotMatch(href, /Someone|starter/);
  const back = tracker.parseTracker(href);
  assert.deepEqual([back.seed, back.namedMonsters, back.entrances, back.clues, back.goal, back.startWithCube], [-42, true, false, true, 'bounty', true]);
  assert.deepEqual([back.openActs.shuffle, back.openActs.bosses, back.openActs.acts], [true, false, [2, 3]]);
  assert.equal(tracker.trackerHref(back), href);
  const share = 'https://d2rrandomizer.com/generate?seed=-42&raceMode=0&namedMonsters=1&clues=1&goal=bounty&cube=1&shuffleQuests=1&questBosses=0&openActs=2,3&starterHc=1&starterName=Someone&mut=1.5';
  assert.equal(tracker.notesKey(tracker.parseTracker(share)), tracker.notesKey(back));
  // The link keeps the quest-item pool the mod was made with, across the switch on 2027-01-01.
  for (const pool of [1, 3]) {
    const made = tracker.parseTracker(tracker.trackerHref({ ...c, openActs: { ...quest, pool } }));
    assert.equal(tracker.questOptions(made).pool, pool);
  }
  assert.doesNotMatch(tracker.trackerHref({ ...c, openActs: DEFAULT_OPEN_ACTS }), /pool/);
  // A pasted share link is rewritten the same way, so its notes survive the switch and the name stays out.
  const pasted = tracker.trackerParams(tracker.parseTracker(share));
  assert.match(pasted, /&pool=\d$/);
  assert.doesNotMatch(pasted, /Someone|starter|mut=/);
  assert.equal(tracker.notesKey(tracker.parseTracker(`#${pasted}`)), tracker.notesKey(tracker.parseTracker(share)));
  // The mode doesn't matter to the tracker: a race link and a casual one share their notes.
  const [race, casual] = ['', '&raceMode=0'].map(m => tracker.parseTracker(`?seed=1&entrances=1&shuffleQuests=1${m}`));
  assert.ok(tracker.trackable(race) && race.entrances);
  assert.equal(tracker.notesKey(race), tracker.notesKey(casual));
  assert.equal(tracker.trackable(tracker.parseTracker('?seed=1')), false);
  for (const bad of ['', 'hello', 'https://d2rrandomizer.com/generate?b=abc&entrances=1']) assert.equal(tracker.parseTracker(bad), null);
  for (const bad of [null, '', '{', 'null', '[]', '{"spots":[1],"kills":{"a":1},"text":5}']) assert.deepEqual(tracker.readNotes(bad), tracker.NO_NOTES);
});
