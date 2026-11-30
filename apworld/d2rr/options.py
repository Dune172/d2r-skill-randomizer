"""Player options for D2R Randomizer."""

from dataclasses import dataclass

from Options import Choice, DeathLink, NamedRange, OptionGroup, PerGameCommonOptions, Range, Toggle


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


class XPMultiplier(Range):
    """Multiplies experience from monsters, as on the D2R Randomizer site.

    3x by default, so your levels keep up with the skill points the multiworld sends
    (skills still need their usual character level). Lower it for a slower game.
    """
    display_name = "Experience Multiplier"
    range_start = 1
    range_end = 3
    default = 3


class OpenActs(Toggle):
    """Acts II and III are open from the start, as with Open Acts on the D2R Randomizer
    site. The app makes your character with Lut Gholein's and Kurast Docks' waypoints
    active, so you load it instead of creating one. Duriel and Mephisto still need their
    quests (and Horadric Keys, when those are on); Acts IV and V open as in the base game.

    Off: the acts open in order, and you create your character yourself."""
    display_name = "Open Acts"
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


OPTION_GROUPS = [
    OptionGroup("Goal", [CharacterClass, GoalDifficulty, GoalBoss, GoalType, GoalCheckPercentage]),
    OptionGroup("Skill Points", [SkillPoints, StartingSkillPoints, LogicDifficulty, StatPoints]),
    OptionGroup("Checks", [IncludeWaypoints, IncludeAreas, IncludeLevelMilestones]),
    OptionGroup("The Mod", [OpenActs, XPMultiplier, MonsterShuffle]),
    OptionGroup("Experimental", [KeyItems, TrapPercentage, D2RRDeathLink, IncludeSuperUniques]),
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
