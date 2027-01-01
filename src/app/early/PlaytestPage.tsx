import Link from 'next/link';
import ContentPage from '@/app/components/ContentPage';

/** The private page for testers of the options not yet released (src/lib/playtest.ts). */
export default function PlaytestPage() {
  return (
    <ContentPage
      eyebrow="Playtest"
      title="Expedition"
      updated="2027-01-01"
      intro={
        <>
          <p className="mb-4">
            Thanks for testing. Expedition shuffles the world as well as your skills: quest items, monsters, named
            monsters and dungeon entrances all move. The townspeople give you hints about where to go.
          </p>
          <p>
            None of this is public yet, so please keep this link and the mods you make with it to yourself.
          </p>
        </>
      }
      related={[
        { href: '/guide/install', label: 'Install guide' },
        { href: '/multiplayer', label: 'Play with friends' },
      ]}
    >
      <h2>Make your mod</h2>
      <div className="not-prose my-6 text-center">
        <a
          href="/generate?playtest=1"
          className="inline-block rounded border border-[#8b2820] bg-gradient-to-b from-[#5c1010] to-[#380808] px-6 py-3 font-cinzel font-bold text-sm tracking-[0.18em] uppercase text-[#f0c040]! no-underline! hover:from-[#701414]"
        >
          Open the tester generator
        </a>
      </div>
      <ol>
        <li>
          The page opens on the <strong>Expedition</strong> preset. Leave the seed empty for a random one and press
          Generate. It can take a minute or two.
        </li>
        <li>
          Download the zip and follow the steps under the button. You need Diablo II: Resurrected with Reign of the
          Warlock. The <Link href="/guide/install">install guide</Link> has more detail.
        </li>
        <li>
          Play one of the ready-made starter characters. Acts II and III are open from the start.
        </li>
        <li>
          Open the tracker from the link under the download. You can note what you find there, and it never shows answers.
        </li>
      </ol>
      <p>
        Finish a character on the mod you made it with. The rules can still change, and a new download of the same seed
        could move your skills.
      </p>

      <h2>What to look for</h2>
      <p>Play however you like. These parts have had the least play so far, so they help the most:</p>
      <ul>
        <li>
          <strong>Dungeons behind the wrong door.</strong> Walk in, go down every floor and come back out. Tell us about a
          crash, a missing exit, a wall of darkness or monsters far too strong for the area. Crypts, temples, caves with
          two floors and the Act V dungeons matter most.
        </li>
        <li>
          <strong>The Book of Skill.</strong> Radament no longer has it: another named monster does, and the quest log
          says which act. Does that monster drop one Book, can you read it, and do its guards drop none? Radament should
          drop none either.
        </li>
        <li>
          <strong>Quest spots.</strong> Every chest, altar, tome and tree that can hold a quest item should open and drop
          something.
        </li>
        <li>
          <strong>Hints.</strong> Choose Talk, then gossip, with the townspeople. Were the hints useful, true, or too
          much? Do they change after you leave town and come back?
        </li>
        <li>
          <strong>Skills.</strong> No class should have a skill it can&apos;t use, or the same skill twice.
        </li>
        <li>
          <strong>Named monsters.</strong> Do any look wrong, move oddly or feel far too strong or weak?
        </li>
        <li>
          <strong>Fun.</strong> Where did you get stuck or bored, and how long did it take to find what you needed?
        </li>
      </ul>

      <h2>Report a problem</h2>
      <p>
        Press <strong>Copy seed info</strong> at the bottom of the install steps and send it to whoever gave you this
        link. Add what you did, what happened and a screenshot if you have one. For a crash, say which door or stairs you
        had just used.
      </p>
      <p>
        If you are completely stuck, the mod&apos;s folder has two answer files: <code>quest-shuffle.json</code> and{' '}
        <code>exploration.json</code>. Please say so in your report if you had to open one.
      </p>
    </ContentPage>
  );
}
