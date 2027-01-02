import Link from 'next/link';
import AdUnit from '@/app/components/AdUnit';
import { getCurrentWeekNumber, challengePeriodLabel } from '@/lib/challenge/week';
import { HomeChallengeCard } from '@/app/components/HomeChallengeCard';

// Force dynamic rendering so the weekly challenge card always reflects the
// current week from the server's NTP-synced clock. ISR caching can serve a
// pre-deploy render after WEEK_NAMES is reordered, and any client-side
// recompute would depend on the user's machine clock — both cause the wrong
// week's name to appear. Server SSR per-request avoids both classes of bug.
// Legacy `?seed=` shared links are handled by middleware (see
// src/middleware.ts) before this page renders.
export const dynamic = 'force-dynamic';

const softwareSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'D2R Randomizer',
  description: 'Free randomizer mod for Diablo 2 Resurrected. Shuffles skills across all 8 classes, plus optional monsters, item stats and quest items.',
  url: 'https://d2rrandomizer.com',
  applicationCategory: 'GameApplication',
  operatingSystem: 'Windows',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  downloadUrl: 'https://d2rrandomizer.com/generate',
  screenshot: 'https://d2rrandomizer.com/og-image.png',
};

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Is D2R Randomizer safe for Battle.net?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. D2R Randomizer is an offline-only mod. It does not affect your Battle.net account or online characters in any way. Only use it in single-player or offline mode.',
      },
    },
    {
      '@type': 'Question',
      name: 'What does the D2R Randomizer shuffle?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Every seed gives each class three new skill tree layouts filled with skills from all eight classes: Sorceress, Necromancer, Amazon, Paladin, Barbarian, Druid, Assassin and Warlock. Synergies and prerequisites are rebuilt to match. You can also shuffle monsters between acts, reroll item stats and hide the quest items in new places.',
      },
    },
    {
      '@type': 'Question',
      name: 'How do seeds work?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'A seed is a number that decides every random choice. The same seed with the same options always makes the same mod, so you can share one with friends and everyone plays the same run.',
      },
    },
    {
      '@type': 'Question',
      name: 'Does D2R Randomizer work with other mods?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'D2R Randomizer generates a standalone mod ZIP. It can conflict with other mods that modify the same game files (skills.txt, skilldesc.txt). Running it alongside large overhaul mods is not supported.',
      },
    },
  ],
};

const shuffles = [
  {
    title: 'Skills',
    when: 'In every seed',
    desc: 'Each class gets three new tree layouts and skills from all eight classes. Your Sorceress might shout war cries while your Necromancer fires a bow. Synergies point at skills you actually have, and every skill can be reached.',
  },
  {
    title: 'Monsters',
    when: 'Optional',
    desc: 'Monster families trade places between acts, with stats and rewards rebalanced for their new areas.',
  },
  {
    title: 'Item Stats',
    when: 'Optional',
    desc: 'Reroll the stats on uniques, set items and runewords. Each one is swapped for a stat of similar strength.',
  },
  {
    title: 'Acts and Quest Items',
    when: 'Optional',
    desc: 'Start with later acts open and hunt for quest items hidden in new places, with hints from the NPCs in town.',
  },
];

const waysToPlay = [
  {
    title: 'Shareable Seeds',
    desc: 'Pick a number and download a ready-to-install ZIP. The same seed and options give your friends the exact same run.',
  },
  {
    title: 'Class Builder',
    desc: 'Design one class by hand, every skill slot included, and let the other seven randomize from what is left.',
  },
  {
    title: 'Archipelago',
    desc: 'In preview: your skill points become items scattered across everyone’s games in a multiworld.',
  },
  {
    title: 'Offline Only',
    desc: 'Play single-player, or TCP/IP with offline characters. Never use the mod with Battle.net online characters.',
  },
];

const guides = [
  { href: '/guide/install', label: 'Install Guide', desc: 'Install a mod on Battle.net, Steam or Game Pass, check it loaded, and fix common problems.' },
  { href: '/mutations', label: 'Mutations Guide', desc: 'What every challenge mutation does, with strategy tips for each one.' },
  { href: '/guide/off-class-skills', label: 'Off-Class Skills', desc: 'Why some skills stay with their class, what broke when we moved them, and tips for borrowed-skill builds.' },
  { href: '/guide/d2r-skill-data', label: 'Modding Notes', desc: 'How D2R skill data really works: row numbers, name-keyed tables, tab labels, animation timing.' },
  { href: '/multiplayer', label: 'Multiplayer Guide', desc: 'Play a seed with friends over TCP/IP using D2RLoader.' },
  { href: '/about', label: 'About the Project', desc: 'Who makes D2R Randomizer, how the shuffle works, and how the site is funded.' },
];

const communityCards = [
  {
    href: 'https://discord.gg/y5r2sTxwS5',
    external: true,
    label: 'Discord',
    desc: 'Share runs, compare seeds, and find co-op partners in the community.',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
        <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z" />
      </svg>
    ),
  },
  {
    href: 'https://ko-fi.com/d2rrando',
    external: true,
    label: 'Ko-fi',
    desc: 'Enjoying the randomizer? Support development and keep the seeds flowing.',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
        <path d="M23.881 8.948c-.773-4.085-4.859-4.593-4.859-4.593H.723c-.604 0-.679.798-.679.798s-.082 7.324-.022 11.822c.164 2.424 2.586 2.672 2.586 2.672s8.267-.023 11.966-.049c2.438-.426 2.683-2.566 2.658-3.734 4.352.24 7.422-2.831 6.649-6.916zm-11.062 3.511c-1.246 1.453-4.011 3.976-4.011 3.976s-.121.119-.31.023c-.076-.057-.108-.09-.108-.09-.443-.441-3.368-3.049-4.034-3.954-.709-.965-1.041-2.7-.091-3.71.951-1.01 3.005-1.086 4.363.407 0 0 1.565-1.782 3.468-.963 1.904.82 1.832 3.011.723 4.311zm6.173.478c-.928.116-1.682.028-1.682.028V7.284h1.77s1.971.551 1.971 2.638c0 1.913-.985 2.667-2.059 3.015z" />
      </svg>
    ),
  },
  {
    href: '/changelog',
    external: false,
    label: 'Patch Notes',
    desc: 'See what changed in each version and follow ongoing randomizer development.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-6 h-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z" />
      </svg>
    ),
  },
];

export default function Home() {
  const weekNumber = getCurrentWeekNumber();

  return (
    <main className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      {/* ── Hero ── */}
      <section className="max-w-4xl mx-auto px-4 pt-16 pb-10 text-center">
        <h1 className="font-cinzel font-black tracking-[0.14em] text-4xl md:text-6xl text-[#c8942a] glow-gold uppercase mb-3">
          D2R Randomizer
        </h1>
        <h2 className="font-cinzel text-sm md:text-base text-[#a87830] tracking-[0.06em] mb-6">
          A free Diablo 2: Resurrected mod that shuffles skills, monsters, items and quests
        </h2>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-8">
          <Link
            href="/generate"
            className="font-cinzel tracking-[0.2em] uppercase text-sm px-10 py-3.5 bg-[#7a1f0a] hover:bg-[#9a2c0f] border border-[#c8942a]/40 text-[#e8c87a] transition-colors panel-shadow"
          >
            Generate Your Mod
          </Link>
          <Link
            href="/challenge"
            className="font-cinzel tracking-[0.2em] uppercase text-sm px-10 py-3.5 bg-transparent hover:bg-[#1a0a06] border border-[#c8942a]/30 text-[#a87830] hover:text-[#c8942a] transition-colors"
          >
            This {challengePeriodLabel(weekNumber)}&apos;s Challenge
          </Link>
        </div>

        {/* Offline-safe note */}
        <p className="text-[#7a5818] text-xs font-cinzel tracking-[0.2em] uppercase">
          Offline only &nbsp;·&nbsp; Safe for Battle.net &nbsp;·&nbsp; Free
        </p>
      </section>

      {/* ── Divider ── */}
      <div className="flex items-center gap-3 max-w-5xl mx-auto px-4 mb-12">
        <div className="flex-1 h-px bg-gradient-to-r from-transparent via-[#7a5818] to-[#c8942a]" />
        <span className="text-[#c8942a] text-xs">◆</span>
        <div className="flex-1 h-px bg-gradient-to-l from-transparent via-[#7a5818] to-[#c8942a]" />
      </div>

      {/* ── What gets randomized ── */}
      <section className="max-w-5xl mx-auto px-4 mb-16">
        <h2 className="font-cinzel font-bold text-[#c8942a] tracking-[0.1em] uppercase text-lg text-center mb-6">
          What Gets Randomized
        </h2>

        {/* One panel, quartered by hairlines that meet at the site's diamond. The
            1px gaps show the grid's own background, so the rules always line up. */}
        <div className="card-ornate panel-shadow border border-[#3a1510]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[#3a1510]">
            {shuffles.map((s, i) => (
              <div key={s.title} className="relative bg-[#0c0304] px-6 py-7 md:px-9 md:py-9">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
                  <h3 className="font-cinzel font-bold text-[#e8c87a] text-xl md:text-2xl leading-tight">
                    {s.title}
                  </h3>
                  <span className="text-[#a87830] text-sm">{s.when}</span>
                </div>
                <p className="text-[#b8a070] text-[15px] leading-relaxed">{s.desc}</p>
                {i === 0 && (
                  <span
                    aria-hidden="true"
                    className="hidden md:block absolute z-10 -bottom-px -right-px size-2.5 translate-x-1/2 translate-y-1/2 rotate-45 bg-[#c8942a] ring-4 ring-[#0c0304]"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <h2 className="font-cinzel font-bold text-[#c8942a] tracking-[0.1em] uppercase text-lg text-center mt-14 mb-6">
          How You Play
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-7">
          {waysToPlay.map((w) => (
            <div key={w.title}>
              <h3 className="font-cinzel font-bold text-[#e8c87a] text-base mb-1.5">{w.title}</h3>
              <p className="text-[#a89060] text-sm leading-relaxed">{w.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <AdUnit placement="home" />

      {/* ── Challenge + Community (two-column on desktop) ── */}
      <section className="max-w-5xl mx-auto px-4 mb-14 grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Current challenge */}
        <HomeChallengeCard weekNumber={weekNumber} />

        {/* Community Cards */}
        <div className="flex flex-col gap-3">
          <p className="font-cinzel font-bold text-[#c8942a] tracking-[0.1em] uppercase text-base mb-1">
            Community
          </p>
          {communityCards.map((c) => {
            const cardClasses =
              'flex-1 border border-[#3a1510] bg-[#0c0304] p-4 panel-shadow feature-card transition-colors flex items-center gap-4';
            const children = (
              <>
                <div className="text-[#c8942a] shrink-0">{c.icon}</div>
                <div>
                  <p className="font-cinzel font-bold text-[#e8c87a] text-sm tracking-[0.06em] mb-1">{c.label}</p>
                  <p className="text-[#a89060]/70 text-xs leading-relaxed">{c.desc}</p>
                </div>
              </>
            );
            return c.external ? (
              <a key={c.href} href={c.href} target="_blank" rel="noopener noreferrer" className={cardClasses}>
                {children}
              </a>
            ) : (
              <Link key={c.href} href={c.href} className={cardClasses}>
                {children}
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="relative max-w-3xl mx-auto px-4 pb-20">
        <h2 className="font-cinzel font-bold text-[#c8942a] tracking-[0.1em] uppercase text-lg mb-6">
          Frequently Asked Questions
        </h2>
        <div className="space-y-5">
          {faqSchema.mainEntity.map((item) => (
            <div key={item.name} className="border-l-2 border-[#3a1510] pl-4">
              <p className="font-semibold text-[#e8d5a0] text-sm mb-1">{item.name}</p>
              <p className="text-[#a89060]/80 text-sm leading-relaxed">{item.acceptedAnswer.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm">
          <Link href="/faq" className="text-[#c8942a] underline underline-offset-4 hover:text-[#e0ac4a]">
            See all questions
          </Link>
        </p>

        <h2 className="font-cinzel font-bold text-[#c8942a] tracking-[0.1em] uppercase text-lg mt-14 mb-6">
          Guides
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {guides.map((g) => (
            <Link
              key={g.href}
              href={g.href}
              className="border border-[#3a1510] bg-[#0c0304] p-4 panel-shadow feature-card transition-colors"
            >
              <p className="font-cinzel font-bold text-[#e8c87a] text-sm tracking-[0.06em] mb-1">{g.label}</p>
              <p className="text-[#a89060]/70 text-xs leading-relaxed">{g.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Fade to black before footer */}
      <div className="h-24 bg-gradient-to-b from-transparent to-[#060203] pointer-events-none" />
    </main>
  );
}
