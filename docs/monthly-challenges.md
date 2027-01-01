# Monthly mutation challenges

Starting October 2026, challenges run from midnight on the first of each month
through the last day, using America/Los_Angeles time. Challenge 15 ends September
30. Earlier challenge IDs, seeds, start dates and completed periods stay unchanged.

October 1–31, 2026 is **Challenge 16: Return to Tristram**, seed **21392**:

- Forgotten Arts: skills from carried scrolls, books and equipment. New characters
  begin with a Fire Bolt scroll and Horadric Cube. Corpsefire retains his
  Teleport staff drop alongside the scroll reward and normal loot.
- Molasses: monsters move 30% slower, with doubled minimum damage
  and the original damage spread. Player movement stays unchanged.
- Entropy (existing): equipment durability is quartered and base equipment costs
  are multiplied by ten, increasing repair costs. This also affects equipment
  purchase/sale valuations; scroll prices are unaffected.

The normal challenge XP, hireling and monster-randomization settings still apply.
October uses the challenge's isolated save folder, `seed21392`. Create a fresh
character. Forgotten Arts' existing in-game validation notes still apply.

December 1–31, 2026 is **Challenge 18: Krampusnacht**, seed **24066**
(`getMutationIds`/`getWeekName` override, `DECEMBER_2026_CHALLENGE`):

- Dead Reckoning (existing).
- Krampus Is Coming (new, challenge-only): a Krampus in every act, each replacing a
  superunique (spots kept off the site). See [krampus.md](krampus.md).
- Cold Snap (new, challenge-only): uniques and superuniques are Cold
  Enchanted (frost nova on death); every monster's cold damage pierces 10 cold
  resistance. See [krampus.md](krampus.md).

It is also played with Open Acts (`challengeOpenActs`) and fully random item stats
(`challengeItemRando` in `src/lib/challenge/rules.ts`).

Like October's override, December's doesn't replace the rotation slot it would have
used (slot 17, The Long Rot); January carries on with slot 18, Ruin.

February 1–28, 2027 is **Challenge 20: Love Hurts**, seed **26740**
(`FEBRUARY_2027_CHALLENGE`), in place of rotation slot 19, Slow Fortune. All three
mutations are new and challenge-only. Its changelog entry is hidden until February 1.

- Soulmates: a boss's followers are bosses (`mutations/soulmates.ts`).
- Lovestruck: a starting Promise Ring with 10 charges of Attract, a class-less copy of the
  game's own with no level requirement and a recharge of about 5,000 gold. The engine
  protects boss pack leaders; their followers, Soulmates partners included, can be
  attracted (`mutations/lovestruck.ts`).
- Heartbreaker: Hearts (the game's unused body part) from about 1 in 8 bosses and
  champions and 1 in 250 other monsters. Three make a Box of Chocolates; the box makes a
  random unique at 120% of the character's level (`mutations/heartbreaker.ts`).

Art: `scripts/build-love-hurts-art.mjs`. Verification: `npm run test:soulmates`,
`npm run test:love-hurts`. **None of it has been seen in game.**

March 1–31, 2027 is **Challenge 21: The Stampede**, seed **28077**
(`MARCH_2027_CHALLENGE`), in place of rotation slot 20, The Warband. Built in September
for November 2026, never merged, and nearly swapped in for January's Ruin; a finished
Ruin run settled that. Its changelog entry is hidden until March 1 (`publishAt`).

- Holy Cow (new, challenge-only): the act bosses become cows but keep their own AI,
  stats and every spell (skill modes moved onto the cow's A1/A2, scripted sequences in
  `monseq.txt` rewritten onto cow animations; skill slots never reordered). They wear
  the Cow King model. Superuniques outside the quest scripts become cow clones of their
  own class: same level, life, loot and enchantments, cow melee AI, bovine creature
  type, and their packs become herds. The Countess stays herself: the game gives her a
  special AI state. `src/lib/randomizer/mutations/holy-cow.ts`.
- Hunting Season (new, challenge-only): bows, crossbows, javelins and throwing weapons
  +50% damage; beasts (by MonType, the cow clones included) +50% life, double
  experience and champion-grade normal loot. It can't run with Titan's Grip.
- The Horde (existing).

Verification: `npm run test:stampede`. All five boss spell kits were played on a cow
body in September 2026, on early superuniques. **The real act-boss fights, their quests,
and the cow herds have not been seen in game.**

November becomes Challenge 17; subsequent challenges use successive calendar
months and the existing mutation rotation. The October override doesn't replace
an entry in the historical rotation. Legacy `week` API fields, leaderboard IDs,
announcement state and webhook environment variable are retained for compatibility.

Discord announcements follow each challenge's first day at 9 a.m. Pacific, with
DST handled independently of midnight. Long waits are broken into daily timers
to avoid Node's timeout overflow. Testing must disable the actual webhook.

Verification: `node scripts/verify-monthly-challenges.mjs` checks calendar
boundaries, archive preservation, October's lineup and announcement scheduling.
With an isolated local server on port 3100 and its webhook disabled,
`node scripts/verify-monthly-mod.mjs` builds and checks the actual October ZIP.
