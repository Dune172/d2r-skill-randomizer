import Link from 'next/link';
import { pickRaceClassIndex } from '@/lib/classes';
import { CLASS_DEFS } from '@/lib/randomizer/config';
import { openActsLabel, openActsSavepath, starterName, type OpenActsSettings } from '@/lib/randomizer/open-acts/options';
import { mutationName, mutationSavepathSuffix } from '@/lib/mutations/custom';
import { CustomShortcut } from './CustomShortcut';
import { CopySeedInfo } from './CopySeedInfo';
import { baseGameModName } from '@/lib/base-game';
import { INSTALL_SCRIPT_NAME } from '@/lib/randomizer/open-acts/install-script';

/** Step-number badge. */
const STEP = 'inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5';

/**
 * `challenge`: a Mutation Challenge mod, whose saves (starters included) live in the mod's
 * own folder name rather than the Generate page's `_openacts` folder.
 */
export function InstallInstructions({ seed, raceMode = true, forgottenArts = false, baseGame = false, modName, openActs, mutations = [], challenge = false, playtest = false }: { seed: number; raceMode?: boolean; forgottenArts?: boolean; baseGame?: boolean; modName?: string; openActs?: OpenActsSettings; mutations?: number[]; challenge?: boolean; playtest?: boolean }) {
  const seedUnsigned = seed >>> 0;
  // Class Builder mods are named by their build, not their seed (the server already
  // added the base-game suffix to a build's name).
  const mod = modName ?? baseGameModName(`seed${seed}`, baseGame);
  const raceClass = raceMode ? CLASS_DEFS[pickRaceClassIndex(seed, baseGame)] : null;
  const starters = openActs?.acts.length ? openActs : null;
  // Picked mutations give the mod its own save folder (see /api/randomize).
  const mutSuffix = mutationSavepathSuffix(mutations);
  const starterFolder = !starters ? null : challenge ? mod : openActsSavepath(mod, raceClass?.code ?? null) + mutSuffix;
  const starterExample = starters ? starterName(starters.name, raceClass?.name ?? 'Sorceress', !!raceClass) : '';
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#c8a870]">
      {/* Battle.net column */}
      <div className="space-y-2 border border-[#2a1508]/60 rounded p-3 bg-[#080203]/40">
        <p className="font-cinzel text-[11px] tracking-[0.22em] uppercase text-[#c8942a] mb-2">Battle.net</p>
        <div className="space-y-2">
          <div className="flex items-start gap-2">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">1</span>
            <span>Right-click the ZIP and choose <em>Extract All</em>. You get one folder, <code className="text-[#a89858]">{mod}</code>.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">2</span>
            <div>
              In your D2R install folder, open or create a{' '}
              <code className="text-[#a89858]">mods\</code>
              {' '}folder.
              <div className="mt-1 text-[#7a7858]">Default location: <code className="text-[#7a7858] break-all">C:\Program Files (x86)\Diablo II Resurrected\</code></div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">3</span>
            <div>
              Move that whole <code className="text-[#a89858]">{mod}</code> folder into{' '}
              <code className="text-[#a89858]">mods\</code>. It should end up as:
              <code className="block text-[#a89858] break-all mt-0.5">mods\{mod}\{mod}.mpq</code>
              <div className="mt-1 text-[#7a7858] italic">If the folder is called &ldquo;{mod} (1)&rdquo;, rename it to {mod}.</div>
            </div>
          </div>
        </div>
        <div className="pt-1">
          <p className="text-[#7a7858] mb-1.5">Choose a launch method:</p>
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">4a</span>
              <div>
                <span className="text-[#c8942a] font-semibold">Easy</span>{' '}
                <span className="text-[#4a7a4a] border border-[#4a7a4a] rounded px-1 text-[10px]">recommended</span>
                <div className="mt-0.5">Double-click the shortcut in the {mod} folder:</div>
                <code className="block text-[#a89858] mt-0.5">D2R Randomizer {seed}.lnk</code>
                <CustomShortcut mod={mod} seed={seed} raceMode={raceMode} />
              </div>
            </div>
            <div className="flex items-start gap-2">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">4b</span>
              <div>
                <span className="text-[#c8a870]">Manual</span> — In Battle.net, go to D2R → <em>Settings</em> → <em>Game Settings</em> → <em>Additional Command Line Arguments</em> and add:
                <code className="block text-[#a89858] break-all mt-0.5">-mod {mod} -txt{raceMode ? ` -seed ${seedUnsigned}` : ''}</code>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-2 rounded p-2 bg-[#0a2010]/60 border border-[#2a5a2a] text-[#6abf6a]">
          {forgottenArts
            ? '✓ Create a new character. Your inventory should contain a Fire Bolt scroll and Horadric Cube, and skill trees should be unavailable.'
            : starters
              ? '✓ If it worked, a starter character’s skill tree shows randomized skills and its waypoints reach the open acts.'
              : '✓ If it worked, your new character’s skill tree will show randomized skills.'}
        </div>
      </div>

      {/* Steam column */}
      <div className="space-y-2 border border-[#2a1508]/60 rounded p-3 bg-[#080203]/40">
        <p className="font-cinzel text-[11px] tracking-[0.22em] uppercase text-[#c8942a] mb-2">Steam</p>
        <div className="space-y-2">
          <div className="flex items-start gap-2">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">1</span>
            <span>Right-click the ZIP and choose <em>Extract All</em>. You get one folder, <code className="text-[#a89858]">{mod}</code>.</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">2</span>
            <div>
              In your D2R install folder, open or create a{' '}
              <code className="text-[#a89858]">mods/</code>
              {' '}folder.
              <div className="mt-1 text-[#7a7858]">Default location: <code className="text-[#7a7858] break-all">C:\Program Files (x86)\Steam\steamapps\common\Diablo II Resurrected\</code></div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">3</span>
            <div>
              Move that whole <code className="text-[#a89858]">{mod}</code> folder into{' '}
              <code className="text-[#a89858]">mods/</code>. It should end up as:
              <code className="block text-[#a89858] break-all mt-0.5">mods/{mod}/{mod}.mpq</code>
              <div className="mt-1 text-[#7a7858] italic">If the folder is called &ldquo;{mod} (1)&rdquo;, rename it to {mod}.</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-[#c8942a] text-[#c8942a] text-[10px] font-bold flex-shrink-0 mt-0.5">4</span>
            <div>
              In Steam, right-click D2R → <em>Properties</em> → <em>General</em> → <em>Launch Options</em> and add:
              <code className="block text-[#a89858] break-all mt-0.5">-mod {mod} -txt{raceMode ? ` -seed ${seedUnsigned}` : ''}</code>
            </div>
          </div>
        </div>
        <div className="mt-2 rounded p-2 bg-[#0a2010]/60 border border-[#2a5a2a] text-[#6abf6a]">
          {forgottenArts
            ? '✓ Create a new character. Your inventory should contain a Fire Bolt scroll and Horadric Cube, and skill trees should be unavailable.'
            : starters
              ? '✓ If it worked, a starter character’s skill tree shows randomized skills and its waypoints reach the open acts.'
              : '✓ If it worked, your new character’s skill tree will show randomized skills.'}
        </div>
        <div className="mt-1 rounded p-2 bg-[#080203]/60 border border-[#2a1508]/60 text-[#7a7858]">
          <span className="text-[#c8a870] font-semibold">Game Pass?</span> Use the Microsoft Store install path instead. If you&apos;re unsure where D2R is installed, search <code className="text-[#a89858]">Diablo II Resurrected</code> in File Explorer.
        </div>
      </div>

      {baseGame && (
        <div className="md:col-span-2 rounded p-3 bg-[#080203]/40 border border-[#5c1818] space-y-1">
          <p>
            <span className="text-[#c8942a] font-semibold">No Reign of the Warlock:</span>{' '}
            this mod is built for the base game. <strong>Create a new non-expansion character</strong> (it keeps its own save folder) and
            don&apos;t convert it to Reign of the Warlock: a Reign of the Warlock character shows the normal skills on mismatched tree art. The Warlock is left out.
          </p>
        </div>
      )}

      {mutations.length > 0 && (
        <div className="md:col-span-2 rounded p-3 bg-[#080203]/40 border border-[#5c1818] space-y-1">
          <p>
            <span className="text-[#c8942a] font-semibold">Mutations:</span>{' '}
            {mutations.map(mutationName).join(', ')}. This mod keeps its characters in a save folder of its own
            {' '}(<code className="text-[#a89858]">…{mutSuffix}</code>), so <strong>create a new character</strong> to play it.
          </p>
        </div>
      )}

      {starters && starterFolder && (
        <div className="md:col-span-2 rounded p-3 bg-[#140806]/70 border border-[#c8942a]/60 space-y-2">
          <p className="font-cinzel text-[11px] tracking-[0.22em] uppercase text-[#e8c87a]">
            {challenge ? 'Required for this challenge: ' : 'Then: '}install the starter characters
          </p>
          <p>
            This mod plays with Open Acts: {openActsLabel(starters.acts)} are open from the start
            {starters.shuffle ? ' and the quest items are shuffled' : ''}. That only works on the ready-made starter characters in the ZIP, so
            install them once you have done the steps above:
          </p>
          <div className="flex items-start gap-2">
            <span className={STEP}>1</span>
            <div>
              In the <code className="text-[#a89858]">{mod}</code> folder, double-click{' '}
              <code className="text-[#a89858]">{INSTALL_SCRIPT_NAME}</code>. It copies the eight starter characters into your save folder
              and never replaces a character that is already there.
              <div className="mt-1 text-[#7a7858]">If Windows warns about running it, choose <em>Run</em> (or <em>More info</em> → <em>Run anyway</em>).</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className={STEP}>2</span>
            <div>
              Start the game as above and <strong>pick one of the starter characters</strong>
              {' '}(e.g. <code className="text-[#a89858]">{starterExample}</code>){starters.hardcore ? ', hardcore,' : ''} instead of creating a new one.
              A character you create yourself starts with only Act I open
              {starters.shuffle && starters.acts.includes(3)
                ? ' and will usually get stuck before Duriel, because the quest items it needs can be in Act III.'
                : '.'}
            </div>
          </div>
          {starters.shuffle && (
            <p className="text-[#7a7858]">
              Deckard Cain is already rescued. Your quest log says which act each quest item is in (the Den of Evil entry lists them all);
              NPCs still give their usual directions, which are now out of date.
            </p>
          )}
          <details className="text-[#7a7858]">
            <summary className="cursor-pointer text-[#c8a870]">Install them by hand instead</summary>
            <p className="mt-1">
              Copy the <code className="text-[#a89858]">.d2s</code> files from <code className="text-[#a89858]">{mod}\starter-saves\</code> to:
            </p>
            <code className="block text-[#a89858] break-all">%USERPROFILE%\Saved Games\Diablo II Resurrected\mods\{starterFolder}\</code>
            <p>Create that folder if it isn&apos;t there yet (launching the mod once also creates it). If Windows moved your Saved Games folder (for example to OneDrive), use that one.</p>
          </details>
          {starters.hardcore && <p className="text-[#e0a070]">Hardcore: a starter that dies stays dead, so keep a copy of the files.</p>}
        </div>
      )}

      <div className="md:col-span-2 rounded p-3 bg-[#080203]/40 border border-[#2a1508]/60">
        <span className="text-[#c8942a] font-semibold">Playing with friends?</span>{' '}
        Share this ZIP and follow the{' '}
        <Link href="/multiplayer" className="text-[#c8942a] underline underline-offset-4 hover:text-[#e0ac4a]">multiplayer guide</Link>
        {' '}to set up D2RLoader. Everyone needs the same seed, mods, and plugins.
      </div>

      <div className="md:col-span-2">
        <CopySeedInfo mod={mod} seed={seed} playtest={playtest} />
      </div>
    </div>
  );
}
