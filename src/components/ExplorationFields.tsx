'use client';

import { Checkbox } from './builder/FormControls';
import type { ExplorationOptions } from '@/lib/exploration';

/** The exploration options (src/lib/exploration.ts), shared by the seed generator and the Class Builder. */
export default function ExplorationFields({
  value,
  onChange,
  raceMode = false,
  idPrefix = '',
}: {
  value: ExplorationOptions;
  onChange: (next: ExplorationOptions) => void;
  /** Race Mode doesn't have these yet: greyed out, and the picks come back when it is off. */
  raceMode?: boolean;
  /** The seed form and the Class Builder are both mounted: ids must differ or a label click lands on the other one. */
  idPrefix?: string;
}) {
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
      </fieldset>
    </div>
  );
}
