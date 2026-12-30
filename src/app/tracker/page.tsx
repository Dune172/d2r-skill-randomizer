import type { Metadata } from 'next';
import TrackerApp from './TrackerApp';

export const dynamic = 'force-static';

const title = 'Seed Tracker';
const description = 'Keep notes on a D2R Randomizer seed: which dungeon each door leads to, where the quest items are and who is guarding them.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/tracker' },
  openGraph: { title, description },
  // A tool that is empty without a seed: nothing here for a search result.
  robots: { index: false, follow: true },
};

export default function TrackerPage() {
  return (
    <main className="min-h-screen">
      <section className="max-w-5xl mx-auto px-4 pt-12 pb-16">
        <h1 className="font-cinzel font-black tracking-[0.14em] text-3xl md:text-4xl text-[#c8942a] glow-gold uppercase mb-3">
          Seed Tracker
        </h1>
        <p className="text-sm text-[#e8d5a0]/90 leading-relaxed mb-8 max-w-2xl">
          Write down what you find as you explore. The tracker knows your seed&rsquo;s options, not its answers, so
          it can&rsquo;t spoil anything. Your notes are saved in this browser only.
        </p>
        <TrackerApp />
      </section>
    </main>
  );
}
