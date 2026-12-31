// Grades a World test session (build-world-test.mjs) from the observe -watch log.
// Usage: node check-world.mjs <events.jsonl> <world-test.json>
import fs from 'fs';
const [logPath, answersPath] = process.argv.slice(2);
const events = fs.readFileSync(logPath, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const { doors, monsters } = JSON.parse(fs.readFileSync(answersPath, 'utf8'));
const results = [];
const report = (id, what, status, evidence = '') => results.push({ id, what, status, evidence });

// Area changes, per game. A dungeon's first level has no waypoint, so stepping from an
// outdoor field straight into one is always its door.
const games = [];
for (const e of events) {
  if (e.ev === 'char') games.push([]);
  else if (games.length) games[games.length - 1].push(e);
}
const steps = games.flatMap((g, game) => {
  const areas = g.filter(e => e.ev === 'area').map(e => e.areaId);
  return areas.slice(1).map((to, i) => ({ game, from: areas[i], to }));
});
const dungeons = new Set(doors.map(d => d.dungeon)), fields = new Set(doors.map(d => d.field));
const wrongIn = steps.filter(s => fields.has(s.from) && dungeons.has(s.to) && !doors.some(d => d.field === s.from && d.dungeon === s.to));
const wrongOut = steps.filter(s => dungeons.has(s.from) && fields.has(s.to) && !doors.some(d => d.field === s.to && d.dungeon === s.from));
const door = (id, label, vanilla) => {
  const d = doors.find(x => x.vanilla === vanilla);
  const into = steps.filter(s => s.from === d.field && s.to === d.dungeon), out = steps.filter(s => s.from === d.dungeon && s.to === d.field);
  const wrong = [...wrongIn.filter(s => s.from === d.field), ...wrongOut.filter(s => s.from === d.dungeon)];
  report(id, `${label}: ${d.fieldName} <-> ${d.dungeonName}`, wrong.length ? 'FAIL' : into.length && out.length ? 'PASS' : into.length ? 'PARTIAL' : 'NOT RUN',
    `in ${into.length}, back out ${out.length}${wrong.length ? `, wrong ${JSON.stringify(wrong)}` : ''}`);
};
if (doors.some(d => d.guest)) {
  gradeGuests();
  const width = Math.max(...results.map(r => r.status.length));
  for (const r of results) console.log(`${r.status.padEnd(width)}  ${r.id}  ${r.what}${r.evidence ? `  - ${r.evidence}` : ''}`);
  process.exit(0);
}
/** Dungeons from other acts: the level's Id says which place was entered, the mod says what is inside. */
function gradeGuests() {
  const abroad = doors.filter(d => d.guest !== d.dungeon);
  const kinds = [['Stony Tomb', [55]], ['Cave, Hole or Pit', [9, 11, 12]], ['Crypt or Mausoleum', [18, 19]],
    ['Kurast temple', [95, 96, 97, 98, 99]], ['Swampy Pit', [86]], ['Arachnid Lair', [84]]];
  kinds.forEach(([kind, guests], i) => {
    const used = abroad.filter(d => guests.includes(d.guest)).map(d => {
      const n = (from, to) => steps.filter(s => s.from === from && s.to === to).length;
      return { d, into: n(d.field, d.dungeon), out: n(d.dungeon, d.field), down: d.second ? n(d.dungeon, d.second) : null, up: d.second ? n(d.second, d.dungeon) : null };
    }).filter(u => u.into);
    const full = used.some(u => u.out && (u.down === null || (u.down && u.up)));
    report(`G${i + 1}`, `${kind} in another place`, full ? 'PASS' : used.length ? 'PARTIAL' : 'NOT RUN',
      used.map(u => `${u.d.fieldName}: in ${u.into}, out ${u.out}${u.down === null ? '' : `, down ${u.down}, up ${u.up}`}`).join('; '));
  });
  report('G7', 'Every door used led where it should', wrongIn.length + wrongOut.length ? 'FAIL' : steps.length ? 'PASS' : 'NOT RUN', JSON.stringify([...wrongIn, ...wrongOut]));
  report('V1', 'By eye: rooms, light, sound, automap, area name, door text', 'CHECK');
}
door('E1', 'Cave door, four directions', 8);
door('E2', 'Den of Evil behind another cave', 9);
door('E3', 'Crypt door', 18);
door('E4', 'Forgotten Tower door', 20);
door('E5', 'Act II, several levels', doors.find(d => d.dungeon === 56).vanilla);
door('E6', 'Kurast temple, two exits', 94);
door('E7', 'Ice cave', 114);
{
  const other = steps.filter(s => doors.some(d => (d.field === s.from && d.dungeon === s.to) || (d.field === s.to && d.dungeon === s.from)));
  report('E8', 'Every shuffled door used led where it should', wrongIn.length + wrongOut.length ? 'FAIL' : other.length ? 'PASS' : 'NOT RUN', `${other.length} door uses, ${wrongIn.length + wrongOut.length} wrong`);
  const again = doors.filter(d => new Set(steps.filter(s => s.from === d.field && s.to === d.dungeon).map(s => s.game)).size > 1);
  report('E9', 'A door leads to the same dungeon in a second game', again.length ? 'PASS' : 'NOT RUN', again.map(d => d.dungeonName).join(', '));
}

const kills = games.flatMap(g => g.filter(e => e.ev === 'kill'));
const monster = (id, label, place, was) => {
  const m = monsters.find(x => x.place === place && (!was || x.was === was));
  const leader = kills.filter(k => k.monster === m.row), pack = kills.filter(k => m.pack !== null && k.monster === m.pack);
  const lost = [...leader, ...pack].filter(k => !m.areas.includes(k.areaId));
  report(id, `${label}: ${m.name} in ${m.place}`, lost.length ? 'FAIL' : leader.length ? (m.pack !== null && !pack.length ? 'PARTIAL' : 'PASS') : 'NOT RUN',
    `${leader.length} killed${m.pack !== null ? `, ${pack.length} of its own pack` : ''}, level ${leader[0]?.level ?? '-'} (table ${m.level})`);
};
monster('N1', 'Small, from another act', 'the Cold Plains');
monster('N2', 'Large, from another act', 'the Frigid Highlands', 'Eldritch the Rectifier');
monster('N3', 'With a different pack type', 'the Bloody Foothills');
{
  const rows = new Set(monsters.map(m => m.row));
  const hell = kills.filter(k => rows.has(k.monster) && k.level >= 60);
  report('H1', 'Hell: a moved monster at Hell level', hell.length ? 'PASS' : 'NOT RUN', hell.map(k => `row ${k.monster} level ${k.level}`).slice(0, 3).join(', '));
}
{
  const den = events.filter(e => e.ev === 'quest' && e.quest === 0);
  report('Q1', 'Den of Evil quest changed (clearing it needs every monster)', den.length ? 'CHECK' : 'NOT RUN', den.map(e => e.states).slice(-2).join(' then '));
  const cube = events.some(e => (e.ev === 'pickup' || e.ev === 'drop') && e.item === 'HoradricCube');
  report('Q2', 'Halls of the Dead chest gives the Cube', cube ? 'PASS' : 'NOT RUN (optional)');
}
report('V1', 'By eye: door text "To an unknown dungeon", monster names and models, automap', 'CHECK');

const w = Math.max(...results.map(r => r.status.length));
for (const r of results) console.log(`${r.status.padEnd(w)}  ${r.id}  ${r.what}${r.evidence ? `  - ${r.evidence}` : ''}`);
