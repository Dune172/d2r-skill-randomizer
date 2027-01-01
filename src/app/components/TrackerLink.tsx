import { explorationActive, pickExploration, type ExplorationOptions } from '@/lib/exploration';
import type { OpenActsSettings } from '@/lib/randomizer/open-acts/options';
import { PLAYTEST_RELEASED } from '@/lib/playtest';
import { trackable, trackerHref } from '@/lib/tracker';

/** Link from a finished mod to its tracker; nothing when the seed hides nothing. */
export default function TrackerLink({ seed, options }: {
  seed: number;
  options: ExplorationOptions & { openActs: OpenActsSettings; startingItems: { horadricCube: boolean } };
}) {
  const config = { seed, ...pickExploration(options), openActs: options.openActs, startWithCube: options.startingItems.horadricCube };
  // In playtest: src/lib/playtest.ts.
  if (!trackable(config) || !(PLAYTEST_RELEASED || explorationActive(options))) return null;
  return (
    <p className="text-center text-sm text-[#c8a870]">
      <a href={trackerHref(config)} target="_blank" className="text-[#c8942a] underline underline-offset-4 hover:text-[#e0ac4a]">
        Open the tracker for this seed
      </a>{' '}
      to note what you find. It never shows answers.
    </p>
  );
}
