"""Player options for D2R Randomizer."""

from dataclasses import dataclass
from typing import Any

from Options import (Choice, DeathLink, FreeText, NamedRange, OptionGroup, OptionSet, PerGameCommonOptions, Range,
                     Toggle)


class CharacterClass(Choice):
    """Which class this slot plays.

    All eight D2R Randomizer classes are playable, Warlock included. The class is fixed
    when the multiworld is generated: it decides which mod the companion client fetches.
    """
    display_name = "Character Class"
    option_amazon = 0
    option_sorceress = 1
    option_necromancer = 2
    option_paladin = 3
    option_barbarian = 4
    option_druid = 5
    option_assassin = 6
    option_warlock = 7
    default = 3


class GoalDifficulty(Choice):
    """Which difficulty the goal boss must be killed on.

    Every earlier difficulty is played in full: Nightmare means all of Normal, then
    Nightmare up to the goal boss.
    """
    display_name = "Goal Difficulty"
    option_normal = 0
    option_nightmare = 1
    option_hell = 2
    default = 0


class GoalBoss(Choice):
    """Which act boss completes the slot, on the goal difficulty.

    Andariel on Normal is about an hour; Baal on Normal is an evening; Baal on Hell is a
    full playthrough. Acts after the goal boss carry no checks.
    """
    display_name = "Goal Boss"
    option_andariel = 0
    option_duriel = 1
    option_mephisto = 2
    option_diablo = 3
    option_baal = 4
    default = 4


class GoalType(Choice):
    """What finishes the slot.

    Boss: kill the goal boss on the goal difficulty.
    All Bosses: kill all five act bosses on the goal difficulty. Goal Boss is ignored;
    every act carries checks.
    Check Percentage: find this share of your own checks (Goal Check Percentage). Checks
    stop at the goal boss as usual, but killing it is not required.
    Cow King: EXPERIMENTAL. Kill the Cow King on the goal difficulty, which needs that
    difficulty's Baal dead first. Goal Boss is ignored; every act carries checks. The kill
    is read from the save file, so it counts once the game has saved.
    """
    display_name = "Goal Type"
    option_boss = 0
    option_all_bosses = 1
    option_check_percentage = 2
    option_cow_king = 3
    default = 0


class GoalCheckPercentage(Range):
    """With the Check Percentage goal: the share of your own checks to find."""
    display_name = "Goal Check Percentage"
    range_start = 10
    range_end = 100
    default = 60


class SkillPoints(NamedRange):
    """How many skill points Archipelago hands out over the run.

    Each one is an unspent point YOU choose where to put. The game builds the skill when
    you spend it, so it works like any skill learned normally. Levelling up and quest
    rewards grant no skill points of their own.

    match_goal gives what an unmodded character has by the goal, level-ups and quest
    rewards together: 39 for Normal Baal (level 36), 70 for Nightmare Baal (level 63), 110
    for Hell Baal (level 99), and fewer for earlier bosses. A number above that makes a
    stronger character; one can absorb 30 skills x 20 points = 600. Includes starting
    points. Lowered automatically if the chosen goal and checks cannot hold the request.
    """
    display_name = "Skill Points"
    range_start = 20
    range_end = 600
    special_range_names = {"match_goal": 0}
    default = 0


class StartingSkillPoints(Range):
    """Skill points you start with, taken out of the Skill Points total.

    Softens the wait for somebody else's first find.
    """
    display_name = "Starting Skill Points"
    range_start = 0
    range_end = 5
    default = 1


class LogicDifficulty(Choice):
    """How many skill points, and pooled stat points, the logic expects you to hold before
    moving on.

    Relaxed opens later acts and difficulties with fewer points, strict with more. This
    only changes what generation considers reachable; it does not change the game.
    """
    display_name = "Logic Difficulty"
    option_relaxed = 0
    option_standard = 1
    option_strict = 2
    default = 1


class IncludeWaypoints(Toggle):
    """Activating a waypoint is a check. Turning this off shrinks the item pool."""
    display_name = "Waypoint Checks"
    default = 1


class IncludeAreas(Toggle):
    """Entering an area for the first time is a check.

    This is the largest group of checks by far: 126 per difficulty. Off, the other checks
    are about as many as the skill and stat points to find. On, most of what the extra
    checks hold is Gold, unless you raise Skill Points.
    """
    display_name = "Area Checks"
    default = 0


class IncludeLevelMilestones(Toggle):
    """Reaching each character level is a check, up to roughly the level a character has
    when the goal boss dies. Nothing asks you to grind past that."""
    display_name = "Level Milestone Checks"
    default = 1


class KeyItems(Toggle):
    """EXPERIMENTAL. Put Progressive Horadric Keys in the multiworld.

    The Horadric Cube refuses to assemble the Horadric Staff until you hold 2 keys, and
    Khalim's Will until you hold 5. So Duriel and Mephisto wait on items that may be in
    anyone's world. You still collect the staff and Khalim's relics as usual.

    Keys arrive automatically while the companion app is running; there is nothing to do.
    The gates were checked in the game in town; a full run with them has not been played.
    """
    display_name = "Horadric Keys"
    default = 0


class IncludeSuperUniques(Toggle):
    """EXPERIMENTAL. Killing a named super-unique is a check: Bishibosh, Griswold,
    Pindleskin and 38 more, on every difficulty you play, up to your goal.

    Super-uniques whose death already finishes a quest (the Countess, Radament, the
    Summoner, the Council, Izual, Shenk, Nihlathak, the Ancients) are not repeated here.
    The companion app has to be running when the monster dies. The app reads monster
    deaths correctly on D2R 3.4, but a super-unique kill has not yet been seen in a test.
    """
    display_name = "Super-Unique Kills"
    default = 0


class QuestItemShuffle(Choice):
    """EXPERIMENTAL. Moves the quest items to other spots across Acts I-III, inside your
    own game (they never go to other players), as with the quest-item shuffle on the
    D2R Randomizer site. Logic knows every spot, and your quest log names each item's act.

    Moved: the Horadric Cube (unless you start with it), the Staff of Kings, the Amulet of
    the Viper (within Act II), Khalim's Eye, Brain and Heart, the Horadric Scroll, the
    Horadric Malus, Lam Esen's Tome and Wirt's Leg, plus the Gidbinn and a Jade Figurine
    when bosses hold items. Khalim's Flail stays with the Council.

    objects: chests, altars and the other quest objects hold them.
    objects_and_bosses: Andariel, Duriel, Blood Raven, the Countess and other named
    monsters can drop them too.

    Needs a goal of Mephisto or later and Open Acts (any choice but none). Your character
    starts with Cain rescued, so Tristram is open from the start, and The Search for Cain
    is not a check."""
    display_name = "Quest Item Shuffle"
    option_off = 0
    option_objects = 1
    option_objects_and_bosses = 2
    default = 0


class StatPoints(Choice):
    """Where attribute points come from.

    pooled: level-ups and quests grant none. Stat Points items, each worth five, are
    placed in the multiworld instead: 35 for Normal Baal (level 36), 62 for Nightmare Baal
    (level 63), 98 for Hell Baal (level 99), and fewer for earlier bosses, as far as the
    locations have room.
    vanilla: five per level-up, as in the unmodded game.

    Pooled points arrive automatically while the companion app is running, as unspent
    points to put where you like. Checked in the game in town; a full run with it has not
    been played.
    """
    display_name = "Stat Points"
    option_vanilla = 0
    option_pooled = 1
    default = 1


class TrapPercentage(Range):
    """EXPERIMENTAL. Share of filler items that are traps.

    Mana Burn empties your mana, Exhaustion your stamina, Brush with Death leaves you on
    one life, Skill Lock withholds unspent skill points for a minute, and Gold Tax takes
    a share of the gold you carry. Traps wait until you are outside town.

    Not yet tested in the game.
    """
    display_name = "Trap Percentage"
    range_start = 0
    range_end = 100
    default = 0


class XPMultiplier(Choice):
    """Multiplies experience from monsters, as on the D2R Randomizer site.

    3x by default, so your levels keep up with the skill points the multiworld sends
    (skills still need their usual character level). Lower it for a slower game.
    """
    display_name = "Experience Multiplier"
    option_1x = 100
    option_1_5x = 150
    option_2x = 200
    option_2_5x = 250
    option_3x = 300
    default = 300

    @classmethod
    def get_option_name(cls, value: int) -> str:
        return f"{value / 100:g}x"

    @classmethod
    def from_any(cls, data: Any) -> "XPMultiplier":
        # Player files made before 0.9.0 hold a whole number from 1 to 3.
        if type(data) is int and 1 <= data <= 3:
            return cls(data * 100)
        return super().from_any(data)

    @classmethod
    def from_text(cls, text: str) -> "XPMultiplier":
        # ... or a range left to chance ("random-range-1-3").
        if text in ("1", "2", "3"):
            return cls(int(text) * 100)
        return super().from_text("random" if text.lower().startswith("random") else text)


class XPActs(OptionSet):
    """The acts where the experience multiplier applies."""
    display_name = "Experience Multiplier Acts"
    valid_keys = ["Act I", "Act II", "Act III", "Act IV", "Act V"]
    default = frozenset(["Act I", "Act II", "Act III", "Act IV", "Act V"])


class XPDifficulties(OptionSet):
    """The difficulties where the experience multiplier applies."""
    display_name = "Experience Multiplier Difficulties"
    valid_keys = ["Normal", "Nightmare", "Hell"]
    default = frozenset(["Normal", "Nightmare", "Hell"])


class OpenActs(Choice):
    """The acts that are open from the start, as with Open Acts on the D2R Randomizer site.
    The app makes your character with those towns' waypoints active, so you load it instead
    of creating one. Duriel and Mephisto still need their quests (and Horadric Keys, when
    those are on); the other acts open as in the base game. Cain starts rescued, so
    Tristram is open, and The Search for Cain is not a check.

    None: the acts open in order, and you create your character yourself.

    Act V cannot start open: opening it marks Terror's End as done, which is a check."""
    display_name = "Open Acts"
    option_none = 0
    option_act_2 = 2
    option_acts_2_to_3 = 3
    option_acts_2_to_4 = 4
    # The option was on or off before 0.9.0.
    alias_false = 0
    alias_off = 0
    alias_no = 0
    alias_true = 3
    alias_on = 3
    alias_yes = 3
    default = 3


class HardcoreStarter(Toggle):
    """With Open Acts: the character the app makes is hardcore, so one death ends it.

    To start over, close the game and the app, delete the character's file from the room's
    save folder and start the app: it makes the character again and your points come back.
    Checks you have found stay found. Take care with DeathLink."""
    display_name = "Hardcore Starter"
    default = 0


class StarterName(FreeText):
    """With Open Acts: the name of the character the app makes. 2 to 15 letters, with at
    most one - or _, not at either end. Empty, or any other text, gives the class name."""
    display_name = "Starter Name"
    default = ""


class NoPrerequisites(Toggle):
    """Skills need no earlier skill in the tree: put points in any you are old enough for."""
    display_name = "No Skill Prerequisites"
    default = 0


class ShuffleAmount(Choice):
    """How much of each class's skill tree is shuffled, in percent. At 50 or 25, every class
    keeps its own tree pages and the rest of its skills stay in their normal spots."""
    display_name = "Shuffle Amount"
    option_25 = 25
    option_50 = 50
    option_100 = 100
    default = 100


class DisableChat(Toggle):
    """Removes the in-game chat box, so /players cannot be used. The room's messages still
    appear: they have a box of their own."""
    display_name = "Disable Chat"
    default = 0


class SeasonalDecorations(Toggle):
    """Adds the seasonal town decorations, when there are any in the month the mod is made.
    The download gets about 50 MB larger. Looks only: the game plays the same."""
    display_name = "Seasonal Decorations"
    default = 0


class TeleportStaff(Toggle):
    """A boss drops a staff with Teleport charges, every time it is killed."""
    display_name = "Teleport Staff"
    default = 0


class TeleportStaffSource(Choice):
    """With the Teleport Staff: the boss that drops it."""
    display_name = "Teleport Staff Dropped By"
    option_corpsefire = 0
    option_griswold = 1
    option_coldworm = 2
    default = 0


class TeleportStaffLevel(Choice):
    """With the Teleport Staff: the character level it needs."""
    display_name = "Teleport Staff Required Level"
    option_1 = 1
    option_6 = 6
    option_12 = 12
    option_18 = 18
    option_24 = 24
    default = 1


class TeleportStaffSpeed(Toggle):
    """With the Teleport Staff: it also has +15% Faster Run/Walk."""
    display_name = "Teleport Staff Speed"
    default = 1


class StartingCube(Toggle):
    """Your character starts with a Horadric Cube. Off, it is in the Halls of the Dead, as
    in the base game."""
    display_name = "Start with Horadric Cube"
    default = 1


class AnyClassItems(Toggle):
    """Every class can equip class-only items, except Assassin claws. Their skill bonuses
    still only count for the class they name."""
    display_name = "Any Class Can Use Class Items"
    default = 0


class ItemStats(Choice):
    """Rerolls the stats on unique items, set items, set bonuses and runewords, from vanilla
    items of the same kind and level. Partly random rerolls about half of each item's stats."""
    display_name = "Item Stats"
    option_vanilla = 0
    option_partly_random = 1
    option_fully_random = 2
    default = 0


class MercenaryAuras(Toggle):
    """Every mercenary has a random Paladin aura, which helps you too."""
    display_name = "Mercenary Auras"
    default = 1


class MonsterShuffle(Toggle):
    """Shuffle which monsters appear in which areas, as on the D2R Randomizer site."""
    display_name = "Monster Shuffle"
    default = 1


class D2RRDeathLink(DeathLink):
    """EXPERIMENTAL. When you die, everyone else with DeathLink dies, and the reverse.

    Sending your own deaths needs nothing unusual. Whether an incoming death can actually
    kill your character is not yet confirmed in the game; if it cannot, it is applied as
    a Brush with Death instead and the client says so.
    """


@dataclass
class D2RROptions(PerGameCommonOptions):
    character_class: CharacterClass
    goal_difficulty: GoalDifficulty
    goal_boss: GoalBoss
    goal_type: GoalType
    goal_check_percentage: GoalCheckPercentage
    skill_points: SkillPoints
    starting_skill_points: StartingSkillPoints
    logic_difficulty: LogicDifficulty
    include_waypoints: IncludeWaypoints
    include_areas: IncludeAreas
    include_level_milestones: IncludeLevelMilestones
    key_items: KeyItems
    stat_points: StatPoints
    trap_percentage: TrapPercentage
    xp_multiplier: XPMultiplier
    monster_shuffle: MonsterShuffle
    open_acts: OpenActs
    death_link: D2RRDeathLink
    include_super_uniques: IncludeSuperUniques
    xp_acts: XPActs
    xp_difficulties: XPDifficulties
    hardcore_starter: HardcoreStarter
    starter_name: StarterName
    no_prerequisites: NoPrerequisites
    shuffle_amount: ShuffleAmount
    disable_chat: DisableChat
    seasonal_decorations: SeasonalDecorations
    teleport_staff: TeleportStaff
    teleport_staff_source: TeleportStaffSource
    teleport_staff_level: TeleportStaffLevel
    teleport_staff_speed: TeleportStaffSpeed
    starting_cube: StartingCube
    any_class_items: AnyClassItems
    item_stats: ItemStats
    mercenary_auras: MercenaryAuras
    quest_item_shuffle: QuestItemShuffle


OPTION_GROUPS = [
    OptionGroup("Goal", [CharacterClass, GoalDifficulty, GoalBoss, GoalType, GoalCheckPercentage]),
    OptionGroup("Skill Points", [SkillPoints, StartingSkillPoints, LogicDifficulty, StatPoints]),
    OptionGroup("Checks", [IncludeWaypoints, IncludeAreas, IncludeLevelMilestones]),
    OptionGroup("Gameplay", [MonsterShuffle, XPMultiplier, XPActs, XPDifficulties, ShuffleAmount, NoPrerequisites,
                             DisableChat, SeasonalDecorations]),
    OptionGroup("Items", [ItemStats, StartingCube, AnyClassItems, TeleportStaff, TeleportStaffSource,
                          TeleportStaffLevel, TeleportStaffSpeed]),
    OptionGroup("Open Acts", [OpenActs, HardcoreStarter, StarterName]),
    OptionGroup("Mercenaries", [MercenaryAuras]),
    OptionGroup("Experimental", [KeyItems, TrapPercentage, D2RRDeathLink, IncludeSuperUniques, QuestItemShuffle]),
]

OPTION_PRESETS = {
    "Quick Sync (Normal Andariel)": {
        "goal_difficulty": "normal",
        "goal_boss": "andariel",
        "starting_skill_points": 2,
    },
    "An Evening (Normal Baal)": {
        "goal_difficulty": "normal",
        "goal_boss": "baal",
    },
    "Full Playthrough (Hell Baal)": {
        "goal_difficulty": "hell",
        "goal_boss": "baal",
        "logic_difficulty": "strict",
    },
}
