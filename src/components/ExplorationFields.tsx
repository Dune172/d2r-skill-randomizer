'use client';

import { Checkbox, Tip } from './builder/FormControls';
import type { ExplorationOptions } from '@/lib/exploration';

/** The exploration options (src/lib/exploration.ts), shared by the seed generator and the Class Builder. */
export default function ExplorationFields({
  value,
  onChange,
  questHints = false,
  raceMode = false,
  idPrefix = '',
}: {
  value: ExplorationOptions;
  onChange: (next: ExplorationOptions) => void;
  /** The quest items are shuffled with hints on, so Cain has clues about them. */
  questHints?: boolean;
  /** Race Mode doesn't have these yet: greyed out, and the picks come back when it is off. */
  raceMode?: boolean;
  /** The seed form and the Class Builder are both mounted: ids must differ or a label click lands on the other one. */
  idPrefix?: string;
}) {
  // Cain needs something to talk about; the pick is kept for when there is.
  const hasClues = questHints || value.entrances || (value.goal === 'bounty' && value.namedMonsters);
  return (
    <div className="space-y-3">
      {raceMode && <p className="text-xs text-[#8a7040] italic">Not available in Race Mode yet.</p>}
      <fieldset disabled={raceMode} className={`flex flex-col gap-3 ${raceMode ? 'opacity-40 pointer-events-none' : ''}`}>
        <Checkbox
          id={`${idPrefix}namedMonsters`}
          checked={!raceMode && value.namedMonsters}
          onChange={v => onChange({ ...value, namedMonsters: v })}
          label="Shuffle named monsters"
          tooltip="Experimental. Named monsters such as Bishibosh, Fangskin and Pindleskin trade places across all five acts, at the level of their new home and with their own kind of pack. The loot stays with the place. Quest monsters such as the Countess and Radament don't move."
        />
        <Checkbox
          id={`${idPrefix}entrances`}
          checked={!raceMode && value.entrances}
          onChange={v => onChange({ ...value, entrances: v })}
          label="Shuffle dungeon entrances"
          tooltip="Experimental. The cave in the Blood Moor could lead to the Mausoleum. 25 side dungeons in Acts I, II, III and V trade doors within their act, and going back out returns you to the door you came in by. A moved dungeon's door only says “To an unknown dungeon”. In Act I a door never leads to a much harder dungeon. Main routes and Tristram stay as they are."
        />
        <fieldset disabled={!hasClues} className={hasClues || raceMode ? undefined : 'opacity-40 pointer-events-none'}>
          <Checkbox
            id={`${idPrefix}clues`}
            checked={!raceMode && hasClues && value.clues}
            onChange={v => onChange({ ...value, clues: v })}
            label="Cain's clues"
            tooltip="Talk to Deckard Cain in Acts I, II and III. His gossip names a place that holds something you need, dungeons you can skip and where some moved doors lead. Needs shuffled dungeon entrances, or shuffled quest items with hints on."
          />
        </fieldset>
        <div className="flex items-center gap-2.5">
          <label htmlFor={`${idPrefix}goal`} className="text-sm text-[#c8a870] whitespace-nowrap flex items-center">
            Goal
            <Tip text="Bounty hunt: the seed names seven monsters. Kill any five of them, then defeat Baal. Cain lists the names, and so does the tracker page. The game can't check it, so you're on your honour." />
          </label>
          <div className="relative">
            <select
              id={`${idPrefix}goal`}
              value={raceMode ? 'baal' : value.goal}
              onChange={e => onChange({ ...value, goal: e.target.value === 'bounty' ? 'bounty' : 'baal' })}
              className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-7 py-1.5 text-sm text-[#e8d5a0] focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40"
            >
              <option value="baal">Defeat Baal</option>
              <option value="bounty">Bounty hunt</option>
            </select>
            <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#7a5818] text-[10px]">▾</div>
          </div>
        </div>
      </fieldset>
    </div>
  );
}
