import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import ContentPage, { contentMetadata } from '@/app/components/ContentPage';

export const revalidate = 3600;

export const metadata: Metadata = contentMetadata(
  '/faq',
  'D2R Randomizer FAQ',
  'Answers to common questions about D2R Randomizer: Battle.net safety, seeds, Race Mode, the Class Builder, mutations, monthly challenges, multiplayer and uninstalling.',
);

interface QA {
  q: string;
  /** Plain-text answer used for structured data. */
  text: string;
  /** Optional rich answer for the page; falls back to `text`. */
  body?: ReactNode;
}

const sections: { heading: string; items: QA[] }[] = [
  {
    heading: 'The basics',
    items: [
      {
        q: 'What is D2R Randomizer?',
        text: 'D2R Randomizer is a free fan-made mod generator for Diablo II: Resurrected. It shuffles the skill trees of all eight classes so a Sorceress might get Barbarian war cries, Amazon bow skills and Necromancer curses. Each download is a ready-to-install mod built from a seed number you choose.',
      },
      {
        q: 'Does it cost anything?',
        text: 'No. Generating and downloading mods is free and needs no account. The site is supported by optional Ko-fi donations and advertising.',
      },
      {
        q: 'Which version of the game do I need?',
        text: 'The PC version of Diablo II: Resurrected, from Battle.net, Steam or Game Pass. The Reign of the Warlock expansion is supported, so the Warlock is shuffled along with the seven original classes. Don’t own it? Switch “Reign of the Warlock” off at the top of the Generate page: the mod is built for the base game and shuffles the seven original classes. Mutations, Open Acts and the challenges need the expansion. Mods are built for the current game patch.',
      },
    ],
  },
  {
    heading: 'Safety',
    items: [
      {
        q: 'Is D2R Randomizer safe for my Battle.net account?',
        text: 'The mod only runs offline: single-player, or TCP/IP multiplayer with offline characters. It does not touch Battle.net servers, your online characters or your account. Never try to use a modded game or character online.',
      },
      {
        q: 'Does it change my game install?',
        text: 'No. The mod is a separate folder inside the game’s mods folder, and the game only loads it when you add the -mod launch option or use the included shortcut. Remove the launch option and the game is back to normal. Delete the folder to remove the mod entirely.',
      },
      {
        q: 'What is the .lnk file in the download?',
        text: 'It is a standard Windows shortcut that starts D2R.exe from the default Battle.net install folder with the mod’s launch options. It contains no program code. You can ignore it and enter the launch options yourself instead.',
      },
    ],
  },
  {
    heading: 'How the randomizer works',
    items: [
      {
        q: 'What exactly gets shuffled?',
        text: 'Every class receives three skill tree layouts and a new set of skills drawn from all eight classes. Skills are placed by their required level, so early skills sit in the top rows and late skills at the bottom. Synergies are rewritten so they point at skills that are actually in your trees, and prerequisites are reassigned by grid position so every skill can still be reached.',
      },
      {
        q: 'Do class-specific skills still work on other classes?',
        text: 'Most skills work anywhere. A few only function on their own class because of how the game engine handles them, such as Assassin claw skills or Barbarian Whirlwind. Those stay on their own class, and if one is left out of a tree a working stand-in skill takes its place, so no slot is dead.',
        body: (
          <>
            Most skills work anywhere. A few only function on their own class because of how the game engine
            handles them, such as Assassin claw skills or Barbarian Whirlwind. Those stay on their own class, and
            if one is left out of a tree a working stand-in skill takes its place, so no slot is dead. The{' '}
            <Link href="/guide/off-class-skills">off-class skills guide</Link> explains which skills stay home and why.
          </>
        ),
      },
      {
        q: 'How do seeds work?',
        text: 'A seed is a number that drives every random choice. The same seed with the same options always produces exactly the same mod, so you can share a seed or a generator link with friends and everyone gets identical skill trees. Leave the seed box empty to get a random seed.',
      },
      {
        q: 'What is Race Mode?',
        text: 'Race Mode is for competitive runs. It randomizes a single class chosen from the seed, so everyone racing that seed plays the same class, and it adds a -seed launch option that locks the map layout. It also hides the skill tree spoiler so the trees stay secret until you play, and leaves the list of shuffled monsters out of the download. To turn it on, pick the Season Beta Race preset on the Generate page, or tick Race Mode under More options. Race Mode characters are saved in their own folder, apart from your casual randomizer saves.',
      },
      {
        q: 'What is the Class Builder?',
        text: 'The Class Builder is the second tab on the Generate page. You pick a class, choose a layout for each of its three tabs from any of the 24 vanilla skill trees, and place any skill wherever you want it. You can build more than one class in the same mod, even all eight, for example one each for a group of friends; each skill can only be on one class. Every class you don’t build is randomized from the skills you left out. Each build has a share link that recreates the exact same mod.',
      },
      {
        q: 'What is Open Acts?',
        text: 'Open Acts is a set of experimental options on the Generate page and in the Class Builder. Shuffle quest items moves the Horadric Cube, the Staff of Kings, Khalim\'s Eye, Brain and Heart and other quest items to new spots across Acts I to III, and every seed is checked to be finishable. Bosses can carry them too, the quest log can hint at the act each one is in, and an optional spoiler file lists every spot. Start with acts open adds level-1 starter characters to the download with any of Acts II to V already unlocked on the waypoint and quest tabs. They can be hardcore and carry your own name. Copy them into the mod\'s save folder and play one of them: a character you create yourself starts with only Act I open, and with the shuffle on it can get stuck for good. To play the shuffle with your own new character, turn on Shuffle quest items and leave every act closed.',
        body: (
          <>
            <p>
              Open Acts is a set of experimental options on the <Link href="/generate">Generate page</Link> and in the
              Class Builder, also available as the Open Acts preset.
            </p>
            <ul>
              <li>
                <strong>Shuffle quest items</strong> moves the Horadric Cube, the Staff of Kings,
                Khalim&apos;s Eye, Brain and Heart and other quest items to new spots across Acts I–III. Every seed is checked to be
                finishable. Bosses can carry them too, the quest log can hint at the act each one is in, and an
                optional spoiler file lists every spot.
              </li>
              <li>
                <strong>Start with acts open</strong> adds level-1 starter characters to the download with any of Acts
                II–V already unlocked on the waypoint and quest tabs, in every difficulty. They can be hardcore and
                carry your own name.
              </li>
            </ul>
            <p>
              Copy the starters into the mod&apos;s save folder (see the{' '}
              <Link href="/guide/install">install guide</Link>) and play one of them. A character you create yourself
              starts with only Act I open, and with the shuffle on it can get stuck for good. To play the
              shuffle with your own new character, turn on Shuffle quest items and leave every act closed.
            </p>
          </>
        ),
      },
      {
        q: 'What is the Expedition preset?',
        text: 'Expedition is an experimental preset that changes the world as well as your character. It shuffles the quest items across Acts I to III like Open Acts, moves ordinary monsters between acts, and makes 28 named monsters such as Bishibosh, Fangskin and Pindleskin trade places, each at the level of its new home. Loot stays with the place, and quest monsters such as the Countess never move. Dungeon doors change too: 25 side dungeons and the Underground Passage trade entrances within their act, so the cave in the Blood Moor could lead to the Mausoleum. Thirteen of them can even be in another act, so the cave in the Cold Plains could hold the Stony Tomb. Enemies inside match the level of the door. Going back out returns you to the door you came in by, and you can always walk on to the next area. Play one of the starter characters in the download, as with Open Acts. The townspeople of Acts I to III give clues when you ask them for gossip: which region holds something you need, and which one to leave until you are stronger. Deckard Cain names places to skip, says where some doors lead (or, if you leave the dungeon doors alone, where some named monsters went), and ends every line with where to begin and what to leave for last. Each person says one thing per visit to town, so ask again after you have been out. Only the subtitles change; the voices still speak the original lines. You can also set the goal to a bounty hunt, where you kill any five of seven named monsters before Baal. The Seed Tracker, linked under the download button, is a page for noting what you find; it never shows answers. Each of these is also a separate option on the Generate page and in the Class Builder. You can race an Expedition seed too: turn on Race Mode, and everyone on that seed gets the same doors, monsters, clues and bounties, with no spoiler file in the download. These options are not available in challenges yet.',
      },
      {
        q: 'What other options are there?',
        text: 'The generator can also shuffle ordinary monster families between acts (with stats and rewards rebalanced for their new areas), shuffle only 50% or 25% of each class’s tree so the rest stays where it is in the normal game, give 2 or 3 skill points per level, remove skill prerequisites, boost experience per difficulty, start you with a Teleport staff or a Horadric Cube, let every class use class-only items such as orbs and shrunken heads, give every mercenary a random aura, and hide the chat box. Each option has a short explanation next to it on the generator.',
      },
    ],
  },
  {
    heading: 'Challenges and leaderboards',
    items: [
      {
        q: 'What is the monthly Mutation Challenge?',
        text: 'On the first of each month a new challenge seed is posted with two or three mutations, rule changes such as faster monsters, halved life or no defense. Everyone plays the same seed and settings. Past challenges stay playable in the archive.',
        body: (
          <>
            On the first of each month a new <Link href="/challenge">challenge seed</Link> is posted with two
            or three mutations, rule changes such as faster monsters, halved life or no defense. Everyone plays
            the same seed and settings. Read what each one does in the{' '}
            <Link href="/mutations">mutations guide</Link>, and replay past challenges from the{' '}
            <Link href="/archive">archive</Link>.
          </>
        ),
      },
      {
        q: 'How do I get on the leaderboard?',
        text: 'Beat Baal on the challenge seed, then submit your run from the challenge page with your name, class, completion time and a video link as proof. Normal and Hell have separate leaderboards. Submissions are filtered for offensive names and can be removed by moderators.',
      },
    ],
  },
  {
    heading: 'Playing and troubleshooting',
    items: [
      {
        q: 'Can I play a seed with friends?',
        text: 'Yes, over TCP/IP using the free community tool D2RLoader. Everyone must use the same ZIP file, the same mod selection and the same versions. The multiplayer guide walks through the setup.',
        body: (
          <>
            Yes, over TCP/IP using the free community tool D2RLoader. Everyone must use the same ZIP file, the
            same mod selection and the same versions. The <Link href="/multiplayer">multiplayer guide</Link>{' '}
            walks through the setup.
          </>
        ),
      },
      {
        q: 'Can I use my existing characters?',
        text: 'Start a new character for each seed. An existing character’s skill points sit in specific tree slots, and on a randomized seed those slots hold different skills.',
      },
      {
        q: 'Does it work with other mods?',
        text: 'The game loads one mod at a time, so to use another mod with the randomizer you merge them into one folder. Mods that only change files the randomizer doesn’t write, such as many sound, graphics and interface mods, usually combine fine: copy the other mod’s data folder into the randomizer’s mod folder, and where both have the same file, keep the randomizer’s copy. Item and balance overhauls usually don’t combine, because they edit the same tables the randomizer rewrites and the randomizer renumbers every skill. The randomizer always writes skills.txt, skilldesc.txt, charstats.txt, hireling.txt, monstats.txt, superuniques.txt, uniqueitems.txt, magicprefix.txt, magicsuffix.txt and itemtypes.txt in data/global/excel, the skill and item-modifier strings, the skill icons, animdata.d2 and controllerskillsettings.json. Some options add more files. Turn on Skip seasonal decorations to leave out the autumn and winter town files, which clash with mods that change towns or map art. Merged mods are not supported, so test in a new character first.',
        body: (
          <>
            The game loads one mod at a time, so to use another mod with the randomizer you merge them into one
            folder. Mods that only change files the randomizer doesn&apos;t write, such as many sound, graphics and
            interface mods, usually combine fine: copy the other mod&apos;s <code>data</code> folder into the
            randomizer&apos;s mod folder, and where both have the same file, keep the randomizer&apos;s copy. Item and
            balance overhauls usually don&apos;t combine, because they edit the same tables the randomizer rewrites and
            the randomizer renumbers every skill. The randomizer always writes <code>skills.txt</code>,{' '}
            <code>skilldesc.txt</code>, <code>charstats.txt</code>, <code>hireling.txt</code>,{' '}
            <code>monstats.txt</code>, <code>superuniques.txt</code>, <code>uniqueitems.txt</code>,{' '}
            <code>magicprefix.txt</code>, <code>magicsuffix.txt</code> and <code>itemtypes.txt</code> in{' '}
            <code>data/global/excel</code>, the skill and item-modifier strings, the skill icons,{' '}
            <code>animdata.d2</code> and <code>controllerskillsettings.json</code>. Some options add more files. Turn
            on <strong>Skip seasonal decorations</strong> to leave out the autumn and winter town files, which clash
            with mods that change towns or map art. Merged mods are not supported, so test in a new character first.
          </>
        ),
      },
      {
        q: 'The skill trees look normal. What went wrong?',
        text: 'The game did not load the mod. The folders are usually at the wrong level: the path must be exactly mods\\seed12345\\seed12345.mpq (with your mod\'s name), not mods\\seed12345.mpq and not mods\\seed12345\\seed12345\\seed12345.mpq. Also check that the folder name after -mod matches exactly and that -txt is present.',
        body: (
          <>
            The game did not load the mod. The folders are usually at the wrong level: the path must be exactly{' '}
            <code>mods\seed12345\seed12345.mpq</code> (with your mod&apos;s name), not{' '}
            <code>mods\seed12345.mpq</code> and not <code>mods\seed12345\seed12345\seed12345.mpq</code>. Also check
            that the folder name after <code>-mod</code> matches exactly and that <code>-txt</code>{' '}is present. The{' '}
            <Link href="/guide/install">install guide</Link> has more fixes.
          </>
        ),
      },
      {
        q: 'How do I uninstall?',
        text: 'Remove the -mod and -txt launch options, or launch the game normally instead of through the shortcut. To delete the mod completely, remove its folder from the mods directory.',
      },
      {
        q: 'How do I report a bug or suggest a feature?',
        text: 'Post in the D2R Randomizer Discord or email diablo2randomizer@gmail.com. Include the seed, the options you used, and a screenshot if something looks wrong. Fixes are listed in the patch notes.',
        body: (
          <>
            Post in the{' '}
            <a href="https://discord.gg/y5r2sTxwS5" target="_blank" rel="noopener noreferrer">D2R Randomizer Discord</a>{' '}
            or use the <Link href="/contact">contact page</Link>. Include the seed, the options you used, and a
            screenshot if something looks wrong. Fixes are listed in the <Link href="/changelog">patch notes</Link>.
          </>
        ),
      },
    ],
  },
];

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: sections.flatMap((s) =>
    s.items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.text },
    })),
  ),
};

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <ContentPage
        eyebrow="Help"
        title="Frequently Asked Questions"
        updated="2026-11-03"
        intro={
          <p>
            Short answers about safety, how the shuffle works, the monthly challenges and getting a mod
            running. For step-by-step setup, see the <Link href="/guide/install" className="text-[#c8942a] underline underline-offset-4">install guide</Link>.
          </p>
        }
        related={[
          { href: '/guide/install', label: 'Install guide' },
          { href: '/mutations', label: 'Mutations guide' },
          { href: '/generate', label: 'Generate a mod' },
        ]}
      >
        {sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.items.map((item) => (
              <div key={item.q} className="border-l-2 border-[#3a1510] pl-4 mb-6">
                <h3 className="mt-0!">{item.q}</h3>
                <p className="mb-0! text-[#e8d5a0]/85">{item.body ?? item.text}</p>
              </div>
            ))}
          </section>
        ))}
      </ContentPage>
    </>
  );
}
