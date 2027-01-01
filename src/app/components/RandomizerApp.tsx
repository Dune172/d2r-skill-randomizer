'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import RandomizerForm from '@/components/RandomizerForm';
import SkillTreePreview from '@/components/SkillTreePreview';
import ProgressIndicator from '@/components/ProgressIndicator';
import { InstallInstructions } from './InstallInstructions';
import { pickRaceClassName } from '@/lib/classes';
import type { PreviewData } from '@/lib/randomizer/types';
import { generateMod } from '@/lib/generate-mod';
import AdUnit from './AdUnit';
import PlaytestNote from './PlaytestNote';
import TrackerLink from './TrackerLink';
import { DEFAULT_OPEN_ACTS, openActsFromParams, openActsToParams, type OpenActsSettings } from '@/lib/randomizer/open-acts/options';
import { encodeMutationParam, parseMutationParam } from '@/lib/mutations/custom';
import { parseSkillPoints } from '@/lib/skill-points';
import { parseShuffleAmount, shuffleAmountParam } from '@/lib/shuffle-amount';
import { leftOutParam, ownClassSkillsParam, parseLeftOutClasses, parseOwnClassSkills } from '@/lib/skill-mix';
import { modExtrasFromParams, modExtrasParams } from '@/lib/mod-extras';
import { DEFAULT_QOL, qolFromParams, qolParams } from '@/lib/qol';
import { DEFAULT_EXPLORATION, explorationFromParams, explorationParams, pickExploration, type ExplorationOptions } from '@/lib/exploration';
import { baseGameFromParams, baseGameParams } from '@/lib/base-game';
import { itemRandoParam, parseItemRando, type ItemRandoLevel } from '@/lib/item-rando';
import { SITE_UPDATED, SITE_VERSION } from '@/lib/site-version';
import { pickStrangeSkill } from '@/lib/strange-skill';

type Status = 'idle' | 'generating' | 'building' | 'ready' | 'error';

interface Options extends ExplorationOptions {
  enablePrereqs: boolean;
  playersEnabled: boolean;
  playersCount: number;
  playersActs: number[];
  startingItems: { teleportStaff: boolean; teleportStaffLevel: number; teleportStaffDropSource: string; teleportStaffSpeed: boolean; horadricCube: boolean };
  hirelingAura: boolean;
  disableChat: boolean;
  xpMultiplier: number;
  xpActs: number[];
  xpDifficulties: number[];
  /** Skill points per level, 1–3. */
  skillPoints: number;
  /** Shuffle amount: 100 (full), 50 or 25. */
  shuffleAmount: number;
  /** Own-class skills 0–30 (src/lib/skill-mix.ts); 0 is a normal shuffle. */
  ownClassSkills: number;
  /** Classes whose skills are left out (src/lib/skill-mix.ts). */
  leftOutClasses: string[];
  /** Seasonal town decorations (src/lib/mod-extras.ts). */
  seasonal: boolean;
  /** Every class can equip class-only items. */
  anyClassItems: boolean;
  /** Stat points per level: 5, 7 or 10 (src/lib/qol.ts). */
  statPoints: number;
  /** Every class skill usable in town. */
  townSkills: boolean;
  /** Every non-aura, non-passive skill can go on left click. */
  leftClick: boolean;
  /** Built for players without Reign of the Warlock (src/lib/base-game.ts). */
  baseGame: boolean;
  /** Unique, set and runeword properties: 0 vanilla, 1 partly, 2 fully random (src/lib/item-rando.ts). */
  itemRando: ItemRandoLevel;
  raceMode: boolean;
  enemyShuffle: boolean;
  forgottenArts: boolean;
  openActs: OpenActsSettings;
  /** Player-picked mutation ids (sorted). */
  mutations: number[];
}

const defaultOptions: Options = {
  enablePrereqs: true,
  playersEnabled: false,
  playersCount: 1,
  playersActs: [1, 2, 3, 4, 5],
  startingItems: { teleportStaff: false, teleportStaffLevel: 1, teleportStaffDropSource: 'Corpsefire', teleportStaffSpeed: true, horadricCube: false },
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
  ...DEFAULT_QOL,
  baseGame: false,
  itemRando: 0,
  raceMode: false,
  enemyShuffle: false,
  ...DEFAULT_EXPLORATION,
  forgottenArts: false,
  openActs: DEFAULT_OPEN_ACTS,
  mutations: [],
};

function parseOptionsFromParams(p: URLSearchParams | ReturnType<typeof useSearchParams>): Options | null {
  if (!p.has('seed')) return null;
  const playersCount = Math.min(8, Math.max(1, Number(p.get('players')) || 1));
  const staffLevel = Number(p.get('teleportStaff')) || 0;
  return {
    enablePrereqs: p.get('noPrereqs') !== '1',
    playersEnabled: playersCount > 1,
    playersCount,
    playersActs: p.has('acts')
      ? p.get('acts')!.split(',').map(Number).filter(n => n >= 1 && n <= 5)
      : [1, 2, 3, 4, 5],
    startingItems: {
      teleportStaff: staffLevel > 0,
      teleportStaffLevel: staffLevel || 1,
      teleportStaffDropSource: p.get('dropSource') || 'Corpsefire',
      teleportStaffSpeed: p.get('staffSpeed') !== '0',
      horadricCube: p.get('cube') === '1',
    },
    hirelingAura: p.get('hirelingAura') !== '0',
    disableChat: p.get('disableChat') === '1',
    xpMultiplier: Math.min(3, Math.max(1, Number(p.get('xpMultiplier')) || 1)),
    xpActs: p.has('xpActs')
      ? p.get('xpActs')!.split(',').map(Number).filter(n => n >= 1 && n <= 5)
      : [1, 2, 3, 4, 5],
    // Absent on old shared links — those scaled all difficulties, so default to all three.
    xpDifficulties: p.has('xpDifficulties')
      ? p.get('xpDifficulties')!.split(',').map(Number).filter(n => n >= 1 && n <= 3)
      : [1, 2, 3],
    skillPoints: parseSkillPoints(p.get('skillPoints')),
    shuffleAmount: parseShuffleAmount(p.get('shuffle')),
    ownClassSkills: parseOwnClassSkills(p.get('own')),
    leftOutClasses: parseLeftOutClasses(p.get('leaveOut')),
    ...modExtrasFromParams(name => p.get(name)),
    ...qolFromParams(name => p.get(name)),
    baseGame: baseGameFromParams(name => p.get(name)),
    itemRando: parseItemRando(p.get('items')),
    raceMode: p.get('raceMode') !== '0',
    enemyShuffle: p.get('enemyShuffle') === '1',
    ...explorationFromParams(name => p.get(name)),
    forgottenArts: false, // challenge-only
    // Absent on links from before Open Acts, which then stays off.
    openActs: openActsFromParams(name => p.get(name), p.get('raceMode') !== '0'),
    mutations: parseMutationParam(p.get('mut')),
  };
}

export default function RandomizerApp() {
  const searchParams = useSearchParams();

  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [currentSeed, setCurrentSeed] = useState<number | null>(null);
  const [modCount, setModCount] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/counter').then(r => r.json()).then(d => setModCount(d.count)).catch(() => {});
  }, []);
  const [currentOptions, setCurrentOptions] = useState<Options>(
    () => parseOptionsFromParams(searchParams) ?? { ...defaultOptions }
  );
  // Opened from a tester link. Kept for every mod made here, and so for every link shared.
  const [playtest] = useState(() => searchParams.get('playtest') === '1');
  const [seed, setSeed] = useState<string>(() => searchParams.get('seed') ?? '');

  const buildQueryParams = (seed: number, opts: Options = currentOptions) => {
    const playersParam = opts.playersEnabled && opts.playersCount > 1
      ? `&players=${opts.playersCount}`
      : '';
    const staffParam = opts.startingItems.teleportStaff
      ? `&teleportStaff=${opts.startingItems.teleportStaffLevel}&dropSource=${opts.startingItems.teleportStaffDropSource}${opts.startingItems.teleportStaffSpeed ? '' : '&staffSpeed=0'}`
      : '';
    const cubeParam = opts.startingItems.horadricCube ? '&cube=1' : '';
    const actsParam = opts.playersEnabled && opts.playersCount > 1
      ? `&acts=${[...opts.playersActs].sort((a, b) => a - b).join(',')}`
      : '';
    const noPrereqsParam    = !opts.enablePrereqs  ? '&noPrereqs=1'    : '';
    const hirelingAuraParam = !opts.hirelingAura   ? '&hirelingAura=0' : '';
    const disableChatParam  = opts.disableChat     ? '&disableChat=1'  : '';
    const xpParam           = opts.xpMultiplier > 1 ? `&xpMultiplier=${opts.xpMultiplier}` : '';
    const xpActsParam       = opts.xpMultiplier > 1 ? `&xpActs=${[...opts.xpActs].sort((a, b) => a - b).join(',')}` : '';
    const xpDiffParam       = opts.xpMultiplier > 1 ? `&xpDifficulties=${[...opts.xpDifficulties].sort((a, b) => a - b).join(',')}` : '';
    const raceModeParam     = !opts.raceMode ? '&raceMode=0' : '';
    const enemyParam = opts.enemyShuffle ? '&enemyShuffle=1' : '';
    const skillPointsParam = opts.skillPoints > 1 ? `&skillPoints=${opts.skillPoints}` : '';
    const shuffleParam = shuffleAmountParam(opts.shuffleAmount) ? `&${shuffleAmountParam(opts.shuffleAmount)}` : '';
    const skillMixParam = [ownClassSkillsParam(opts.ownClassSkills), leftOutParam(opts.leftOutClasses)]
      .filter(Boolean).map(p => `&${p}`).join('');
    const extrasParam = [...modExtrasParams(opts), ...qolParams(opts), ...explorationParams(opts), ...baseGameParams(opts.baseGame), itemRandoParam(opts.itemRando)]
      .filter(Boolean).map(p => `&${p}`).join('');
    // Part of the download cache key: /api/download parses it back the same way.
    const mutParam = opts.mutations.length ? `&mut=${encodeMutationParam(opts.mutations)}` : '';
    return `seed=${seed}${playersParam}${staffParam}${cubeParam}${actsParam}${noPrereqsParam}${hirelingAuraParam}${disableChatParam}${xpParam}${xpActsParam}${xpDiffParam}${raceModeParam}${enemyParam}${skillPointsParam}${shuffleParam}${skillMixParam}${extrasParam}${opts.forgottenArts ? '&forgottenArts=1' : ''}${openActsToParams(opts.openActs, opts.raceMode)}${mutParam}`;
  };

  const handleGenerate = async (seedInput: string, options: Options) => {
    setCurrentOptions(options);
    setStatus('generating');
    setErrorMessage('');
    setPreview(null);

    try {
      const previewRes = await fetch('/api/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seed: seedInput, forgottenArts: options.forgottenArts, mutations: options.mutations, shuffleAmount: options.shuffleAmount, ownClassSkills: options.ownClassSkills, leftOutClasses: options.leftOutClasses, baseGame: options.baseGame, playtest: options.playtest }),
      });

      if (!previewRes.ok) {
        const err = await previewRes.json();
        throw new Error(err.error || 'Preview failed');
      }

      const data: PreviewData = await previewRes.json();
      setPreview(data);
      setCurrentSeed(data.seed);
      setSeed(String(data.seed));

      const params = buildQueryParams(data.seed, options);
      window.history.replaceState(null, '', `${new URL(window.location.href).pathname}?${params}`);

      setStatus('building');
      const buildingStart = Date.now();
      const buildBody = JSON.stringify({ seed: data.seed, enablePrereqs: options.enablePrereqs, playersEnabled: options.playersEnabled, playersCount: options.playersCount, playersActs: options.playersActs, startingItems: options.startingItems, hirelingAura: options.hirelingAura, disableChat: options.disableChat, xpMultiplier: options.xpMultiplier, xpActs: options.xpActs, xpDifficulties: options.xpDifficulties, skillPoints: options.skillPoints, shuffleAmount: options.shuffleAmount, ownClassSkills: options.ownClassSkills, leftOutClasses: options.leftOutClasses, seasonal: options.seasonal, anyClassItems: options.anyClassItems, statPoints: options.statPoints, townSkills: options.townSkills, leftClick: options.leftClick, baseGame: options.baseGame, itemRando: options.itemRando, raceMode: options.raceMode, enemyShuffle: options.enemyShuffle, ...pickExploration(options), forgottenArts: options.forgottenArts, openActs: options.openActs, mutations: options.mutations });

      await generateMod(buildBody, setErrorMessage);

      const elapsed = Date.now() - buildingStart;
      if (elapsed < 6000) await new Promise(r => setTimeout(r, 6000 - elapsed));

      setStatus('ready');
      fetch('/api/counter').then(r => r.json()).then(d => setModCount(d.count)).catch(() => {});
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const handleDownload = () => {
    if (currentSeed === null) return;
    window.open(`/api/download?${buildQueryParams(currentSeed)}`, '_blank');
  };

  // Race Mode keeps its trees secret, so it names nothing (Mystery Box: see the picker).
  const strange = preview && !currentOptions.raceMode ? pickStrangeSkill(preview) : null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 md:py-8 space-y-6">
      {playtest && <PlaytestNote />}

      {/* ── Form panel ── */}
      <div className="rounded-lg border border-[#4a1e14] bg-[#0c0405]/80 p-4 md:p-6 panel-shadow">
        <RandomizerForm
          initialOptions={parseOptionsFromParams(searchParams) ?? undefined}
          onGenerate={handleGenerate}
          isLoading={status === 'generating' || status === 'building'}
          seed={seed}
          onSeedChange={setSeed}
          hideSubmit={status === 'ready'}
          playtest={playtest}
        />

        {status === 'ready' && (
          <div className="pt-3 space-y-3">
            {strange && (
              <p className="text-center text-base text-[#e8d5a0]">
                Your {strange.className} has <strong className="text-[#f0c040]">{strange.skillName}</strong>.
              </p>
            )}
            <button
              onClick={handleDownload}
              className="w-full rounded py-3
                font-cinzel font-bold tracking-[0.22em] text-sm uppercase text-[#c8d8f8]
                bg-gradient-to-b from-[#121838] to-[#0a1028]
                border border-[#283878]
                hover:from-[#1a2448] hover:to-[#101830] hover:border-[#4858c0]
                transition-all duration-200
                shadow-[0_0_16px_rgba(40,56,120,0.30)] hover:shadow-[0_0_28px_rgba(72,88,192,0.42)]"
            >
              Download Zip
            </button>

            {currentSeed !== null && <TrackerLink seed={currentSeed} options={currentOptions} />}

            {currentOptions.raceMode && currentSeed !== null && (
              <div className="rounded p-3 bg-[#0a2010]/60 border border-[#2a5a2a] text-center space-y-1">
                <div className="font-cinzel font-bold tracking-[0.22em] text-sm uppercase text-[#c8942a]">
                  Race Class: {pickRaceClassName(currentSeed, currentOptions.baseGame)}
                </div>
                <div className="text-[11px] text-[#6abf6a]">
                  Everyone on this seed plays the {pickRaceClassName(currentSeed, currentOptions.baseGame)}. All other classes are Prayer filler.
                </div>
              </div>
            )}

            <div className="pt-0.5">
              <InstallInstructions seed={currentSeed!} baseGame={currentOptions.baseGame} raceMode={currentOptions.raceMode} forgottenArts={currentOptions.forgottenArts} openActs={currentOptions.openActs} mutations={currentOptions.mutations} playtest={currentOptions.playtest} />
            </div>
          </div>
        )}

        {status !== 'idle' && (
          <div className="flex justify-center pt-3">
            <ProgressIndicator status={status} message={errorMessage} />
          </div>
        )}
      </div>

      {preview && !currentOptions.raceMode && !currentOptions.forgottenArts && (
        <SkillTreePreview data={preview} />
      )}

      {status === 'ready' && <AdUnit placement="generate" />}

      <p className="text-center text-sm text-amber-700/80 pt-4">
        <a
          href="https://discord.gg/y5r2sTxwS5"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-amber-500 transition-colors"
        >
          Join the Discord
        </a>
        {" "}to find race partners, share seeds, and submit run times.
      </p>

      <p className="text-center font-cinzel text-[11px] tracking-[0.3em] uppercase text-[#7a5818] pt-2">
        {modCount !== null ? <>{modCount.toLocaleString()} mods generated &mdash; </> : null}{SITE_VERSION}: updated {SITE_UPDATED}
      </p>
    </div>
  );
}
