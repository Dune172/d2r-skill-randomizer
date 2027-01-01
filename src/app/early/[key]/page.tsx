import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import ContentPage from '@/app/components/ContentPage';
import { ChallengeGenerator } from '@/app/challenge/ChallengeGenerator';
import { getActiveMutations, getWeekName } from '@/lib/mutations/registry';
import { MUTATION_TIPS } from '@/lib/mutations/tips';
import { formatWeekDate, getWeekEnd, getWeekSeed, getWeekStart } from '@/lib/challenge/week';
import PlaytestPage from '../PlaytestPage';
import { earlyAccess } from '@/lib/challenge/early-access';
import { EARLY_ACCESS_PRESENTS } from '@/lib/challenge/early-presents';
import { challengeOpenActs } from '@/lib/challenge/rules';
import { InstallInstructions } from '@/app/components/InstallInstructions';

// Checked on every request: the key decides what the page shows, and the page closes
// (redirecting to /challenge) once the challenge starts.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Early access',
  robots: { index: false, follow: false, nocache: true },
};

type Params = { params: Promise<{ key: string }> };

/** A private page for testers: an upcoming challenge, or the options in playtest (src/lib/challenge/early-access.ts). */
export default async function EarlyAccessPage({ params }: Params) {
  const access = earlyAccess((await params).key);
  if (access.status === 'invalid') notFound();
  if (access.status === 'playtest') return <PlaytestPage />;
  if (access.status === 'released') redirect('/generate');
  if (access.status === 'started') redirect('/challenge');

  const n = access.challenge;
  const name = getWeekName(n);
  const mutations = getActiveMutations(n);
  const seed = getWeekSeed(n);
  const start = getWeekStart(n);
  const end = getWeekEnd(n);

  return (
    <ContentPage
      eyebrow={`Early access · Challenge ${n} · ${formatWeekDate(start)} – ${formatWeekDate(end)}`}
      title={name}
      updated={new Date().toISOString().slice(0, 10)}
      intro={
        <>
          <p className="mb-4">
            This is an early look at Mutation Challenge {n}, for testers. It starts on{' '}
            {formatWeekDate(start, { month: 'long', day: 'numeric', year: 'numeric' })}, and until then nothing about it is
            on the site. Please keep this link and the lineup to yourself until it goes live.
          </p>
          <p>
            Seed {seed}, with {mutations.length === 3 ? 'three' : 'two'} mutations. Runs played now can&apos;t be
            submitted to the leaderboard, and the mod may still change before launch.
          </p>
        </>
      }
      related={[{ href: '/guide/install', label: 'Install guide' }]}
    >
      <h2>Download</h2>
      <p>
        Generating takes about a minute. You need Diablo II: Resurrected with Reign of the Warlock; the{' '}
        <Link href="/guide/install">install guide</Link> walks through the rest. Tester builds start every new
        character with a Horadric Cube
        {EARLY_ACCESS_PRESENTS > 1 ? ` and ${EARLY_ACCESS_PRESENTS} Wrapped Presents when the challenge has Krampus Is Coming` : ''}, which
        the public challenge won&apos;t.
      </p>
      <div className="not-prose my-8 text-center">
        {/* Testers start with a Horadric Cube so cube recipes can be tried at once; the
            public challenge build does not have it. */}
        <ChallengeGenerator seed={seed} weekNumber={n} weekOverride={n} startingCube startingPresents={EARLY_ACCESS_PRESENTS} />
      </div>
      <div className="not-prose my-8">
        <InstallInstructions seed={seed} raceMode={false} openActs={challengeOpenActs(n)} challenge />
      </div>

      <h2>The mutations</h2>
      {mutations.map((m) => {
        const tips = MUTATION_TIPS[m.id] ?? [];
        return (
          <section key={m.id} aria-labelledby={`mutation-${m.id}`}>
            <h3 id={`mutation-${m.id}`}>{m.name}</h3>
            <div className="flex flex-col sm:flex-row gap-5 items-start mb-4">
              <Image
                src={`/mutations/${m.id}.webp`}
                alt=""
                width={96}
                height={96}
                className="shrink-0 border border-[#3a1510] bg-[#0c0304]"
              />
              <p className="text-[#e8d5a0] mb-0!">{m.description}</p>
            </div>
            {tips.length > 0 && (
              <ul>
                {tips.map((t) => <li key={t}>{t}</li>)}
              </ul>
            )}
          </section>
        );
      })}
    </ContentPage>
  );
}
