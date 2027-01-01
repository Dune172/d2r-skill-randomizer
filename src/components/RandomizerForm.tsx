'use client';

import { useState, useEffect, useRef } from 'react';
import { DEFAULT_OPEN_ACTS, defaultSpoiler, type OpenActsSettings } from '@/lib/randomizer/open-acts/options';
import OpenActsFields from './OpenActsFields';
import ExplorationFields from './ExplorationFields';
import MutationPicker from './mutations/MutationPicker';
import { mutationName, mutationOptionConflict } from '@/lib/mutations/custom';
import { baseGameConflict } from '@/lib/base-game';
import RotwSwitch from './RotwSwitch';
import Chevron from '@/components/Chevron';
import { ITEM_RANDO_LABELS, ITEM_RANDO_LEVELS, normalizeItemRando, type ItemRandoLevel } from '@/lib/item-rando';
import { CLASS_DEFS } from '@/lib/randomizer/config';
import { MAX_LEFT_OUT } from '@/lib/skill-mix';
import { PLAYTEST_RELEASED, showsPlaytest } from '@/lib/playtest';
import { DEFAULT_EXPLORATION, explorationActive, hasClues, pickExploration, type ExplorationOptions } from '@/lib/exploration';
import { STAT_POINT_CHOICES, normalizeStatPoints } from '@/lib/qol';

type Preset = 'custom' | 'fullshuffle' | 'season1race' | 'turbo' | 'openacts' | 'expedition';

interface FormState extends ExplorationOptions {
  enablePrereqs: boolean;
  playersCount: number;
  playersActs: number[];
  teleportStaff: boolean;
  teleportStaffLevel: number;
  teleportStaffDropSource: string;
  teleportStaffSpeed: boolean;
  horadricCube: boolean;
  hirelingAura: boolean;
  disableChat: boolean;
  xpMultiplier: number;
  xpActs: number[];
  xpDifficulties: number[];
  skillPoints: number;
  shuffleAmount: number;
  ownClassSkills: number;
  leftOutClasses: string[];
  seasonal: boolean;
  anyClassItems: boolean;
  statPoints: number;
  townSkills: boolean;
  leftClick: boolean;
  itemRando: ItemRandoLevel;
  raceMode: boolean;
  enemyShuffle: boolean;
  forgottenArts: boolean;
  openActs: OpenActsSettings;
  mutations: number[];
}

const SEASON1_PRESET: FormState = {
  enablePrereqs: true,
  playersCount: 1,
  playersActs: [1, 2, 3, 4, 5],
  teleportStaff: true,
  teleportStaffLevel: 18,
  teleportStaffDropSource: 'Corpsefire',
  teleportStaffSpeed: false,
  horadricCube: false,
  hirelingAura: true,
  disableChat: false,
  xpMultiplier: 1.5,
  xpActs: [1, 2],
  xpDifficulties: [1],
  skillPoints: 1,
  shuffleAmount: 100,
  ownClassSkills: 0,
  leftOutClasses: [],
  seasonal: true,
  anyClassItems: false,
  statPoints: 5,
  townSkills: false,
  leftClick: false,
  itemRando: 0,
  raceMode: true,
  enemyShuffle: true,
  ...DEFAULT_EXPLORATION,
  forgottenArts: false,
  openActs: DEFAULT_OPEN_ACTS,
  mutations: [],
};

const TURBO_PRESET: FormState = {
  enablePrereqs: true,
  playersCount: 1,
  playersActs: [1, 2, 3, 4, 5],
  teleportStaff: true,
  teleportStaffLevel: 6,
  teleportStaffDropSource: 'Corpsefire',
  teleportStaffSpeed: true,
  horadricCube: true,
  hirelingAura: true,
  disableChat: false,
  xpMultiplier: 3,
  xpActs: [1, 2, 3, 4, 5],
  xpDifficulties: [1, 2, 3],
  skillPoints: 1,
  shuffleAmount: 100,
  ownClassSkills: 0,
  leftOutClasses: [],
  seasonal: true,
  anyClassItems: false,
  statPoints: 5,
  townSkills: false,
  leftClick: false,
  itemRando: 0,
  raceMode: false,
  enemyShuffle: false,
  ...DEFAULT_EXPLORATION,
  forgottenArts: false,
  openActs: DEFAULT_OPEN_ACTS,
  mutations: [],
};

// Open Acts: a casual quest-item hunt. Starter characters with Acts II and III open,
// the quest items shuffled across Acts I–III, with hints and a spoiler file.
const OPEN_ACTS_PRESET: FormState = {
  enablePrereqs: true,
  playersCount: 1,
  playersActs: [1, 2, 3, 4, 5],
  teleportStaff: false,
  teleportStaffLevel: 1,
  teleportStaffDropSource: 'Corpsefire',
  teleportStaffSpeed: true,
  horadricCube: false,
  hirelingAura: true,
  disableChat: false,
  xpMultiplier: 1.5,
  xpActs: [1, 2, 3, 4, 5],
  xpDifficulties: [1],
  skillPoints: 1,
  shuffleAmount: 100,
  ownClassSkills: 0,
  leftOutClasses: [],
  seasonal: true,
  anyClassItems: false,
  statPoints: 5,
  townSkills: false,
  leftClick: false,
  itemRando: 0,
  raceMode: false,
  enemyShuffle: false,
  ...DEFAULT_EXPLORATION,
  forgottenArts: false,
  openActs: { ...DEFAULT_OPEN_ACTS, shuffle: true, acts: [2, 3] },
  mutations: [],
};

// Expedition: Open Acts plus a world that isn't where you left it. Later exploration
// options (src/lib/exploration.ts) join this preset.
const EXPEDITION_PRESET: FormState = { ...OPEN_ACTS_PRESET, enemyShuffle: true, namedMonsters: true, entrances: true, crossActs: true, clues: true };

// What the page opens on: every class shuffled with a preview of the trees, normal XP, no race rules.
const FULL_SHUFFLE_PRESET: FormState = {
  enablePrereqs: true,
  playersCount: 1,
  playersActs: [1, 2, 3, 4, 5],
  teleportStaff: false,
  teleportStaffLevel: 1,
  teleportStaffDropSource: 'Corpsefire',
  teleportStaffSpeed: true,
  horadricCube: false,
  hirelingAura: true,
  disableChat: false,
  xpMultiplier: 1,
  xpActs: [1, 2, 3, 4, 5],
  xpDifficulties: [1],
  skillPoints: 1,
  shuffleAmount: 100,
  ownClassSkills: 0,
  leftOutClasses: [],
  seasonal: true,
  anyClassItems: false,
  statPoints: 5,
  townSkills: false,
  leftClick: false,
  itemRando: 2,
  raceMode: false,
  enemyShuffle: true,
  ...DEFAULT_EXPLORATION,
  forgottenArts: false,
  openActs: { ...DEFAULT_OPEN_ACTS, shuffle: true },
  mutations: [],
};

interface RandomizerFormProps {
  initialOptions?: { enablePrereqs: boolean; playersEnabled: boolean; playersCount: number; playersActs: number[]; startingItems: { teleportStaff: boolean; teleportStaffLevel: number; teleportStaffDropSource: string; teleportStaffSpeed: boolean; horadricCube: boolean }; hirelingAura: boolean; disableChat: boolean; xpMultiplier: number; xpActs: number[]; xpDifficulties: number[]; skillPoints?: number; shuffleAmount?: number; ownClassSkills?: number; leftOutClasses?: string[]; seasonal?: boolean; anyClassItems?: boolean; statPoints?: number; townSkills?: boolean; leftClick?: boolean; itemRando?: ItemRandoLevel; baseGame?: boolean; raceMode: boolean; enemyShuffle: boolean; forgottenArts: boolean; openActs?: OpenActsSettings; mutations?: number[] } & ExplorationOptions;
  onGenerate: (seed: string, options: ExplorationOptions & { enablePrereqs: boolean; playersEnabled: boolean; playersCount: number; playersActs: number[]; startingItems: { teleportStaff: boolean; teleportStaffLevel: number; teleportStaffDropSource: string; teleportStaffSpeed: boolean; horadricCube: boolean }; hirelingAura: boolean; disableChat: boolean; xpMultiplier: number; xpActs: number[]; xpDifficulties: number[]; skillPoints: number; shuffleAmount: number; ownClassSkills: number; leftOutClasses: string[]; seasonal: boolean; anyClassItems: boolean; statPoints: number; townSkills: boolean; leftClick: boolean; itemRando: ItemRandoLevel; baseGame: boolean; raceMode: boolean; enemyShuffle: boolean; forgottenArts: boolean; openActs: OpenActsSettings; mutations: number[] }) => void;
  isLoading: boolean;
  seed: string;
  onSeedChange: (s: string) => void;
  hideSubmit?: boolean;
  /** Opened from a tester link (src/lib/playtest.ts). */
  playtest?: boolean;
}

function Tip({ text, align = 'center', width = 'w-56', below = false }: { text: string; align?: 'center' | 'right'; width?: string; below?: boolean }) {
  // Hover reveals on desktop; tap toggles `open` so the tooltip is reachable on touch.
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const pos = below ? 'top-full mt-2' : 'bottom-full mb-2';
  const alignCls = align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2';

  return (
    <span ref={ref} className="relative group/tip inline-flex items-center ml-1.5">
      <button
        type="button"
        aria-label="More information"
        onClick={e => { e.preventDefault(); e.stopPropagation(); setOpen(o => !o); }}
        className="text-[#5a3820] hover:text-[#c8a870] text-[11px] leading-none select-none transition-colors cursor-help"
      >
        ⓘ
      </button>
      <span className={`pointer-events-none absolute ${pos} ${alignCls} z-20 ${width} rounded border border-[#3a1510] bg-[#0d0305] px-2.5 py-1.5 text-xs text-[#c8a870] leading-relaxed shadow-lg transition-opacity duration-150 text-left whitespace-normal group-hover/tip:opacity-100 ${open ? 'opacity-100' : 'opacity-0'}`}>
        {text}
      </span>
    </span>
  );
}

function Checkbox({ id, checked, onChange, label, tooltip, disabled = false }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; tooltip?: string; disabled?: boolean }) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer group select-none" htmlFor={id}>
      <div className="relative flex-shrink-0">
        <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} className="sr-only peer" />
        <div className={`w-5 h-5 rounded border transition-colors duration-200 flex items-center justify-center peer-focus-visible:ring-2 peer-focus-visible:ring-[#f0c040]
          ${checked ? 'bg-[#7a1010] border-[#c42020]' : 'bg-[#090203] border-[#3a1510] group-hover:border-[#5c2218]'}`}>
          {checked && (
            <svg className="w-3 h-3 text-[#f0c040]" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      </div>
      <span className="text-sm text-[#c8a870] group-hover:text-[#f0d090] transition-colors flex items-center">
        {label}
        {tooltip && <Tip text={tooltip} />}
      </span>
    </label>
  );
}

function ActPillRow({
  acts,
  selected,
  onToggle,
  label = 'Acts',
  labels = ['I', 'II', 'III', 'IV', 'V'],
}: {
  acts: readonly number[];
  selected: number[];
  onToggle: (act: number) => void;
  label?: string;
  labels?: readonly string[];
}) {
  const actLabels = labels;
  return (
    <div className="ml-1 pl-3 border-l-2 border-[#7a1010]/60 mt-2">
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-[#c8a870] font-cinzel tracking-wide mr-0.5">{label}</span>
        {acts.map(act => {
          const active = selected.includes(act);
          return (
            <button
              key={act}
              type="button"
              onClick={() => onToggle(act)}
              className={
                active
                  ? 'px-2.5 py-0.5 rounded text-xs font-cinzel tracking-wide border border-[#8b2820] bg-[#3a0808] text-[#f0c040] transition-all duration-150 select-none'
                  : 'px-2.5 py-0.5 rounded text-xs font-cinzel tracking-wide border border-[#3a1510] bg-[#090203] text-[#7a5030] transition-all duration-150 hover:border-[#5c2218] hover:text-[#c8a870] select-none'
              }
            >
              {actLabels[act - 1]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Toggle pills for "Leave out skills from": at most MAX_LEFT_OUT classes. */
function ClassPillRow({ selected, onToggle, baseGame }: { selected: string[]; onToggle: (code: string) => void; baseGame: boolean }) {
  const full = selected.length >= MAX_LEFT_OUT;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {CLASS_DEFS.filter(def => !(baseGame && def.code === 'war')).map(def => {
        const active = selected.includes(def.code);
        const disabled = !active && full;
        return (
          <button
            key={def.code}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            title={disabled ? `Leave out at most ${MAX_LEFT_OUT} classes` : undefined}
            onClick={() => onToggle(def.code)}
            className={
              active
                ? 'px-2 py-0.5 rounded text-xs font-cinzel tracking-wide border border-[#8b2820] bg-[#3a0808] text-[#f0c040] transition-all duration-150 select-none line-through'
                : `px-2 py-0.5 rounded text-xs font-cinzel tracking-wide border border-[#3a1510] bg-[#090203] text-[#7a5030] transition-all duration-150 select-none ${disabled ? 'opacity-40 cursor-not-allowed' : 'hover:border-[#5c2218] hover:text-[#c8a870]'}`
            }
          >
            {def.name}
          </button>
        );
      })}
    </div>
  );
}

function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-px flex-1 bg-[#3a1510]/50" />
      <span className="font-cinzel text-[10px] tracking-[0.28em] uppercase text-[#c8a870]">{label}</span>
      <div className="h-px flex-1 bg-[#3a1510]/50" />
    </div>
  );
}

export default function RandomizerForm({ initialOptions, onGenerate, isLoading, seed, onSeedChange, hideSubmit, playtest = false }: RandomizerFormProps) {
  // Testers came for the Expedition options, so their page opens on them.
  const start = showsPlaytest(playtest) && !PLAYTEST_RELEASED ? EXPEDITION_PRESET : FULL_SHUFFLE_PRESET;
  const [preset, setPreset] = useState<Preset>(initialOptions ? 'custom' : start === EXPEDITION_PRESET ? 'expedition' : 'fullshuffle');
  const [enablePrereqs, setEnablePrereqs] = useState(initialOptions?.enablePrereqs ?? start.enablePrereqs);
  const [playersCount, setPlayersCount] = useState(initialOptions?.playersCount ?? start.playersCount);
  const [playersActs, setPlayersActs] = useState<number[]>(initialOptions?.playersActs ?? start.playersActs);
  const [teleportStaff, setTeleportStaff] = useState(initialOptions?.startingItems.teleportStaff ?? start.teleportStaff);
  const [teleportStaffLevel, setTeleportStaffLevel] = useState(initialOptions?.startingItems.teleportStaffLevel ?? start.teleportStaffLevel);
  const [teleportStaffDropSource, setTeleportStaffDropSource] = useState(initialOptions?.startingItems.teleportStaffDropSource ?? start.teleportStaffDropSource);
  const [teleportStaffSpeed, setTeleportStaffSpeed] = useState(initialOptions?.startingItems.teleportStaffSpeed ?? start.teleportStaffSpeed);
  const [horadricCube, setHoradricCube] = useState(initialOptions?.startingItems.horadricCube ?? start.horadricCube);
  const [hirelingAura, setHirelingAura] = useState(initialOptions?.hirelingAura ?? start.hirelingAura);
  const [disableChat, setDisableChat] = useState(initialOptions?.disableChat ?? start.disableChat);
  const [xpMultiplier, setXpMultiplier] = useState(initialOptions?.xpMultiplier ?? start.xpMultiplier);
  const [xpActs, setXpActs] = useState<number[]>(initialOptions?.xpActs ?? start.xpActs);
  const [xpDifficulties, setXpDifficulties] = useState<number[]>(initialOptions?.xpDifficulties ?? start.xpDifficulties);
  const [skillPoints, setSkillPoints] = useState(initialOptions?.skillPoints ?? start.skillPoints);
  const [shuffleAmount, setShuffleAmount] = useState(initialOptions?.shuffleAmount ?? start.shuffleAmount);
  const [ownClassSkills, setOwnClassSkills] = useState(initialOptions?.ownClassSkills ?? start.ownClassSkills);
  const [leftOutClasses, setLeftOutClasses] = useState<string[]>(initialOptions?.leftOutClasses ?? start.leftOutClasses);
  const [seasonal, setSeasonal] = useState(initialOptions?.seasonal ?? start.seasonal);
  const [anyClassItems, setAnyClassItems] = useState(initialOptions?.anyClassItems ?? start.anyClassItems);
  const [statPoints, setStatPoints] = useState(initialOptions?.statPoints ?? start.statPoints);
  const [townSkills, setTownSkills] = useState(initialOptions?.townSkills ?? start.townSkills);
  const [leftClick, setLeftClick] = useState(initialOptions?.leftClick ?? start.leftClick);
  const [itemRando, setItemRando] = useState<ItemRandoLevel>(initialOptions?.itemRando ?? start.itemRando);
  const [raceMode, setRaceMode] = useState(initialOptions?.raceMode ?? start.raceMode);
  // Forgotten Arts is challenge-only; the standard generator never enables it.
  const forgottenArts = false;
  const [enemyShuffle, setEnemyShuffle] = useState(initialOptions?.enemyShuffle ?? start.enemyShuffle);
  const [exploration, setExploration] = useState<ExplorationOptions>(pickExploration(initialOptions ?? start));
  // The spoiler file follows Race Mode's default (off in Race Mode) until changed by hand.
  const withModeSpoiler = (oa: OpenActsSettings, race: boolean) => ({ ...oa, spoiler: defaultSpoiler(race) });
  const [openActs, setOpenActs] = useState<OpenActsSettings>(
    initialOptions?.openActs ?? withModeSpoiler(start.openActs, start.raceMode));
  const [mutations, setMutations] = useState<number[]>(initialOptions?.mutations ?? start.mutations);
  // A link that uses them shows them too, so nothing is on unseen.
  const exploring = showsPlaytest(playtest) || explorationActive(exploration);
  // For players without Reign of the Warlock (src/lib/base-game.ts). Not part of any
  // preset: it describes the player's game, so a preset never changes it.
  const [baseGame, setBaseGame] = useState(initialOptions?.baseGame ?? false);
  // Everything but the preset and the seed sits behind "More options", closed at first.
  const [showMore, setShowMore] = useState(false);
  const openActsBlocked = baseGameConflict({ baseGame, openActs: true });
  const mutationsBlocked = baseGameConflict({ baseGame, mutations: 1 });
  const toggleBaseGame = (v: boolean) => {
    setBaseGame(v);
    // Full Shuffle stays Full Shuffle in a base-game mod, just without the quest items.
    if (preset === 'fullshuffle') { setOpenActs(v ? DEFAULT_OPEN_ACTS : FULL_SHUFFLE_PRESET.openActs); return; }
    if (!v) return;
    // Open Acts and mutations need Reign of the Warlock: clear them.
    if (openActs.acts.length || openActs.shuffle) { setPreset('custom'); setOpenActs(prev => ({ ...DEFAULT_OPEN_ACTS, spoiler: prev.spoiler })); }
    if (mutations.length) { setPreset('custom'); setMutations([]); }
  };
  const applyPreset = (p: Preset) => {
    setPreset(p);
    const src = p === 'fullshuffle' ? FULL_SHUFFLE_PRESET : p === 'season1race' ? SEASON1_PRESET : p === 'turbo' ? TURBO_PRESET : p === 'openacts' ? OPEN_ACTS_PRESET : p === 'expedition' ? EXPEDITION_PRESET : null;
    if (src) {
      // Open Acts and Expedition need Reign of the Warlock; the form disables them in base-game mode.
      setEnablePrereqs(src.enablePrereqs);
      setPlayersCount(src.playersCount);
      setPlayersActs(src.playersActs);
      setTeleportStaff(src.teleportStaff);
      setTeleportStaffLevel(src.teleportStaffLevel);
      setTeleportStaffDropSource(src.teleportStaffDropSource);
      setTeleportStaffSpeed(src.teleportStaffSpeed);
      setHoradricCube(src.horadricCube);
      setHirelingAura(src.hirelingAura);
      setDisableChat(src.disableChat);
      setXpMultiplier(src.xpMultiplier);
      setXpActs(src.xpActs);
      setXpDifficulties(src.xpDifficulties);
      setSkillPoints(src.skillPoints);
      setShuffleAmount(src.shuffleAmount);
      setOwnClassSkills(src.ownClassSkills);
      setLeftOutClasses(src.leftOutClasses);
      setSeasonal(src.seasonal);
      setAnyClassItems(src.anyClassItems);
      setStatPoints(src.statPoints);
      setTownSkills(src.townSkills);
      setLeftClick(src.leftClick);
      setItemRando(src.itemRando);
      setRaceMode(src.raceMode);
      setEnemyShuffle(src.enemyShuffle);
      setExploration(pickExploration(src));
      setOpenActs(withModeSpoiler(baseGame ? DEFAULT_OPEN_ACTS : src.openActs, src.raceMode));
      setMutations(src.mutations);
    }
  };

  // Wrap any manual field change to revert preset indicator to "Custom"
  function field<T>(setter: (v: T) => void) {
    return (v: T) => { setPreset('custom'); setter(v); };
  }

  const toggleAct = (act: number) => {
    setPreset('custom');
    setPlayersActs(prev => prev.includes(act) ? prev.filter(a => a !== act) : [...prev, act]);
  };

  const toggleLeftOut = (code: string) => {
    setPreset('custom');
    setLeftOutClasses(prev => prev.includes(code) ? prev.filter(c => c !== code)
      : prev.length >= MAX_LEFT_OUT ? prev : [...prev, code]);
  };

  const toggleXpAct = (act: number) => {
    setPreset('custom');
    setXpActs(prev => prev.includes(act) ? prev.filter(a => a !== act) : [...prev, act]);
  };

  const toggleXpDifficulty = (diff: number) => {
    setPreset('custom');
    setXpDifficulties(prev => prev.includes(diff) ? prev.filter(d => d !== diff) : [...prev, diff]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveSeed = seed.trim() || Math.floor(Math.random() * 2147483647).toString();
    if (!seed.trim()) onSeedChange(effectiveSeed);
    onGenerate(effectiveSeed, {
      enablePrereqs,
      playersEnabled: playersCount > 1,
      playersCount,
      playersActs,
      startingItems: { teleportStaff: forgottenArts ? false : teleportStaff, teleportStaffLevel, teleportStaffDropSource, teleportStaffSpeed, horadricCube: forgottenArts || horadricCube },
      hirelingAura,
      disableChat,
      xpMultiplier,
      xpActs,
      xpDifficulties,
      skillPoints,
      shuffleAmount,
      // A partial shuffle keeps whole trees in place, so own-class skills don't apply.
      ownClassSkills: shuffleAmount < 100 ? 0 : ownClassSkills,
      leftOutClasses: leftOutClasses.filter(c => !(baseGame && c === 'war')),
      seasonal,
      anyClassItems,
      statPoints,
      townSkills,
      leftClick,
      itemRando,
      baseGame,
      raceMode: forgottenArts ? false : raceMode,
      enemyShuffle,
      ...exploration,
      playtest,
      forgottenArts,
      openActs: baseGame ? { ...DEFAULT_OPEN_ACTS, spoiler: openActs.spoiler } : openActs,
      mutations: baseGame ? [] : mutations,
    });
  };

  const presetDesc =
    preset === 'fullshuffle'
      ? `Full Shuffle: Every class gets new skill trees, monsters move between acts${baseGame ? ' and item stats are random' : ', item stats are random and quest items hide in new places'}. You can open a preview of the trees before you download. Normal XP, no race rules.`
      : preset === 'season1race'
      ? 'Season Beta Race: Competitive preset for Normal difficulty Baal kill races. This is a beta, any and all feedback is appreciated!'
      : preset === 'turbo'
        ? 'Turbo: A power-levelling preset. 3× XP across all acts, Horadric Cube from the start, a Teleport Staff (req. level 6) dropped by Corpsefire, +15% Faster Run/Walk, and auras on all mercenaries.'
        : preset === 'openacts'
          ? 'Open Acts: A quest-item hunt. Starter characters begin with Acts II and III open, and the Horadric Cube, Staff of Kings, Khalim’s parts and other quest items are shuffled across Acts I–III, with quest-log hints and a spoiler file. 1.5× XP in Normal.'
          : preset === 'expedition'
            ? 'Expedition: Open Acts in a world that isn’t where you left it. The quest items are shuffled, ordinary monsters move between acts, named monsters trade places, and dungeon doors lead to other dungeons, so you never know what you’re walking into. Ask Cain: he knows which places matter. Turn on Race Mode to race it. Experimental.'
            : null;

  // What the mod will contain, shown while More options is closed, so a preset or a shared
  // link never hides what it changed. `changed` marks what differs from the normal game.
  const list = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
  const actList = (acts: number[]) => `Act${acts.length > 1 ? 's' : ''} ${list([...acts].sort((a, b) => a - b).map(a => ['I', 'II', 'III', 'IV', 'V'][a - 1]))}`;
  const inActs = (acts: number[]) => acts.length < 5 ? ` in ${actList(acts)}` : '';
  const onDifficulties = xpDifficulties.length < 3
    ? ` on ${list([...xpDifficulties].sort((a, b) => a - b).map(d => ['Normal', 'Nightmare', 'Hell'][d - 1]))}` : '';
  const summaryRow = (label: string, usual: string, parts: (string | false)[]) => {
    const set = parts.filter((p): p is string => !!p);
    const value = set.length ? set.join(', ') : usual;
    return { label, value: value.charAt(0).toUpperCase() + value.slice(1), changed: set.length > 0 };
  };
  const everyClass = `All ${baseGame ? 7 : 8} classes get new trees`;
  const skillsTouched = ownClassSkills > 0 || leftOutClasses.length > 0 || !enablePrereqs;
  const summary = [
    summaryRow('Skills', everyClass, [
      !raceMode && shuffleAmount === 100 && skillsTouched && everyClass,
      raceMode && 'One class gets new trees, picked by the seed',
      shuffleAmount < 100 && `${shuffleAmount}% of each tree shuffled`,
      shuffleAmount === 100 && ownClassSkills > 0 && `${ownClassSkills} of each class’s own skills kept`,
      leftOutClasses.length > 0 && `none from ${CLASS_DEFS.filter(d => leftOutClasses.includes(d.code)).map(d => d.name).join(', ')}`,
      !enablePrereqs && 'no prerequisites',
    ]),
    summaryRow('Monsters', 'In their usual acts', [
      enemyShuffle && 'Moved between acts',
      playersCount > 1 && `as tough as /players ${playersCount}${inActs(playersActs)}`,
    ]),
    summaryRow('XP and points', 'Normal', [
      xpMultiplier > 1 && `${xpMultiplier}× XP${inActs(xpActs)}${onDifficulties}`,
      skillPoints > 1 && `${skillPoints} skill points a level`,
      statPoints !== FULL_SHUFFLE_PRESET.statPoints && `${statPoints} stat points a level`,
    ]),
    summaryRow('Items', 'Normal', [
      teleportStaff && 'Teleport Staff',
      horadricCube && 'Horadric Cube from the start',
      itemRando > 0 && `${ITEM_RANDO_LABELS[itemRando].toLowerCase()} stats`,
      anyClassItems && 'class items for any class',
    ]),
    summaryRow('Quest items', 'In their usual places', [
      !baseGame && openActs.shuffle && 'Shuffled',
      !baseGame && openActs.acts.length > 0 && `${actList(openActs.acts)} open from the start`,
    ]),
    summaryRow('Exploration', exploring ? 'Normal' : '', [
      exploration.namedMonsters && 'named monsters trade places',
      exploration.entrances && `dungeon entrances shuffled${exploration.crossActs ? ' across acts' : ''}`,
      exploration.clues && hasClues(exploration, !baseGame && openActs.shuffle && openActs.hints) && 'clues from the townspeople',
      exploration.goal === 'bounty' && 'bounty hunt',
    ]),
    summaryRow('Mutations', 'None', baseGame ? [] : mutations.map(mutationName)),
    summaryRow('Mercenaries', 'Normal', [hirelingAura && 'Each has a random aura']),
    summaryRow('Race Mode', 'Off', [raceMode && 'On: same map for everyone, trees kept secret']),
    summaryRow('Also', '', [
      townSkills && 'skills work in town',
      leftClick && 'any skill on left click',
      disableChat && 'chat off',
      !seasonal && 'no seasonal decorations',
    ]),
  ].filter(row => row.value);
  summary[0].changed = true; // the skill trees always are

  return (
    <form onSubmit={handleSubmit} className="space-y-1">

      {/* Game version (first: it decides which options exist) + preset */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <RotwSwitch
          id="rotw"
          baseGame={baseGame}
          onChange={toggleBaseGame}
          offNote="Base-game mod: play a non-expansion character. No Warlock, Open Acts or mutations."
        />
        <div className="flex items-center gap-3 w-full sm:w-auto sm:ml-auto">
          <label htmlFor="preset" className="w-16 sm:w-auto flex-shrink-0 font-cinzel text-[11px] tracking-[0.25em] uppercase text-[#c8a870]">
            Preset
          </label>
          <div className="relative flex-1 sm:flex-none">
            <select
              id="preset"
              value={preset}
              onChange={e => applyPreset(e.target.value as Preset)}
              className="w-full appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                text-sm text-[#e8d5a0]
                focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                transition-colors cursor-pointer"
            >
              <option value="custom">Custom</option>
              <option value="fullshuffle" title="Full Shuffle: New skill trees for every class, monsters moved between acts, random item stats and quest items in new places. Normal XP, no race rules.">Full Shuffle</option>
              <option value="season1race" title="Season Beta Race: Competitive preset for Normal difficulty Baal kill races. This is a beta, any and all feedback is appreciated!">Season Beta Race</option>
              <option value="turbo" title="Turbo: A power-levelling preset — 3× XP across all acts, Horadric Cube from the start, a Teleport Staff (req. level 6) dropped by Corpsefire, +15% Faster Run/Walk, and auras on all mercenaries.">Turbo</option>
              <option value="openacts" disabled={baseGame} title="Open Acts: A quest-item hunt. Starter characters begin with Acts II and III open, and the Horadric Cube, Staff of Kings, Khalim’s parts and other quest items are shuffled across Acts I–III, with quest-log hints and a spoiler file. 1.5× XP in Normal.">Open Acts</option>
              {showsPlaytest(playtest) && <option value="expedition" disabled={baseGame}>Expedition (experimental)</option>}
            </select>
            <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
        </div>
        </div>
      </div>

      {/* What you'll get, then More options (kept mounted while closed, so nothing picked is lost) */}
      <div className="pt-4 pb-3 space-y-5">
        <p className="max-w-5xl text-sm leading-relaxed text-pretty text-[#c8a870]">
          {presetDesc ?? 'Your own mix of options.'}
        </p>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {summary.map(row => (
            <div key={row.label} className="flex gap-3">
              <dt className="w-28 flex-shrink-0 text-[#a89060]">{row.label}</dt>
              <dd className={row.changed ? 'text-[#f0c040]' : 'text-[#e8d5a0]'}>{row.value}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          aria-expanded={showMore}
          aria-controls="more-options"
          onClick={() => setShowMore(v => !v)}
          className="w-full flex items-center justify-between gap-4 rounded border border-[#8a6020] bg-[#1a0d08] px-4 py-3 text-left
            hover:border-[#c8942a] hover:bg-[#241208] transition-colors
            focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f0c040]"
        >
          <span>
            <span className="block font-cinzel font-bold text-sm tracking-[0.18em] uppercase text-[#f0c040]">
              {showMore ? 'Fewer options' : 'More options'}
            </span>
            <span className="block mt-1 text-xs leading-relaxed text-[#c8a870]">
              {baseGame
                ? 'Skills, monsters, XP, items, mercenaries, Race Mode'
                : `Skills, monsters, XP, items, ${exploring ? 'exploration, ' : ''}quest items, mutations, mercenaries, Race Mode`}
            </span>
          </span>
          <Chevron className={`w-4 text-[#f0c040] transition-transform duration-200 ${showMore ? 'rotate-180' : ''}`} />
        </button>
      </div>

      <div id="more-options" hidden={!showMore} className="space-y-3 pb-3">
      {/* Gameplay section */}
      <div className="space-y-3 pt-1 pb-2">
        <SectionDivider label="Gameplay" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {/* Left: Disable chat + Prereqs + Proc pool */}
          <div className="flex flex-col justify-start gap-3">
            <Checkbox
              id="enemyShuffle"
              checked={enemyShuffle}
              onChange={field(setEnemyShuffle)}
              label="Randomize monsters"
              tooltip="Ordinary enemy families move between acts, with stats and rewards balanced for their new areas. Bosses and scripted encounters stay in place."
            />
            <Checkbox
              id="disableChat"
              checked={disableChat}
              onChange={field(setDisableChat)}
              label="Disable chat"
              tooltip="Removes the in-game chat box. Keeps the screen clean during races and prevents /players from being used."
            />
            <Checkbox
              id="enablePrereqs"
              checked={!enablePrereqs}
              onChange={v => field(setEnablePrereqs)(!v)}
              label="No skill prerequisites"
              tooltip="Removes skill prerequisites, letting you invest points in any skill freely without unlocking earlier ones first."
            />
            <Checkbox
              id="noSeason"
              checked={!seasonal}
              onChange={v => field(setSeasonal)(!v)}
              label="Skip seasonal decorations"
              tooltip="Leaves the autumn and winter town decorations out of the mod. The download gets about 50 MB smaller, and it's easier to combine with other mods that change towns or map art. Skills are unaffected."
            />

          </div>

          {/* Right: XP Boost */}
          <div className="flex flex-col justify-start gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <label htmlFor="xpMultiplier" className="text-sm text-[#c8a870] whitespace-nowrap flex items-center">
                  XP Boost
                  <Tip text="Multiplies experience gained from monsters. Select which acts and difficulties it applies to below." />
                </label>
                <div className="relative">
                  <select
                    id="xpMultiplier"
                    value={xpMultiplier}
                    onChange={e => { setPreset('custom'); setXpMultiplier(Number(e.target.value)); }}
                    className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                      text-sm text-[#e8d5a0]
                      focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                      transition-colors cursor-pointer"
                  >
                    <option value={1}>1×</option>
                    <option value={1.5}>1.5×</option>
                    <option value={2}>2×</option>
                    <option value={2.5}>2.5×</option>
                    <option value={3}>3×</option>
                  </select>
                  <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
                </div>
              </div>
              {xpMultiplier > 1 && (
                <>
                  <ActPillRow acts={[1, 2, 3, 4, 5]} selected={xpActs} onToggle={toggleXpAct} />
                  <ActPillRow
                    acts={[1, 2, 3]}
                    selected={xpDifficulties}
                    onToggle={toggleXpDifficulty}
                    label="Diff"
                    labels={['Normal', 'NM', 'Hell']}
                  />
                </>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <label htmlFor="shuffleAmount" className="text-sm text-[#c8a870] whitespace-nowrap flex items-center">
                Shuffle amount
                <Tip text="How much of each class's skill tree gets shuffled. At 50% or 25%, every class keeps its own tree pages and the rest of its skills stay in their normal spots." />
              </label>
              <div className="relative">
                <select
                  id="shuffleAmount"
                  value={shuffleAmount}
                  onChange={e => { setPreset('custom'); setShuffleAmount(Number(e.target.value)); }}
                  className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                    text-sm text-[#e8d5a0]
                    focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                    transition-colors cursor-pointer"
                >
                  <option value={100}>100% (full)</option>
                  <option value={50}>50%</option>
                  <option value={25}>25%</option>
                </select>
                <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <label htmlFor="ownClassSkills" className="text-sm text-[#c8a870] whitespace-nowrap flex items-center">
                Own-class skills
                <Tip text="How many of its own skills each class keeps. The rest come from other classes, and all of them are mixed into new tree pages. 10 gives a class a familiar core with 20 borrowed skills. Only with a 100% shuffle." />
              </label>
              <div className="relative">
                <select
                  id="ownClassSkills"
                  value={shuffleAmount < 100 ? 0 : ownClassSkills}
                  disabled={shuffleAmount < 100}
                  onChange={e => { setPreset('custom'); setOwnClassSkills(Number(e.target.value)); }}
                  className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                    text-sm text-[#e8d5a0] disabled:opacity-50 disabled:cursor-not-allowed
                    focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                    transition-colors cursor-pointer"
                >
                  <option value={0}>Any (full shuffle)</option>
                  {[5, 10, 15, 20, 25, 30].map(n => <option key={n} value={n}>{n} of 30</option>)}
                </select>
                <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="text-sm text-[#c8a870] whitespace-nowrap flex items-center">
                Leave out skills from
                <Tip text={`None of these classes' skills appear on any class. Their slots get copies of other classes' skills, spread over every class. Up to ${MAX_LEFT_OUT}.`} />
              </span>
              <ClassPillRow selected={leftOutClasses} onToggle={toggleLeftOut} baseGame={baseGame} />
            </div>
          </div>
        </div>
      </div>

      {/* Quality of life section */}
      <div className="space-y-3 pt-1 pb-2">
        <SectionDivider label="Quality of life" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div className="flex flex-col justify-start gap-3">
            <div className="flex items-center gap-2.5">
              <label htmlFor="skillPoints" className="text-sm text-[#c8a870] whitespace-nowrap flex items-center">
                Skill points
                <Tip text="Skill points you get each time you level up. Quest rewards are unchanged. More points let you use more of your shuffled skills, so the game gets easier." />
              </label>
              <div className="relative">
                <select
                  id="skillPoints"
                  value={skillPoints}
                  onChange={e => { setPreset('custom'); setSkillPoints(Number(e.target.value)); }}
                  className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                    text-sm text-[#e8d5a0]
                    focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                    transition-colors cursor-pointer"
                >
                  <option value={1}>1 per level</option>
                  <option value={2}>2 per level</option>
                  <option value={3}>3 per level</option>
                </select>
                <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <label htmlFor="statPoints" className="text-sm text-[#c8a870] whitespace-nowrap flex items-center">
                Stat points
                <Tip text="Stat points you get each time you level up (vanilla is 5). More points make the game easier." />
              </label>
              <div className="relative">
                <select
                  id="statPoints"
                  value={statPoints}
                  onChange={e => { setPreset('custom'); setStatPoints(normalizeStatPoints(e.target.value)); }}
                  className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                    text-sm text-[#e8d5a0]
                    focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                    transition-colors cursor-pointer"
                >
                  {STAT_POINT_CHOICES.map(n => <option key={n} value={n}>{n} per level</option>)}
                </select>
                <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
              </div>
            </div>
          </div>
          <div className="flex flex-col justify-start gap-3">
            <Checkbox
              id="townSkills"
              checked={townSkills}
              onChange={field(setTownSkills)}
              label="Skills usable in town"
              tooltip="Lets you cast every class skill in town: armors, buffs, summons, Teleport and the rest. Monsters never come to town, so it changes no fight."
            />
            <Checkbox
              id="leftClick"
              checked={leftClick}
              onChange={field(setLeftClick)}
              label="Any skill on left click"
              tooltip="Every skill that isn't an aura or a passive can go on left click, also on its own class. Shuffled skills on another class already can. Auras stay right click only, because putting them on left click breaks the controller aura toggle."
            />
          </div>
        </div>
      </div>

      {/* Items section */}
      <div className="space-y-3 pt-1 pb-2">
        <SectionDivider label="Items" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left: Teleport Staff */}
          <div className={teleportStaff ? 'rounded border border-[#5c1818] bg-[#1a0606]/50 p-3 min-w-0 sm:w-fit sm:justify-self-start' : ''}>
            <Checkbox
              id="teleportStaff"
              checked={!forgottenArts && teleportStaff}
              disabled={forgottenArts}
              onChange={field(setTeleportStaff)}
              label="Teleport Staff"
              tooltip="Starts you with a staff that has Teleport charges. Use 'Dropped By' to set which boss drops it, and 'Req. Level' to control when it becomes usable."
            />

            {teleportStaff && !forgottenArts && (
              <>
                <div className="flex flex-wrap gap-x-6 gap-y-2 mt-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <label htmlFor="teleportStaffDropSource" className="font-cinzel text-[11px] tracking-[0.25em] uppercase text-[#c8a870] whitespace-nowrap">
                      Dropped By
                    </label>
                    <div className="relative min-w-0">
                      <select
                        id="teleportStaffDropSource"
                        value={teleportStaffDropSource}
                        onChange={e => { setPreset('custom'); setTeleportStaffDropSource(e.target.value); }}
                        className="w-full appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                          text-sm text-[#e8d5a0]
                          focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                          transition-colors cursor-pointer"
                      >
                        <option value="Corpsefire">Corpsefire</option>
                        <option value="Griswold">Griswold</option>
                        <option value="Coldworm the Burrower">Coldworm the Burrower</option>
                      </select>
                      <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <label htmlFor="teleportStaffLevel" className="font-cinzel text-[11px] tracking-[0.25em] uppercase text-[#c8a870] whitespace-nowrap">
                      Req. Level
                    </label>
                    <div className="relative">
                      <select
                        id="teleportStaffLevel"
                        value={teleportStaffLevel}
                        onChange={e => { setPreset('custom'); setTeleportStaffLevel(Number(e.target.value)); }}
                        className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                          text-sm text-[#e8d5a0]
                          focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                          transition-colors cursor-pointer"
                      >
                        <option value={1}>1</option>
                        <option value={6}>6</option>
                        <option value={12}>12</option>
                        <option value={18}>18</option>
                        <option value={24}>24</option>
                      </select>
                      <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
                    </div>
                  </div>
                </div>
                <div className="mt-2">
                  <Checkbox
                    id="teleportStaffSpeed"
                    checked={teleportStaffSpeed}
                    onChange={field(setTeleportStaffSpeed)}
                    label="+15% Faster Run/Walk"
                    tooltip="Adds a +15% Faster Run/Walk bonus to the staff. Disabled in race presets to keep movement speed competitive."
                  />
                </div>
              </>
            )}
          </div>

          {/* Right: Horadric Cube */}
          <div className="flex flex-col justify-start">
            <Checkbox
              id="horadricCube"
              checked={forgottenArts || horadricCube}
              disabled={forgottenArts}
              onChange={field(setHoradricCube)}
              label="Start with Horadric Cube"
              tooltip="Adds a Horadric Cube to your starting inventory, giving you extra stash space from the very beginning."
            />
            <div className="mt-3">
              <Checkbox
                id="anyClassItems"
                checked={anyClassItems}
                onChange={field(setAnyClassItems)}
                label="Any class can use class items"
                tooltip="Every class can equip orbs, shrunken heads, Paladin shields, Barbarian helms, Druid pelts, Amazon bows, spears and javelins, cloaks and grimoires. Their skill bonuses still only count for the class they name. Claws stay Assassin-only, because other classes have no claw attack animations."
              />
            </div>
            <div className="mt-3 flex items-center gap-2.5">
              <label htmlFor="itemRando" className="text-sm text-[#c8a870] whitespace-nowrap flex items-center">
                Item stats
                <Tip text="Rerolls the stats on unique items, set items, set bonuses and runewords. Each stat is swapped for one of similar strength, taken from vanilla items of the same kind and of the same level or lower. Partly random rerolls about half of each item's stats. Sockets, ethereal and similar traits stay. Class items (orbs, staves, pelts, class sets and so on) keep their class: their skill bonuses are for that class and its shuffled trees." />
              </label>
              <div className="relative">
                <select
                  id="itemRando"
                  value={itemRando}
                  onChange={e => { setPreset('custom'); setItemRando(normalizeItemRando(e.target.value)); }}
                  className="appearance-none rounded border border-[#3a1510] bg-[#090203] pl-3 pr-8 py-2
                    text-sm text-[#e8d5a0]
                    focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
                    transition-colors cursor-pointer"
                >
                  {ITEM_RANDO_LEVELS.map(l => <option key={l} value={l}>{ITEM_RANDO_LABELS[l]}</option>)}
                </select>
                <Chevron className="pointer-events-none absolute right-2.5 top-1/2 w-3 -translate-y-1/2 text-[#c8942a]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Exploration section */}
      {exploring && <div className="space-y-3 pt-1 pb-2">
        <SectionDivider label="Exploration" />
        <ExplorationFields
          value={exploration}
          onChange={field(setExploration)}
          questHints={!baseGame && openActs.shuffle && openActs.hints}
        />
      </div>}

      {/* Open Acts section */}
      <div className="space-y-3 pt-1 pb-2">
        <SectionDivider label="Open Acts" />
        {openActsBlocked && <p className="text-xs text-[#8a7040] italic">{openActsBlocked}</p>}
        <fieldset disabled={!!openActsBlocked} className={openActsBlocked ? 'opacity-40 pointer-events-none' : undefined}>
          <OpenActsFields
            value={openActs}
            onChange={v => { setPreset('custom'); setOpenActs(v); }}
            raceMode={raceMode}
          />
        </fieldset>
      </div>

      {/* Mutations section */}
      <div className="space-y-3 pt-1 pb-2">
        <SectionDivider label="Mutations" />
        {mutationsBlocked && <p className="text-xs text-[#8a7040] italic">{mutationsBlocked}</p>}
        <fieldset disabled={!!mutationsBlocked} className={mutationsBlocked ? 'opacity-40 pointer-events-none' : undefined}>
          <MutationPicker
            value={mutations}
            onChange={field(setMutations)}
            blocked={id => mutationsBlocked ?? mutationOptionConflict(id, { openActsShuffle: openActs.shuffle })}
          />
        </fieldset>
      </div>

      {/* Hirelings section */}
      <div className="space-y-3 pt-1 pb-2">
        <SectionDivider label="Mercenaries" />

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Checkbox
            id="hirelingAura"
            checked={hirelingAura}
            onChange={field(setHirelingAura)}
            label="All mercenaries have an aura"
            tooltip="Randomizes each mercenary to grant a random Paladin aura, giving a passive bonus to you and your party."
          />
        </div>
      </div>

      {/* Race Mode */}
      <div className="space-y-3 pt-1 pb-2">
        <div className="h-px bg-[#3a1510]/50" />
        <Checkbox
          id="raceMode"
          checked={!forgottenArts && raceMode}
          disabled={forgottenArts}
          onChange={v => { field(setRaceMode)(v); setOpenActs(prev => withModeSpoiler(prev, v)); }}
          label="Race Mode"
          tooltip="Includes -seed in the launch shortcut and manual args, locking the map seed so all racers see the same maps. Also hides the spoiler so the randomized skill trees stay secret, and leaves the lists of moved monsters and dungeon doors out of the zip."
        />
      </div>
      </div>{/* more-options */}

      {/* Seed */}
      <div className="pt-1 pb-2">
        <div className="flex items-center gap-3">
          <label htmlFor="seed" className="w-16 sm:w-auto flex-shrink-0 font-cinzel text-[11px] tracking-[0.25em] uppercase text-[#c8a870]">
            Seed
          </label>
          <input
            id="seed"
            type="text"
            value={seed}
            onChange={e => onSeedChange(e.target.value)}
            placeholder="Leave blank for a random seed"
            className="flex-1 min-w-0 rounded bg-[#090203] border border-[#3a1510] px-3 py-2 text-[#e8d5a0] placeholder-[#4a3020]
              focus:outline-none focus:border-[#7a3020] focus:ring-1 focus:ring-[#7a3020]/40
              transition-colors text-sm"
          />
        </div>
      </div>

      {/* Submit */}
      {!hideSubmit && (
        <div className="pt-1">
          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded py-3
              font-cinzel font-bold tracking-[0.22em] text-sm uppercase text-[#e8d5a0]
              bg-gradient-to-b from-[#5c1010] to-[#380808]
              border border-[#8b2820]
              hover:from-[#7a1818] hover:to-[#480e0e] hover:border-[#c42020]
              disabled:opacity-40 disabled:cursor-not-allowed
              transition-all duration-200
              shadow-[0_0_14px_rgba(139,40,32,0.22)] hover:shadow-[0_0_26px_rgba(196,32,32,0.38)]"
          >
            {isLoading ? 'Generating…' : 'Generate Mod'}
          </button>
          <p className="mt-2 text-center text-[11px] text-[#8a7040] italic">
            {baseGame
              ? 'Built for the base game: play a non-expansion character.'
              : 'Built for Reign of the Warlock. No expansion? Switch “Reign of the Warlock” off at the top.'}
          </p>
        </div>
      )}
    </form>
  );
}
