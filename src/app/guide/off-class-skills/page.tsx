import type { Metadata } from 'next';
import Link from 'next/link';
import ContentPage, { contentMetadata } from '@/app/components/ContentPage';

export const revalidate = 3600;

const TITLE = 'Off-Class Skills in D2R: What Works on Any Class, and What Doesn’t';
const DESCRIPTION =
  'Why a Sorceress can swing Zeal but cannot kick like an Assassin. How Diablo II: Resurrected ties skills to animations, weapons and shapeshift forms, and what that means when skills are shuffled between classes.';

export const metadata: Metadata = contentMetadata('/guide/off-class-skills', TITLE, DESCRIPTION);

const articleSchema = {
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: TITLE,
  description: DESCRIPTION,
  datePublished: '2026-12-11',
  dateModified: '2026-12-30',
  author: { '@type': 'Organization', name: 'D2R Randomizer', url: 'https://d2rrandomizer.com/about' },
  mainEntityOfPage: 'https://d2rrandomizer.com/guide/off-class-skills',
};

export default function OffClassSkillsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />
      <ContentPage
        eyebrow="Guide"
        title="Off-Class Skills: What Works and What Doesn’t"
        updated="2026-12-30"
        intro={
          <p>
            In Diablo II a skill looks like a self-contained thing: an icon, a mana cost, some damage.
            Under the hood it depends on its class in ways the game never shows you. These are notes from
            moving all 240 class skills of Diablo II: Resurrected between the eight classes. They cover
            what we tested in game, what broke and why, and what to expect when your Necromancer
            rolls Zeal or your Druid rolls Multiple Shot.
          </p>
        }
        related={[
          { href: '/guide/d2r-skill-data', label: 'How D2R skill data works' },
          { href: '/faq', label: 'FAQ' },
          { href: '/generate', label: 'Generate a mod' },
        ]}
      >
        <h2>Why a skill is tied to its class</h2>
        <p>
          Every class skill is one row of the game&apos;s <code>skills.txt</code> table. Most of that row
          is portable: damage, mana cost, missiles, required level. Four parts of it are not.
        </p>
        <ul>
          <li>
            <strong>The animation mode.</strong> A skill tells the game which animation to play: a normal
            attack (A1), one of four special animations (S1 to S4), a throw, a cast, a kick (KK) or a few
            rarer modes. Each class has its own set of animation files, and not every class has every mode.
            A skill set to a mode the new class lacks plays nothing or never fires its hit.
          </li>
          <li>
            <strong>The start and do functions.</strong> These are numbered handlers in the game engine
            that run when the skill begins and when its hit lands. Most are shared by many skills. A few
            check the class, or look the skill up by its original row number.
          </li>
          <li>
            <strong>The weapon rule.</strong> Some skills need a bow, a melee weapon, throwing weapons,
            claws or two weapons at once. That rule travels with the skill. A Sorceress with Multiple Shot
            still needs a bow, and a skill you can&apos;t use with your current weapon shows its icon in red.
          </li>
          <li>
            <strong>The form rule.</strong> Werewolf and Werebear attacks such as Rabies, Maul and Fury can
            only be used while shapeshifted. Without the matching form on the same class they never work.
          </li>
        </ul>
        <p>
          A randomizer has to handle all four for every skill on every class, or it hands players skills
          that silently do nothing.
        </p>

        <h2>Most skills work anywhere</h2>
        <p>
          The good news is that most of the 240 skills don&apos;t care who casts them. Spells that use the
          cast animation work on every class, because every class can cast. Curses, auras, summons, warcries,
          traps, passives and nearly all bow, javelin and spear skills fit this group. When a skill moves, the
          generator gives it the closest animation the new class supports: a melee skill gets a normal
          attack, a spell gets a cast.
        </p>
        <p>
          A few skills that used to be excluded turned out to work once the animation data was fixed:
        </p>
        <ul>
          <li>
            <strong>Sorceress and Warlock melee.</strong> Earlier versions kept attack-animation skills
            such as Sacrifice and Zeal off the Sorceress and Warlock. An audit of every class&apos;s animation
            files showed the Sorceress was always fine. The Warlock was not: the game&apos;s timing table
            (<code>animdata.d2</code>) has 14 Warlock attack entries whose frame counts and hit frames don&apos;t
            match the Warlock&apos;s actual animations. That mismatch is why a Warlock melee swing could play
            without landing. Every mod now ships those 14 entries corrected, and Sacrifice was confirmed
            hitting on a Warlock in game.
          </li>
          <li>
            <strong>Smite on other classes.</strong> Smite has no start function. The Paladin&apos;s
            engine code does all the work, so on another class the damage landed with no swing. Off the
            Paladin, Smite now borrows Bash&apos;s start function, the same one ordinary melee attacks use.
            That fix is checked in the data. An in-game check is still on our list. Three Amazon
            special-attack animations (one-handed sword, one-handed throwing weapon and crossbow) never had a
            hit frame at all. The mod adds one, so Smite-on-Amazon connects with those weapons too.
          </li>
          <li>
            <strong>Zeal&apos;s handler is not Paladin-only.</strong> It was long assumed that Zeal and Fury use a
            Paladin and Druid engine path. In fact the Passion runeword grants Zeal to any class and it works
            everywhere. Since v0.370 Zeal shuffles like any other skill. Fury fails off the Druid because of
            its form rule, not its code.
          </li>
        </ul>

        <h2>Skills that stay with their own class</h2>
        <p>
          Seventeen skills need something only their own class has: a weapon setup, a movement or a
          shapeshift form. These never move to another class:
        </p>
        <ul>
          <li>
            <strong>Assassin kicks: Dragon Talon, Dragon Tail and Dragon Flight.</strong> This one surprised
            us. Every class has kick animation files with hit frames, and every class has full HD kick
            animations. We unpinned the kicks and tested them: on any other class the damage lands but the
            character stands still and never plays the kick. Clearing the Assassin-specific functions did not
            help either. Entering the kick mode is gated by class inside the engine, so no data edit can fix it.
          </li>
          <li>
            <strong>Assassin claw skills:</strong> Fists of Fire, Claws of Thunder, Blades of Ice,
            Dragon Claw, Claw Mastery and Weapon Block are built around Assassin claws, which other classes
            normally can&apos;t equip.
          </li>
          <li>
            <strong>Barbarian weapon skills:</strong> Double Swing, Double Throw and Frenzy need two weapons,
            and Whirlwind, Leap and Leap Attack depend on how the engine handles the Barbarian&apos;s own
            animations.
          </li>
          <li>
            <strong>Fury and Shock Wave</strong>, the Werewolf and Werebear signature attacks, stay on the
            Druid. They only work there when the matching form lands on the Druid too.
          </li>
        </ul>
        <p>
          Some monsters also use these skills by name. Korlic, one of the Ancients, swings Whirlwind with his own
          monster animation. If the player&apos;s copy of the skill were swapped for another skill&apos;s
          mechanics, the monster would run those mechanics through its own animation and crash the game the
          moment it used the skill. The mod handles this on the monster side: a monster loses any skill that was
          swapped out. If that was its only skill, it uses its basic attack instead. Mercenaries get a private
          copy of the original skill, so they keep fighting the way you expect.
        </p>

        <h3>So do these skills ever leave?</h3>
        <p>
          Not to another class, but a seed can leave one out. Each of these skills has a 50% seeded chance of
          being dropped. Its slot is then filled by a <strong>stand-in</strong>: another skill&apos;s mechanics
          placed in that row under the original name and icon. So a Barbarian tree can show &ldquo;Frenzy&rdquo;
          while the skill actually behaves like something else. The tooltip describes what the skill really
          does, so read it before spending points. A stand-in only ever copies a skill that works on every
          class, so it can&apos;t hand a Barbarian Dragon Claw.
        </p>

        <h3>Skills that need a partner</h3>
        <p>
          Some skills do nothing alone: Skeleton Mastery without skeletons, Golem Mastery without a golem, or the
          Warlock&apos;s Consume and Blood Boil without a demon. The shuffle always puts them on a class that also
          has a skill they work with.
        </p>

        <h2>Six skills that used to stay home</h2>
        <p>
          Until December 2026, Zeal, Strafe, Jab, Fend, Inferno and Arctic Blast were on that list too. Moved to
          another class, they did their damage while the character stood still. It looked like the same class
          lock as the kicks, but it wasn&apos;t. The HD character models pick the animation for some skills by the
          skill&apos;s row number in <code>skills.txt</code>, and the shuffle moves rows. Once the mod shipped
          animation files that follow the new rows, all six could land on any class.
        </p>
        <p>
          Jab needed one more change. Only the Amazon has a three-hit jab animation, so on any other class Jab is
          three separate swings with the same damage and mana cost. The weapon rules still apply: a bow or
          crossbow for Strafe, a spear or javelin for Jab and Fend.
        </p>

        <h2>Shapeshifting goes as a package</h2>
        <p>
          Werewolf and Werebear can land on any class. When they do, their form-only attacks are moved to the
          same class so the kit works: Rabies and Feral Rage follow Werewolf, Maul follows Werebear, and Fire
          Claws, Hunger and the Shape Shifting passive follow whichever form they can join. Each form-only
          attack also has a 50% chance of being dropped and replaced by a stand-in. That keeps a seed from
          always granting a full shapeshifting kit.
        </p>
        <p>
          One engine detail mattered here. While a character performs a special-3 action, the engine locks out
          new input, but only for the Druid. A special-1 action is locked only for the Amazon. On any other
          class the action can be interrupted at any moment. A tester found the result: Rabies on an Amazon
          werewolf re-cast on every click, and mana dropped from 88 to 8 and then bounced back. The bite
          animation never locked, so each input started it again. Off the Druid, Rabies and Hunger now use the
          normal attack animation, which every class handles cleanly.
        </p>

        <h2>Other rules that come with a shuffle</h2>
        <h3>Charge never goes to the Necromancer</h3>
        <p>
          Charge uses a sequence animation that drives the character&apos;s movement step by step. The
          Necromancer has no support for it, so Charge on a Necromancer always broke movement. It can land
          on any class except the Necromancer.
        </p>
        <h3>Skills stay near their usual level</h3>
        <p>
          A shuffled skill unlocks within 6 levels of where it normally does. A level 18 skill can land anywhere
          from level 12 to 24, but not at level 1.
        </p>
        <h3>Synergies follow the new tree</h3>
        <p>
          A skill&apos;s synergy bonuses come from other skills on the same class. Fireball gets bonuses from Fire
          Bolt and Meteor, for example. After a shuffle those skills are usually on other classes, so each
          synergy is pointed at a skill that landed on the same class. Only the part that reads how many
          points you put in the synergy moves. The per-point numbers stay the same, so the bonus is the same
          size as in the normal game.
        </p>
        <h3>Items follow the skill</h3>
        <p>
          Items grant skills by position in the skill table, so a shuffle could make Leaf grant whatever skill
          moved into Fire Bolt&apos;s spot. Unique items, set items and runewords are remapped so +skills,
          charges and chance-to-cast effects follow their skill to wherever it landed. A chance-to-cast that
          would land on an aura or passive picks a castable skill instead.
        </p>

        <h2>Tips for playing an off-class build</h2>
        <ul>
          <li>
            <strong>Check weapons first.</strong> Look at your first few skills and what weapon they
            want before you plan gear. A bow skill on a Paladin still needs a bow, and a throwing
            skill still needs throwing weapons.
          </li>
          <li>
            <strong>Shared animations still mean shared speed tables.</strong> Attack and cast speed come
            from the class&apos;s animations, not the skill. A Sorceress swinging Zeal uses the Sorceress&apos;s
            attack speed, and an Amazon casting Blizzard uses the Amazon&apos;s cast animation, the slowest of
            the original classes. Faster
            cast and increased attack speed matter more than usual.
          </li>
          <li>
            <strong>Read stand-in tooltips.</strong> A skill that kept its name but not its mechanics is
            easy to waste points on.
          </li>
          <li>
            <strong>Use the spoiler.</strong> The generator shows every class&apos;s trees before you download.
            The <Link href="/faq">FAQ</Link> explains Race Mode, which hides them for competitive runs.
          </li>
        </ul>

        <h2>How we test this</h2>
        <p>
          Each change is checked offline first. Scripts compare every class&apos;s animation files against the
          game&apos;s timing table, find a seed that puts a given skill on a given class, and confirm the output
          tables are consistent. Then a short in-game session confirms the skill animates and hits. Some notes
          above, such as the kick gate and the input lock, only showed up in game. They are written down so
          nobody spends another evening rediscovering them. For the data side of the same work, see{' '}
          <Link href="/guide/d2r-skill-data">how D2R skill data works</Link>.
        </p>
      </ContentPage>
    </>
  );
}
