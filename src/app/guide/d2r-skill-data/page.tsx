import type { Metadata } from 'next';
import Link from 'next/link';
import ContentPage, { contentMetadata } from '@/app/components/ContentPage';

export const revalidate = 3600;

const TITLE = 'How D2R Skill Data Really Works: Notes for Modders';
const DESCRIPTION =
  'Traps we hit modding Diablo II: Resurrected skills. Row numbers versus skill IDs, files that name skills, skill tab labels, controller settings, animation timing, the HD sprite width limit and deterministic seeds.';

export const metadata: Metadata = contentMetadata('/guide/d2r-skill-data', TITLE, DESCRIPTION);

const articleSchema = {
  '@context': 'https://schema.org',
  '@type': 'TechArticle',
  headline: TITLE,
  description: DESCRIPTION,
  datePublished: '2026-12-11',
  dateModified: '2026-12-30',
  author: { '@type': 'Organization', name: 'D2R Randomizer', url: 'https://d2rrandomizer.com/about' },
  mainEntityOfPage: 'https://d2rrandomizer.com/guide/d2r-skill-data',
};

export default function SkillDataPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />
      <ContentPage
        eyebrow="Modding notes"
        title="How D2R Skill Data Really Works"
        updated="2026-12-30"
        intro={
          <p>
            D2R Randomizer rewrites the skill data of Diablo II: Resurrected for every seed. It moves all 240
            class skills, rebuilds the skill trees and remaps everything that points at a skill. Most of
            what we learned doing that isn&apos;t written down anywhere else. Each section below is one trap,
            how it showed up in game, and the rule we now follow. It is written for anyone editing D2R&apos;s
            data files, whether or not they use the randomizer.
          </p>
        }
        related={[
          { href: '/guide/off-class-skills', label: 'Off-class skills' },
          { href: '/about', label: 'About the project' },
          { href: '/changelog', label: 'Patch notes' },
        ]}
      >
        <h2>1. Items point at row numbers, not skill IDs</h2>
        <p>
          <code>skills.txt</code> has an <code>*Id</code> column, and it is tempting to treat it as the
          skill&apos;s identity. Most other tables don&apos;t use it. Magic affixes, many unique item
          properties and monster skill columns store a skill as its <strong>row position</strong> in{' '}
          <code>skills.txt</code>. In the unmodified game the rows are in ID order, so the two numbers match
          and the difference is invisible.
        </p>
        <p>
          The moment you reorder rows, they stop matching. We regroup <code>skills.txt</code> so each
          class&apos;s skills are in one block, and keep a map from old row to new row. Every numeric skill
          reference in every other table goes through that map. A script that checks items by looking up{' '}
          <code>*Id</code> will report perfectly plausible wrong answers. We learned this the hard way, when
          a checker reported passives and auras that were really correct active skills at those positions.
        </p>
        <p>
          <strong>Rule:</strong> resolve numeric skill references by row position in the table as shipped,
          never by <code>*Id</code>.
        </p>

        <h2>2. Some tables name the skill instead</h2>
        <p>
          A second group of tables refers to skills by <strong>name</strong>:
        </p>
        <ul>
          <li>
            <code>hireling.txt</code> lists each mercenary&apos;s skills by name.
          </li>
          <li>
            Most chance-to-cast procs in <code>uniqueitems.txt</code> name their skill (for example{' '}
            <code>hit-skill</code> with <code>Nova</code>), while magic affixes use row numbers.
          </li>
          <li>
            <code>missiles.txt</code> has a <code>Skill</code> column, and a missile&apos;s damage is
            calculated from that named row. Fire Arrow&apos;s missile reads its damage from the Fire Arrow row.
          </li>
          <li>
            <code>monstats.txt</code> Skill1 to Skill8 name the skills a monster uses, and the monster plays
            them with its own animation sequence.
          </li>
        </ul>
        <p>
          This matters when you keep a row&apos;s name but change what it does. Everything that names the row
          inherits the new behavior. Our worst bug came from this. Some skills are swapped for a stand-in
          (another skill&apos;s mechanics under the original name), and monsters that used the original by name
          ran the foreign mechanics through their own sequences. Korlic&apos;s Whirlwind and Duriel&apos;s Jab
          hard-crashed the game at the moment of casting, about half the time depending on the seed. The fix
          strips swapped skills from monster rows and leaves the player&apos;s side alone. Blank the slot rather than
          moving the others up: monster AI picks skills by slot number. When we packed the list, Duriel lost his
          Holy Freeze aura because it was no longer in slot 4.
        </p>
        <p>
          Cloning a skill row under a new name works, but the row alone isn&apos;t enough. Our first try, a private
          copy for mercenaries, failed because the missiles still read their damage from the original row. The
          version that shipped also points those missiles at the copy, and renames the skill in the
          mercenary&apos;s own <code>monstats.txt</code> row, which is where the game finds the animation for the
          Act II mercenary&apos;s Jab.
        </p>
        <p>
          <strong>Rule:</strong> before changing a row, list everything that names it. If you clone a
          row, move all of those references too.
        </p>

        <h2>3. Skill tab labels count from the other side</h2>
        <p>
          Each class has three skill pages, numbered by the <code>SkillPage</code> column, and two separate
          sets of strings label them. Item text such as &ldquo;+1 to Fire Spells&rdquo; comes from{' '}
          <code>StrSkillTab1</code> to <code>StrSkillTab3</code> in <code>charstats.txt</code>, where tab
          number P is page P. The labels you see on the tabs come from the{' '}
          <code>SkillCategoryXxN</code> strings, and no data table references those keys. The association is
          hardcoded: <code>SkillCategoryXxN</code> is the Nth tab from the left, and it sits over{' '}
          <strong>page 4 minus N</strong>.
        </p>
        <p>
          The game&apos;s own data confirms it. The Amazon&apos;s first tab label is &ldquo;Javelin and
          Spear&rdquo;, while Jab is on page 3. The Sorceress&apos;s third label is &ldquo;Fire Spells&rdquo;,
          while Fire Bolt is on page 1. Page 2 is the middle tab either way, which is why our mismatch looked
          intermittent: an amulet reading &ldquo;+1 to Random 3&rdquo; boosted the tab labeled &ldquo;Random
          1&rdquo;, but middle-tab items were always right. The Warlock&apos;s labels are the one set that
          runs the other way in the shipped strings.
        </p>
        <p>
          One more catch: the item strings carry a number placeholder (<code>%+d to</code> or{' '}
          <code>+%d to</code>). If an edit drops it, the game falls back to an unrelated string.
        </p>
        <p>
          <strong>Rule:</strong> page P&apos;s item string should name the tab label at position 4 − P, and
          keep its placeholder.
        </p>

        <h2>4. Controllers read a separate file, keyed by row</h2>
        <p>
          Gamepad play has its own per-skill settings in{' '}
          <code>data/hd/global/excel/controllerskillsettings.json</code>. It has 249 entries, one for each
          of the 240 class skills plus 9 general skills. They say whether a skill toggles like an aura,
          targets corpses, ignores targets like Teleport or aims at the ground. Keyboard and mouse never read
          it, so a mod can look perfect with a mouse and be broken on a controller.
        </p>
        <p>
          Each entry is keyed by <code>skills.txt</code> row number. After our row reorder, about 220 of the
          249 rows had another skill&apos;s controller behavior. An attack sitting in an old aura row became a
          toggle, so pressing its button did nothing. Players had long suspected that &ldquo;controller mapping
          is based on location in the spreadsheet&rdquo;. They were right.
        </p>
        <p>
          <strong>Rule:</strong> anything that moves skills between rows has to move their controller entries
          with them.
        </p>

        <h2>5. Animation timing lives in two places</h2>
        <p>
          When a character attacks, the hit lands on a specific frame. That frame is defined twice: in the
          animation&apos;s COF file, and in a compiled timing table, <code>animdata.d2</code>. Both formats are
          simple once you know them. A COF has a 28-byte header, then 9 bytes per layer, then one event
          byte per frame (0 none, 1 attack, 2 missile, 3 sound, 4 skill). <code>animdata.d2</code> is 256
          hash blocks, each a 32-bit count followed by 160-byte records: an 8-byte name, frames per
          direction, speed, two zero bytes and 144 event bytes.
        </p>
        <p>
          We checked all 311 COF files against all 3,661 timing records. Everything matched except 14
          Warlock attack records. The Warlock&apos;s classic-graphics art is a copy of the Necromancer&apos;s, and
          the COFs match that art, but the timing records are stale. That is why Warlock melee swings could
          play without hitting. The fix copies the frame count and event bytes from each COF into its record.
        </p>
        <p>
          HD models add a third place. Each character has a <code>_state_machine.json</code> file under{' '}
          <code>data/hd/character</code>, and its states for sequence attacks, repeated attacks such as Zeal and
          Strafe, and shapeshifting carry a <code>skillIndex</code>: a <code>skills.txt</code> row number again. Move the
          row and the skill still hits, but the character stands still.
        </p>
        <p>
          Not everything is data. Kicks have complete animation files and HD clips for every class, yet the
          engine only plays them on the Assassin. Input during special-action modes is locked for one class
          each: special 3 for the Druid and special 1 for the Amazon. The{' '}
          <Link href="/guide/off-class-skills">off-class skills guide</Link> covers what those gates mean in
          play. The open-source{' '}
          <a href="https://github.com/ThePhrozenKeep/D2MOO" target="_blank" rel="noopener noreferrer">D2MOO</a>{' '}
          reimplementation of the original game code was the quickest way to confirm a gate was real rather
          than another data problem.
        </p>

        <h2>6. HD sprites have a width limit, and it fails silently</h2>
        <p>
          D2R can&apos;t load an HD <code>.sprite</code> wider than 16,384 pixels, the Direct3D 12 texture
          limit. The widest sprite the game ships is 16,100 pixels. Skill icons for skills with no class all
          share one global icon sheet, made of 132 × 130 frames, two per skill, with the first 40 frames
          reserved. A build with 48 extra spells pushed that sheet to 17,952 pixels, and the{' '}
          <strong>entire skill bar</strong> stopped working. Nothing reported an error. It looked like a
          skill bar bug, not an art problem.
        </p>
        <p>
          <strong>Rule:</strong> check sprite width when you append frames. That global sheet fits 42 extra
          spells.
        </p>

        <h2>7. Synergies: move the level, keep the numbers</h2>
        <p>
          Synergy formulas appear in many columns of <code>skills.txt</code> and again in{' '}
          <code>skilldesc.txt</code>. They are written like <code>skill(&apos;Fire Bolt&apos;.blvl)</code>.
          Two kinds of reference look alike. <code>.blvl</code> and <code>.lvl</code> read how many points
          the player put into a skill. <code>.par1</code>, <code>.ln12</code> and similar read fixed
          numbers from that skill&apos;s row. When skills change class, only the level references should move
          to a classmate. Revive, for example, becomes &ldquo;the new skill&apos;s level times Skeleton
          Mastery&apos;s per-level number&rdquo;, which keeps the bonus the size it was balanced at. Scan
          every cell rather than a list of columns: these formulas turn up in more places than you expect.
        </p>

        <h2>8. One random number generator, one seed</h2>
        <p>
          A seed has to produce the same mod on every computer, so the randomizer draws every random choice
          from one seeded generator in a fixed order. The cost is that every choice depends on all the ones
          before it. When we first fixed the monster crash, we removed two skills from the set that can be
          dropped. That changed 122 of 240 skill placements across all eight classes, because every later
          draw shifted. The fix that shipped only touches monster data and leaves player trees exactly as
          they were.
        </p>
        <p>
          <strong>Rule:</strong> fix things after the random choices are made whenever you can, and treat any
          change to what gets drawn as a change to every seed. We keep a version number that changes whenever
          output does, so a cached mod is never served for the wrong rules.
        </p>

        <h2>Tools we used</h2>
        <ul>
          <li>
            The game&apos;s files are stored in Blizzard&apos;s CASC archives. We read them with CascLib, the
            same library D2RMM uses, from a small PowerShell script. Two gotchas: CascLib returns a one-byte
            boolean, and file names take the <code>data:data\global\...</code> form.
          </li>
          <li>
            Short Node scripts compare COF events against <code>animdata.d2</code>, find a seed that puts a
            given skill on a given class, and check item, controller and tab-label references after every
            change.
          </li>
          <li>
            One short in-game session at the end, after the offline checks pass. Several findings above,
            including the kick gate and the controller file, only showed up in game.
          </li>
        </ul>
        <p>
          Questions or corrections are welcome on the{' '}
          <a href="https://discord.gg/y5r2sTxwS5" target="_blank" rel="noopener noreferrer">Discord</a> or
          through the <Link href="/contact">contact page</Link>.
        </p>
      </ContentPage>
    </>
  );
}
