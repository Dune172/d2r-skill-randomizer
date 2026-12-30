import type { Metadata } from 'next';
import Link from 'next/link';
import ContentPage, { contentMetadata } from '@/app/components/ContentPage';

export const revalidate = 3600;

export const metadata: Metadata = contentMetadata(
  '/guide',
  'D2R Randomizer Guides',
  'Every D2R Randomizer guide in one place: installing a mod, playing off-class skills, challenge mutations, multiplayer, and modding notes on how Diablo II: Resurrected skill data works.',
);

const groups: { heading: string; blurb: string; items: { href: string; label: string; desc: string }[] }[] = [
  {
    heading: 'Getting started',
    blurb: 'Set up a randomized game and get it running.',
    items: [
      { href: '/guide/install', label: 'How to install a mod', desc: 'Battle.net, Steam and Game Pass installs, launch options, checking the mod loaded, and fixes for common problems.' },
      { href: '/faq', label: 'FAQ', desc: 'Battle.net safety, seeds, Race Mode, the Class Builder, uninstalling and more.' },
      { href: '/multiplayer', label: 'Multiplayer guide', desc: 'Play the same seed with friends over TCP/IP using D2RLoader.' },
    ],
  },
  {
    heading: 'Playing a randomized run',
    blurb: 'What changes when skills and rules are shuffled.',
    items: [
      { href: '/guide/off-class-skills', label: 'Off-class skills: what works and what doesn’t', desc: 'Why some skills stay with their class, how shapeshifting moves as a package, and tips for building around borrowed skills.' },
      { href: '/mutations', label: 'Mutations guide', desc: 'What every challenge mutation does, with strategy tips and the challenges each one appeared in.' },
      { href: '/archive', label: 'Challenge archive', desc: 'Every past monthly challenge with its seed, settings, leaderboards and skill trees.' },
    ],
  },
  {
    heading: 'Modding notes',
    blurb: 'For anyone editing Diablo II: Resurrected data files.',
    items: [
      { href: '/guide/d2r-skill-data', label: 'How D2R skill data really works', desc: 'Row numbers versus IDs, files that name skills, tab labels, controller settings, animation timing and the HD sprite limit.' },
      { href: '/changelog', label: 'Patch notes', desc: 'Every change to the generator, including the bugs above and how they were fixed.' },
    ],
  },
];

export default function GuidesPage() {
  return (
    <ContentPage
      eyebrow="Guides"
      title="D2R Randomizer Guides"
      updated="2026-12-30"
      intro={
        <p>
          Guides for playing Diablo II: Resurrected with randomized skill trees, written by the people who
          build the generator. Start with the install guide if you are new. The off-class skills guide and the
          modding notes explain what happens to the game under the hood when skills change class.
        </p>
      }
      related={[
        { href: '/generate', label: 'Generate a mod' },
        { href: '/challenge', label: 'This month’s challenge' },
      ]}
    >
      {groups.map((g) => (
        <section key={g.heading}>
          <h2>{g.heading}</h2>
          <p>{g.blurb}</p>
          {g.items.map((item) => (
            <div key={item.href}>
              <h3>
                <Link href={item.href} className="no-underline hover:underline">
                  {item.label}
                </Link>
              </h3>
              <p>{item.desc}</p>
            </div>
          ))}
        </section>
      ))}
    </ContentPage>
  );
}
