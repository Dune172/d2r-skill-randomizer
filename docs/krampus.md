# Krampusnacht (December 2026): Krampus Is Coming and Cold Snap

Challenge 18 runs Dead Reckoning (13), **Krampus Is Coming (20)** and **Cold Snap
(21)**. Both new mutations are challenge-only (`CHALLENGE_ONLY` in
`src/lib/mutations/custom.ts`) until they have been through a challenge.

## Krampus Is Coming — `src/lib/randomizer/mutations/krampus.ts`

New spawn points would need map edits (superuniques are placed by level presets via
`hcIdx`), so Krampus takes over one existing superunique in every act, in place:

| Act | Replaces    | Area          | Drops (Normal / NM / Hell)     |
| --- | ----------- | ------------- | ------------------------------ |
| I   | Bishibosh   | Cold Plains   | Andariel (non-quest)           |
| II  | Beetleburst | Far Oasis     | Duriel - Base                  |
| III | Stormtree   | Lower Kurast  | Mephisto                       |
| IV  | Lord De Seis | Chaos Sanctuary (his seal) | Diablo                |
| V   | Frozenstein | Frozen River  | Baal                           |

Act IV's only superuniques are the three seal bosses. Krampus takes Lord De Seis's seal:
Diablo comes from opening the seals, and Krampus keeps De Seis's superunique slot, so
anything tied to that boss's death still fires when Krampus dies. (Not seen in play.)

**Where he is stays secret.** The site (mutation description, tips in the mutations
guide and on the tester page, changelog) says only that he hides somewhere in every
act, and that new characters start with a Wrapped Present to keep or open; his stats,
attacks, look and drops, and how the present works, are left for players to discover. This table is for developers; the repository is public, so it is not a real secret.

**Scaling.** His Normal level is the replaced monster's (2, 16, 23, 30, 43 for Acts
I–V), Nightmare and Hell superuniques use the area level, and his life (×4) and damage
follow from monlvl. His aura and fire bombs climb with act and difficulty:

| Difficulty | Holy Freeze level (Acts I–V) | Fire Blast level (Acts I–V) |
| --- | --- | --- |
| Normal | 1, 2, 3, 4, 5 | 2, 4, 6, 8, 10 |
| Nightmare | 6, 7, 8, 9, 10 | 11, 13, 15, 17, 19 |
| Hell | 11, 12, 13, 14, 15 | 20, 22, 24, 26, 28 |

- **Monster rows.** `d2rr_krampus{act}` is a goatman (goatman1–10, nearest in level)
  rebalanced onto the replaced superunique's own monster with the enemy shuffle's
  `balanceEnemy`, so monlvl scales it to that spot. Life ×4 (×2 until the testers
  found him weak), the replaced monster's experience, `minion1` = a matching balanced
  goat-man row (`d2rr_krampusgoat{act}`), named "Krampus's Helper" (`D2RR_KrampusHelper`,
  string id 42001). `MonStatsEx` stays the donor's, as enemy-shuffle clones do.
- **Aura and fire bombs.** Goat-men have a melee-only AI (`Goatman`), so monstats
  skills would never be cast. Instead each Krampus gets his own monprop.txt row
  (`d2rr_krampus<act>`) of item stats: `aura` Holy Freeze and `att-skill` Fire Trauma,
  the Assassin's Fire Blast bomb (20% on attack), at the levels in the table above. Skill
  ids are looked up in the seed's reordered skills.txt (ids are row positions, and the
  shuffle moves class skills). Mercenaries are monsters and use these stats from their
  gear; **on a monster through monprop they have not been seen in play.** Cold Snap
  adds its cold pierce to the same rows. monprop.txt loads whenever Krampus or Cold Snap
  is active.
- **Superunique.** Name `D2RR_Krampus` (string id 42000, added to the monster string
  table, `src/lib/krampus-assets.ts`), Mod1–3 = Cold Enchanted, Cursed, Extra Strong,
  and `D2RR Krampus Sack - <boss TC>`: Picks −2, the act boss's treasure class with
  Prob 2, so his sack spills the boss haul twice (Terror Zone columns too where vanilla
  fills them).
- **Look.** `hd/character/monsters.json` maps the Krampus rows to the `d2rr_krampus`
  unit, the goat-men to the goatman. Krampus is **frost-white**: clan colour in HD is a
  `VariantColorTransform` chosen by monstats `TransLvl` (0–4 → `level0`–`level4` in
  `goatman1_variant.json`), three transforms for the channels of the two-channel ktint
  masks (Red = the whole body, Green = the lighter patches, Blue unused). His unit points
  at his own copy, `hd/d2rr/krampus/d2rr_krampus_variant.json`, with every level
  desaturated, brightened and tinted icy white-blue (as vanilla's grey clan tints grey);
  the Helpers keep their clan colour. That alone did nothing in play (2026-12-01): a
  superunique's whole body is recoloured by entry `Utrans` (superuniques.txt) of
  `hd/global/palette/randtransforms.json`, and he kept the replaced superunique's (11
  green in Acts I and IV, 13 cyan, 19 blue, 35 out of range). He now uses entry 28, plain
  in vanilla, which the mod's copy of that table makes frost-white; Nihlathak, its only
  vanilla user, moves to the equally plain 27. Ordinary uniques roll an entry at random,
  so now and then one is frost-white. The brightness is a guess, **not seen in game**.
- **Wrapped Present.** A new unique small charm (`uniqueitems.txt`: lvl 1, spawnable,
  not carry-one since presents drop; +10% magic find only, after resistances and light
  radius were cut) in every class's first free charstats item slot with `itemNquality` 7 (unique).
  A new character's cm1 rolls it because it is the only cm1 unique at item level 1
  (Annihilus needs 110). Name string id 42002 in item-names.json; HD art: `uniques.json`
  points `wrapped_present` at `charm/wrapped_present`, whose sprites (98 px and 49 px,
  plus the numbered charm variants) come from a render of one of the sack's presents
  (`data/krampus/assets/present*.sprite`, `scripts/build-krampus-sack.mjs`); the ground
  unit is the Identify scroll's, as Forgotten Arts does. **Not seen in game yet**,
  including whether charstats' quality column makes a starting item unique.
- **Unwrapping.** Transmuted alone in the Horadric Cube, the present becomes a random
  unique at item level 50 (Nightmare): a cubemain recipe, input `Wrapped Present` (the
  unique by name, as Forgotten Arts' recipes name uniques, so Annihilus never matches), output `"gift,uni"`, lvl 50. The
  output is an item **type**, as vanilla's Savage Polearm recipe outputs `"pole"`: Gift Pool
  (`gift`) is a new itemtypes row (TreasureClass 0, so no new treasure classes) made a parent
  of `weap`, `armo`, `ring` and `amul` through their free Equiv slot, so one roll can be any of
  the four. A base with no unique at that level should come out rare, as a failed unique
  drop does. Right-click was asked for but is not possible: item use effects are
  hard-coded per item kind. **Not seen in game yet.**
- **Tooltip hint.** The present shows "Cube it to open for a surprise!": a text-only
  stat `d2rr_present_hint` (itemstatcost: next free `*ID`, descfunc 19, descval 0,
  descstrpos `D2RR_PresentHint`, string id 42003 in item-names.json), property
  `d2rr-present-hint`, on the present after its magic find, the way Forgotten Arts adds
  its synergy lines. **Not seen in game yet.**
- **Present drops.** `D2RR Wrapped Present` drops cm1 at Unique 1024 (always unique; the
  present is the only cm1 unique below item level 110), and `D2RR Wrapped Present 1 in N`
  wraps it with NoDrop N−1. Krampus's sack drops a 1 in 10 first (Picks −3). Every
  treasure class a monster or superunique names, and the rest of its upgrade group, gets
  1 in 100 for act bosses, Nihlathak and superuniques in Nightmare/Hell, else 1 in
  10,000. Negative-Picks classes get the 1-in-N entry inserted first with Picks one more
  negative, so their own entries drop exactly as before. Positive-Picks classes have every
  weight and NoDrop scaled by one integer (ratios kept) plus the present at a weight that
  puts it at the target per kill; other drops lose about target ÷ Picks of their share
  (≈0.01% for monsters, ≈0.14% for bosses). `scripts/verify-custom-mutations.mjs` checks
  every class at its target and that nothing else moved. The present is no longer
  carry-one, so they stack, and has `nolimit` 1: the game will not generate a unique that
  is already in the game otherwise, and every character carries its starting present, so
  a dropped present would fall back to a magic small charm: the likely reason none
  dropped from Krampus in game (2026-11-29). **Not seen in game since the fix.** The
  present classes sit at the top of treasureclassex.txt (after row 0): the game reads the
  file top to bottom and ignores an entry naming a class defined further down. Until v76
  they were last, so only Krampus's sacks (after them) could drop presents; every other
  monster's 1 in 10,000 and boss's 1 in 100 was ignored.
- **His bombs.** The game casts nothing from a "chance to cast" stat when the skill's
  `ItemEffect` is empty, and Fire Blast's is, so he threw no bombs until v76, which sets it
  to 1 in challenge 18's skills.txt. **Not seen in game.**
- **His curse.** The engine's Cursed and Aura Enchanted modifiers use fixed skill ids (66
  Amplify Damage; 98, 102, 103, 108, 114, 118, 122, 123), and the shuffle puts other skills
  at those rows (66 is Multiple Shot on seed 24066), so the Cursed modifier does nothing.
  True of every Cursed monster on every seed. Since v76 Krampus's monprop row also carries
  `hit-skill` Amplify Damage with the modifier's own odds (75% per hit) and level (monster
  level / 5 + 1); the modifier stays for its label. **Not seen in game.**

### The Krampus HD unit — `data/krampus/`, built by `scripts/build-krampus-assets.mjs`

`goatman1.json` under a new token, enlarged ×1.23 with a root
`TransformDefinitionComponent` (vanilla `act2hire.json` scales its root the same way),
carrying a sack of presents on its back through a `UnitAttachmentComponent` on
`neck_bind_jnt`, like the Pumpkin King's head. Files shipped (`krampusAssetFiles()`):

- `hd/character/enemy/d2rr_krampus.json` (+ an `npc/` copy)
- `hd/d2rr/krampus/krampus_sack.json` (the attachment unit)
- `hd/bvt/models/skin_sphere_lod0.model` ← `data/krampus/assets/sack_lod0.model`, in an
  unused vanilla test slot (the seasons use blend/glass/detail_normal_sphere)
- `hd/global/palette/randtransforms.json` (the superunique colour table, entry 28 frost-white)
- `hd/d2rr/krampus/sack_alb.texture` and `sack_orm.texture` (the model's material)

### The sack — `data/krampus/assets/`, built by `scripts/build-krampus-sack.mjs`

A stuffed green burlap sack (rope tie, leather patch, side seams, creases hanging
from the gathered neck, bulges where the presents press out) with five wrapped
presents and a candy cane poking out of its open top. Procedural mesh (8,040
vertices), albedo painted in code (1024², BC3), and an ORM map (256², BC5: R =
occlusion 255, G = roughness): vanilla burlap sacks are matte (roughness ~0.63)
while the placeholder ORM the template carries is glossy (~0.12), which made the
first draft look like plastic in game. `sack_preview.png` shows it from the back,
side and front.

The model needs neither d2rpp nor Python. `scripts/lib/bitknit2.mjs` decodes Granny's
BitKnit2 section compression (a port of the MIT-licensed decoder in
[pybg3](https://github.com/eiz/pybg3)), `scripts/lib/gr2.mjs` reads and writes GR2 v7
files (written uncompressed, which the game loads), and `scripts/lib/model-patch.mjs`
transplants the mesh into the Winter Towns gift model (itself a vanilla `sackpile01`
transplant), appending vertex and index arrays and texture paths and re-aiming their
pointers, so the mesh can outgrow the template. Rebuilding the gift model this way
reproduces d2rpp's vertex bytes exactly.

```
node scripts/build-krampus-sack.mjs
```

`manifest.json` stamps the `DataVersionBuild` and the SHA-1 of the `goatman1.json` it
copied. After a game patch the unit is skipped (`[krampus]` warning) and Krampus keeps
the plain goatman model until it is rebuilt:

```
powershell -File scripts/extract-casc.ps1 -CascDll <CascLib.dll> -OutRoot <dir> -Files "data:data\hd\character\enemy\goatman1.json"
node scripts/build-krampus-assets.mjs --src <dir>/data
```

### Seen in game (town NPCs mapped to the unit, 2026-11-14, D2R 3.4.95032)

- A new monster token loads. The folder follows the unit type: an NPC mapped to a
  token that existed only under `enemy/` was invisible, so the unit ships in both.
- The root scale works (the goat-demon stands well above a player).
- `neck_bind_jnt` exists on the goatman rig with identity rotation: body faces +z,
  y up, so −y/−z is below/behind the neck.
- Attachment scale is much smaller than level-placed props: scale 1 is a thumbnail,
  10 wider than the goat-demon.
- 2026-11-15, the sack: an uncompressed, re-laid-out GR2 loads and draws. Seen on
  NPCs standing, turned 90° and 180° (root orientation) and walking, at 3× for a
  close look and at the real scale. The sack follows the walk and idle animations.
  Root orientation on a town NPC is ignored (its facing comes from the game).
- Clipping. At scale 4, (0, −0.6, −0.25) the sack's front half sat inside his back
  and shoulders. Measured offline: goatman1 `torso_lod0.model` and its skeleton
  parse with `scripts/lib/gr2.mjs`; in the bind pose `neck_bind_jnt` is at
  (0, 5.32, 0.67) on a 6.6-unit body, its frame tilted ~23° forward and scaled 0.82;
  placing the sack in that frame and testing its vertices against the body showed
  the overlap and that it clears the torso around z −1.75 (only fur tufts touch).
  The idle hunch sits further forward than the bind pose, so in town (0, 0.3, −2)
  floated; (0, 0, −1.0) rests on his back when idle, and the final (0, 0, −1.3),
  scale 3.2, stays clear walking with a margin for attacks.
- The first, glossy draft and the earlier gift stack were replaced; Krampus went
  from ×1.45 to ×1.23 and the sack from scale 4 to 3.2.

Not seen: Krampus himself (he lives outside town), his tint, his death nova, his
drops, and how the sack follows attack and death animations.

## Cold Snap — `src/lib/randomizer/mutations/cold-snap.ts`

The frost nova on death has no data hook of its own; it is the hard-coded behaviour
of the `cold` monster modifier (monumod.txt row 18, Cold Enchanted), which also adds
cold damage. So:

- **Uniques**: cold's `upick` weights go to 10000 (others are ~6), so it is almost
  always a unique's first pick; later picks (Nightmare/Hell) stay random. `xfer` = 1,
  so their minions are Cold Enchanted too.
- **Champions** are not Cold Enchanted. Champions roll only monumod rows with
  `champion` = 1 and uniques only rows without it (D2MOO `MonsterUnique.cpp`), so one row
  cannot serve both, and the engine looks behaviour up by row number, so a second cold
  row would do nothing. Until v76 cold had `champion` = 1: champions got it and random
  uniques never could, which play-testing caught on 2026-12-01. Minions carry the
  modifier (cold damage) but only bosses burst. The only way to have every random special
  burst is to spawn no champions: the `none` row's constant (20) is the chance in 100
  that a special pack is champions instead of a unique.
- **Superuniques**: cold goes into the first empty Mod slot, else replaces a disabled
  modifier, else the last slot (Ancient Kaa loses Lightning Enchanted).

**Cold pierce 10.** Every hostile monster gets monprop.txt property `pierce-cold`
(stat `passive_cold_pierce`, "−x% to enemy cold resistance") at 10, chance 100, in
every difficulty: monsters without a MonProp row get the new `d2rr_coldsnap` row,
monsters with one get it in a free slot of theirs. Player summons (skills.txt
`summon`) and mercenaries are left out. It applies after the 75% cap, shows nowhere
on the sheet and needs no reload. Vanilla already gives monsters attacker-side stats
from this family through monprop (the Council's `extra-fire`), but **a monster's
pierce against a player has not been seen in play**; it can only be checked by taking
cold damage outside town.

This replaced a first version, a −10 cold resistance passive (hidden starting skill,
`passive` = 1 on the unused `resistmagic` state). It showed −10% on the sheet in
game, but a brand-new character only got it from its first reload.

monumod.txt and monprop.txt are new in `data/txt/` (and `base/`), from
pinkufairy/D2R-Excel@7871977.

Checks: `node --test scripts/verify-custom-mutations.mjs` (December lineup against the
real tables), `node scripts/verify-monthly-challenges.mjs`.

## Card art

`public/mutations/krampus.webp` and `cold-snap.webp` reuse the carved frame of
`court-of-kings.webp` around a new interior: generated dark cracked stone with a
themed glow. Krampus is the real unit with its sack, captured in town on a test NPC
scaled ×3 for resolution and cut out by difference matting (the same frame captured
again with the NPC hidden; pixels that only darkened were dropped as his shadow),
legs faded into the stone. Cold Snap is a drawn ice burst. Both also appear on the
challenge's Discord/OG announcement card (`src/lib/og/challengeCard.tsx`).
