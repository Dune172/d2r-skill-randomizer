'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Checkbox } from '@/components/builder/FormControls';
import { BOUNTY_KILLS, bountyTargets } from '@/lib/bounties';
import { spotPlace } from '@/lib/randomizer/clues';
import { ENTRANCES } from '@/lib/randomizer/entrance-shuffle';
import { NAMED_MONSTER_SLOTS } from '@/lib/randomizer/named-slots';
import { scrollPinned } from '@/lib/randomizer/open-acts/fill';
import { ITEMS, LOCATIONS, activeLocations, cainRescued, fillerItems, keyItems, type ItemCode } from '@/lib/randomizer/open-acts/pool';
import {
  EMPTY, LINK_URL, NO_NOTES, applyFacts, doorChoices, doorOf, monstersInPlay, notesKey, parseTracker, questOptions, readNotes, relevantFacts, trackable,
  trackerParams, wantsLink,
  type GameFact, type LinkState, type TrackerConfig, type TrackerNotes,
} from '@/lib/tracker';

const ACTS = ['', 'Act I', 'Act II', 'Act III', 'Act IV', 'Act V'];
const FIELD = 'rounded border border-[#3a1510] bg-[#090203] text-sm text-[#e8d5a0] placeholder:text-[#6a5030] focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40';
const BUTTON = 'rounded border border-[#5c2218] bg-[#160607] px-4 py-2 text-xs font-cinzel tracking-[0.12em] uppercase text-[#c8a870] hover:border-[#8b2820] hover:text-[#f0d090] transition-colors';
/** superuniques.txt keys have spaces, which an element id can't. */
const idOf = (key: string) => key.replace(/\W+/g, '-');
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

interface Choice { value: string; label: string; group?: string }

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-[#4a1e14] bg-[#0c0405]/80 p-4 md:p-5 space-y-4">
      <div>
        <h2 className="font-cinzel font-bold tracking-[0.14em] uppercase text-[#c8942a]">{title}</h2>
        {hint && <p className="mt-1 text-xs text-[#a89060]">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** One thing to fill in. Choices already used elsewhere are greyed out: each exists once. */
function Row({ id, label, note, value, choices, used, onChange }: {
  id: string; label: string; note?: string; value: string; choices: Choice[]; used: ReadonlySet<string>; onChange: (v: string) => void;
}) {
  const groups = [...new Set(choices.map(c => c.group))];
  const option = (c: Choice) => (
    <option key={c.value} value={c.value} disabled={c.value !== value && used.has(c.value)}>{c.label}</option>
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,11rem)] items-center gap-3">
      <label htmlFor={id} className={`text-sm leading-snug ${value ? 'text-[#e8d5a0]' : 'text-[#c8a870]'}`}>
        {label}
        {note && <span className="block text-xs text-[#a89060]">{note}</span>}
      </label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)} className={`${FIELD} w-full px-2 py-1.5`}>
        <option value="">Unknown</option>
        {groups.map(g => (g
          ? <optgroup key={g} label={g}>{choices.filter(c => c.group === g).map(option)}</optgroup>
          : choices.filter(c => !c.group).map(option)))}
      </select>
    </div>
  );
}

function ByAct<T extends { act: number }>({ rows, children }: { rows: readonly T[]; children: (row: T) => React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6">
      {[1, 2, 3, 4, 5].filter(act => rows.some(r => r.act === act)).map(act => (
        <div key={act} className="space-y-2.5 min-w-0">
          <h3 className="font-cinzel text-xs tracking-[0.2em] uppercase text-[#c8a870] border-b border-[#3a1510] pb-1">{ACTS[act]}</h3>
          {rows.filter(r => r.act === act).map(children)}
        </div>
      ))}
    </div>
  );
}

function OpenLink({ message }: { message: string }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  return (
    <Section title="Open a seed" hint={message}>
      <form
        className="flex flex-col sm:flex-row gap-3"
        onSubmit={e => {
          e.preventDefault();
          const config = parseTracker(text);
          if (!config) {
            setError(/[?&#](b|build)=/.test(text)
              ? 'Class Builder links don’t show the seed. Build the mod, then use the tracker link under the download button.'
              : 'That link has no seed in it. Copy the whole address of the Generate page after generating your mod.');
          } else if (!trackable(config)) setError('Nothing is hidden in that seed. Turn on shuffled quest items, named monsters, dungeon entrances or a bounty hunt.');
          else window.location.hash = trackerParams(config);
        }}
      >
        <label htmlFor="tracker-link" className="sr-only">Share link</label>
        <input id="tracker-link" value={text} onChange={e => { setText(e.target.value); setError(''); }}
          placeholder="https://d2rrandomizer.com/generate?seed=…" autoComplete="off" spellCheck={false} className={`${FIELD} flex-1 min-w-0 px-3 py-2`} />
        <button type="submit" className={BUTTON}>Open tracker</button>
      </form>
      {error && <p role="alert" className="text-sm text-[#e07050]">{error}</p>}
      <p className="text-sm text-[#c8a870]">
        No seed yet? <Link href="/generate" className="text-[#c8942a] underline underline-offset-4 hover:text-[#e0ac4a]">Generate one</Link> with
        the Expedition preset.
      </p>
    </Section>
  );
}

/** One line for what the game link just filled in. */
function factText({ kind, key, value }: GameFact, { namedMonsters }: TrackerConfig): string {
  const monster = (k: string) => NAMED_MONSTER_SLOTS.find(s => s.superunique === k)?.name ?? k;
  if (kind === 'door') {
    const dungeon = ENTRANCES.find(e => String(e.dungeon) === value)?.dungeonName ?? 'a dungeon';
    return `${cap(ENTRANCES.find(e => String(e.dungeon) === key)?.fieldName ?? 'A door')} leads to ${dungeon}`;
  }
  if (kind === 'monster') return `${monster(value)} is in ${NAMED_MONSTER_SLOTS.find(s => s.superunique === key)?.place ?? 'this area'}`;
  if (kind === 'kill') return `${monster(key)} killed`;
  if (kind === 'have') return `You have the ${itemName(key)}`;
  // Some places have two quest spots, so say which one this was.
  const spot = LOCATIONS.find(l => l.id === key);
  const source = !spot ? 'here' : spot.kind === 'object' ? (spot.name === spotPlace(spot) ? `the quest object in ${spot.name}` : spot.name)
    : namedMonsters && NAMED_MONSTER_SLOTS.some(s => s.superunique === spot.superunique) ? `the named monster in ${spotPlace(spot)}` : spot.name;
  return `${value === EMPTY ? 'No quest item' : cap(itemName(value))} from ${source}`;
}
const itemName = (code: string) => (ITEMS[code as ItemCode]?.name ?? 'quest item').replace(/^The /, '');

/** Polls the game link and hands over what it reports. Only drawn when the address asks for it. */
function GameLink({ config, onFacts }: { config: TrackerConfig; onFacts: (facts: GameFact[]) => void }) {
  const { seed } = config;
  const [state, setState] = useState<LinkState | null>(null);
  const report = useRef(onFacts);
  useEffect(() => { report.current = onFacts; });
  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      let next: LinkState | null = null;
      try { next = await (await fetch(LINK_URL, { cache: 'no-store' })).json(); } catch { /* the helper isn't running */ }
      if (stopped) return;
      setState(next);
      if (next && next.seed === seed) report.current(next.facts);
    };
    poll();
    const timer = setInterval(poll, 2000);
    return () => { stopped = true; clearInterval(timer); };
  }, [seed]);

  const ours = state?.seed === seed;
  const latest = ours ? relevantFacts(config, state.facts).slice(-5).reverse() : [];
  const status = !state ? 'The game link isn’t running. Start it, or fill the tracker in yourself.'
    : ours && state.playing ? 'Linked to your game. What you find fills in by itself.'
      : state.playing ? 'The game is running another mod, so nothing is filled in here.'
        : 'Waiting for the game. Start this seed’s mod.';
  return (
    <Section title="Game link" hint={status}>
      {latest.length > 0 && (
        <ul className="space-y-1 text-sm text-[#e8d5a0]" aria-live="polite" aria-label="Latest from the game">
          {latest.map(f => <li key={`${f.at}${f.kind}${f.key}${f.value}`}>{factText(f, config)}</li>)}
        </ul>
      )}
    </Section>
  );
}

export default function TrackerApp() {
  // undefined until the address is read: the page is static, and only the browser knows the #.
  const [config, setConfig] = useState<TrackerConfig | null | undefined>(undefined);
  const [notes, setNotes] = useState<TrackerNotes>(NO_NOTES);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const load = () => {
      const next = parseTracker(window.location.hash);
      setConfig(next);
      setLive(wantsLink(window.location.hash));
      let saved: string | null = null;
      try { saved = next && localStorage.getItem(notesKey(next)); } catch { /* storage blocked: notes last until the tab closes */ }
      setNotes(readNotes(saved));
    };
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  const quest = useMemo(() => {
    if (!config?.openActs.shuffle) return null;
    const opts = questOptions(config);
    const keys = keyItems(opts);
    const others = [...fillerItems(opts), ...(scrollPinned(opts) ? ['bks' as ItemCode] : [])].filter(c => !keys.includes(c));
    // With Cain rescued the Scroll of Inifuss never drops, so it isn't worth looking for.
    const needed = keys.filter(k => !(k === 'bks' && cainRescued(opts)));
    return { spots: activeLocations(opts), needed, others };
  }, [config]);
  const bounty = useMemo(() => (config?.goal === 'bounty' ? bountyTargets(config.seed, config.crossActs) : []), [config]);

  if (config === undefined) return <p className="text-sm text-[#a89060]">Loading&hellip;</p>;
  if (!config) return <OpenLink message="Paste the share link of a seed, or use the tracker link under the download button." />;
  if (!trackable(config)) return <OpenLink message="Nothing is hidden in this seed, so there is nothing to track. Open another one." />;

  const save = (next: TrackerNotes) => {
    setNotes(next);
    try { localStorage.setItem(notesKey(config), JSON.stringify(next)); } catch { /* storage full or blocked */ }
  };
  const put = (field: 'spots' | 'doors' | 'monsters', key: string, value: string) => {
    const map = { ...notes[field] };
    if (value) map[key] = value; else delete map[key];
    save({ ...notes, [field]: map });
  };
  const toggle = (field: 'kills' | 'have', key: string, on: boolean) =>
    save({ ...notes, [field]: on ? [...notes[field].filter(k => k !== key), key] : notes[field].filter(k => k !== key) });

  const used = {
    spots: new Set(Object.values(notes.spots).filter(v => v !== EMPTY)),
    monsters: new Set(Object.values(notes.monsters)),
  };
  // Act V has copies of dungeons that are also somewhere else, so its doors count apart.
  const actOfDoor = (key: string) => ENTRANCES.find(e => String(e.dungeon) === key)?.act;
  const usedDoors = (act: number) => new Set(Object.entries(notes.doors).filter(([k]) => (actOfDoor(k) === 5) === (act === 5)).map(([, v]) => v));
  const monsters = monstersInPlay(config);
  const doorNote = (place: string) => { const door = doorOf(place, config, notes); return door && `door in ${door.fieldName}`; };
  /** "The Crypt, door in the Burial Grounds" */
  const whereIs = (place: string) => cap([place, doorNote(place)].filter(Boolean).join(', '));
  const nameOf = (key: string) => NAMED_MONSTER_SLOTS.find(s => s.superunique === key)?.name;
  const placeOfMonster = (key: string) => NAMED_MONSTER_SLOTS.find(s => notes.monsters[s.superunique] === key)?.place;
  const kills = bounty.filter(b => notes.kills.includes(b.superunique)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#c8a870]">Seed <span className="text-[#e8d5a0] font-semibold">{config.seed}</span></p>
        <button type="button" className={BUTTON}
          onClick={() => { if (window.confirm('Clear every note for this seed?')) save({ ...NO_NOTES, linked: notes.linked }); }}>
          Clear notes
        </button>
      </div>

      {live && (
        <GameLink key={config.seed} config={config} onFacts={facts => {
          const next = applyFacts(notes, relevantFacts(config, facts));
          if (next !== notes) save(next);
        }} />
      )}

      {bounty.length > 0 && (
        <Section title="Bounty hunt" hint={`Kill any ${BOUNTY_KILLS} of these ${bounty.length}, then defeat Baal. The game can't check it, so you're on your honour.`}>
          <p className="text-sm text-[#e8d5a0]" aria-live="polite">
            {kills >= BOUNTY_KILLS ? `${kills} killed. Now go and defeat Baal.` : `${kills} of ${BOUNTY_KILLS} killed`}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {bounty.map(b => {
              const place = config.namedMonsters ? placeOfMonster(b.superunique) : b.place;
              return (
                <div key={b.superunique}>
                  <Checkbox id={`kill-${idOf(b.superunique)}`} checked={notes.kills.includes(b.superunique)}
                    onChange={v => toggle('kills', b.superunique, v)} label={b.name} />
                  <p className="ml-7 text-xs text-[#a89060]">{place ? whereIs(place) : 'Whereabouts unknown'}</p>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {quest && (
        <Section title="Items you need" hint="Tick what you have. Where you found it comes from the quest spots below.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quest.needed.map(code => {
              const spot = quest.spots.find(l => notes.spots[l.id] === code);
              return (
                <div key={code}>
                  <Checkbox id={`have-${code}`} checked={notes.have.includes(code)} onChange={v => toggle('have', code, v)} label={ITEMS[code].name} />
                  <p className="ml-7 text-xs text-[#a89060]">{spot ? whereIs(spotPlace(spot)) : 'Not found yet'}</p>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {config.entrances && (
        <Section title="Dungeon doors" hint="Where each door leads. A field with two doors is listed by the dungeon each one used to open onto.">
          <ByAct rows={ENTRANCES}>
            {e => (
              <Row key={e.dungeon} id={`door-${e.dungeon}`} label={cap(e.fieldName)} note={`Used to lead to ${e.dungeonName}`}
                value={notes.doors[e.dungeon] ?? ''} used={usedDoors(e.act)} onChange={v => put('doors', String(e.dungeon), v)}
                choices={doorChoices(e, config).map(d => ({ value: String(d.dungeon), label: cap(d.dungeonName.replace(/^the /, '')), group: config.crossActs ? ACTS[d.act] : undefined }))} />
            )}
          </ByAct>
        </Section>
      )}

      {quest && (
        <Section title="Quest spots" hint="Every place that can hold a quest item in this seed.">
          <ByAct rows={quest.spots}>
            {l => {
              const place = spotPlace(l);
              const slot = config.namedMonsters && l.kind === 'boss' ? NAMED_MONSTER_SLOTS.find(s => s.superunique === l.superunique) : undefined;
              const label = slot ? nameOf(notes.monsters[slot.superunique] ?? '') ?? `Named monster in ${place}` : cap(l.name);
              const note = [
                slot ? (notes.monsters[slot.superunique] ? `In ${place}` : `${slot.name}'s old spot`) : !l.name.includes(place) && `In ${place}`,
                doorNote(place),
              ].filter(Boolean).join(', ');
              return (
                <Row key={l.id} id={`spot-${l.id}`} label={label} note={note ? cap(note) : undefined} value={notes.spots[l.id] ?? ''}
                  used={used.spots} onChange={v => put('spots', l.id, v)}
                  choices={[
                    { value: EMPTY, label: 'Nothing' },
                    ...quest.needed.map(c => ({ value: c, label: ITEMS[c].name, group: 'Items you need' })),
                    ...quest.others.map(c => ({ value: c, label: ITEMS[c].name, group: 'Other quest items' })),
                  ]} />
              );
            }}
          </ByAct>
        </Section>
      )}

      {config.namedMonsters && (
        <Section title="Named monsters" hint="Who you met in each place.">
          <ByAct rows={monsters}>
            {s => (
              <Row key={s.superunique} id={`monster-${idOf(s.superunique)}`} label={cap(s.place)} note={[`${s.name}'s old spot`, doorNote(s.place)].filter(Boolean).join(', ')}
                value={notes.monsters[s.superunique] ?? ''} used={used.monsters} onChange={v => put('monsters', s.superunique, v)}
                choices={[...monsters].sort((a, b) => a.name.localeCompare(b.name)).map(m => ({ value: m.superunique, label: m.name }))} />
            )}
          </ByAct>
        </Section>
      )}

      <Section title="Notes">
        <label htmlFor="tracker-notes" className="sr-only">Notes</label>
        <textarea id="tracker-notes" rows={5} value={notes.text} onChange={e => save({ ...notes, text: e.target.value })}
          placeholder="What Cain said, places to come back to…" className={`${FIELD} w-full px-3 py-2`} />
      </Section>
    </div>
  );
}
