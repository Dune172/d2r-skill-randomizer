'use client';

import { Checkbox, Tip } from './builder/FormControls';
import { hasClues, type ExplorationOptions } from '@/lib/exploration';

/** The exploration options (src/lib/exploration.ts), shared by the seed generator and the Class Builder. */
export default function ExplorationFields({
  value,
  onChange,
  questHints = false,
  idPrefix = '',
}: {
  value: ExplorationOptions;
  onChange: (next: ExplorationOptions) => void;
  /** The quest items are shuffled with hints on, so Cain has clues about them. */
  questHints?: boolean;
  /** The seed form and the Class Builder are both mounted: ids must differ or a label click lands on the other one. */
  idPrefix?: string;
}) {
  // Cain needs something to talk about; the pick is kept for when there is.
  const cluesOn = hasClues(value, questHints);
  return (
    <div className="flex flex-col gap-3">
      <Checkbox
        id={`${idPrefix}namedMonsters`}
        checked={value.namedMonsters}
        onChange={v => onChange({ ...value, namedMonsters: v })}
        label="Shuffle named monsters"
        tooltip="Experimental. Named monsters such as Bishibosh, Fangskin and Pindleskin trade places across all five acts, at the level of their new home and with their own kind of pack. The loot stays with the place. Quest monsters such as the Countess and Radament don't move."
      />
      <Checkbox
        id={`${idPrefix}entrances`}
        checked={value.entrances}
        onChange={v => onChange({ ...value, entrances: v })}
        label="Shuffle dungeon entrances"
        tooltip="Experimental. The cave in the Blood Moor could lead to the Mausoleum. 25 side dungeons in Acts I, II, III and V and the Underground Passage trade doors within their act, and going back out returns you to the door you came in by. Enemies match the level of the door. A moved dungeon's door only says “To an unknown dungeon”. You can always walk to the Dark Wood, and Tristram and the other main routes stay as they are."
      />
      <fieldset disabled={!value.entrances} className={`pl-7 ${value.entrances ? '' : 'opacity-40 pointer-events-none'}`}>
        <Checkbox
          id={`${idPrefix}crossActs`}
          checked={value.entrances && value.crossActs}
          onChange={v => onChange({ ...value, crossActs: v })}
          label="Across acts"
          tooltip="Experimental. 13 side dungeons of Acts I, II and III can be in each other's acts, so the cave in the Cold Plains could hold the Stony Tomb. They bring their own rooms, monsters and chests. Dungeons with a quest stay in their act, and so do the Ancient Tunnels. In Act V a crypt, tomb or spider lair takes the place of the Drifter Cavern and the Icy Cellar. Bonebreaker, Coldcrow, Creeping Feature and Snapchip Shatter lose their homes and sit this one out."
        />
      </fieldset>
      <fieldset disabled={!cluesOn} className={cluesOn ? undefined : 'opacity-40 pointer-events-none'}>
        <Checkbox
          id={`${idPrefix}clues`}
          checked={cluesOn && value.clues}
          onChange={v => onChange({ ...value, clues: v })}
          label="Clues from the townspeople"
          tooltip="Choose Talk, then gossip, with anyone in the towns of Acts I, II and III. With shuffled quest items, some tell you which region holds something you need and others which region to leave for later. With shuffled dungeon entrances, they warn you about dungeons that got much harder. Deckard Cain names places to skip and says where to begin. He also tells you where some moved doors lead, or where some named monsters went if the doors stay as they are. Only the subtitles change, not the voices. Needs shuffled dungeon entrances, shuffled named monsters, or shuffled quest items with hints on."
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
            value={value.goal}
            onChange={e => onChange({ ...value, goal: e.target.value === 'bounty' ? 'bounty' : 'baal' })}
            className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-7 py-1.5 text-sm text-[#e8d5a0] focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40"
          >
            <option value="baal">Defeat Baal</option>
            <option value="bounty">Bounty hunt</option>
          </select>
          <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#7a5818] text-[10px]">▾</div>
        </div>
      </div>
    </div>
  );
}
