"""Access rules.

Two things gate progress. Skill and stat points: logic expects a growing share of each
pool before each later act, because a character without them cannot be expected to clear
it. And, when the slot uses them, Horadric Keys: the game itself refuses to open
Duriel's and Mephisto's lairs until the Cube will assemble the staff and the flail.

Training Fragments are filler: logic never counts their bonus points.
"""

from typing import TYPE_CHECKING, Callable

from BaseClasses import CollectionState

from . import ids

if TYPE_CHECKING:
    from . import D2RRWorld


# The share of each point pool logic expects a character to hold on reaching the
# goal boss. Requirements rise evenly, act by act, from nothing in Act I to this.
#
# Kept well under the whole pool, so the acts before a gate always hold more points than
# the gate asks for and the fill is never squeezed.
GOAL_SHARE = {
    0: 0.40,   # relaxed
    1: 0.50,   # standard
    2: 0.60,   # strict
}

# What rooms made before 0.8.0 used, so a tracker can rebuild their logic.
OLD_GOAL_SHARE = {0: 0.25, 1: 0.40, 2: 0.55}


def skill_points_needed(world: "D2RRWorld", difficulty: int, act: int) -> int:
    """Skill points logic expects before entering this act of this difficulty."""
    return _share_by(world, difficulty, act, world.pool["skill_points"])


def stat_bundles_needed(world: "D2RRWorld", difficulty: int, act: int) -> int:
    """Stat Points items logic expects before entering this act of this difficulty.

    A share of the whole pool, unless the density limit left fewer than 70% of the bundles
    as progression. Then the pool counts as that much smaller, so every gate still asks for
    well under what logic can see.
    """
    if not world.stat_logic:
        return 0
    pool = min(world.pool["stat_bundles"], world.pool["logic_stat_bundles"] * 10 // 7)
    return _share_by(world, difficulty, act, pool)


def _share_by(world: "D2RRWorld", difficulty: int, act: int, pool: int) -> int:
    stage = difficulty * ids.ACTS + act
    stages = world.goal_difficulty * ids.ACTS + world.goal_act + 1
    shares = GOAL_SHARE if world.stat_logic else OLD_GOAL_SHARE
    share = shares[world.options.logic_difficulty.value]
    return int(share * pool * stage / stages)


def boss_event_name(act: int, difficulty: int) -> str:
    """Event item marking an act boss's death.

    An EVENT rather than a reachability check. Gating a difficulty on
    `state.can_reach_location(previous Baal)` makes Archipelago re-evaluate reachability
    inside an entrance rule on every sweep; measured, that made a Hell slot with a large
    pool take minutes. `state.has()` on a locked event is a dictionary lookup.
    """
    return f"{ids.GOAL_BOSSES[act]} Defeated ({ids.DIFFICULTY_NAMES[difficulty]})"


def can_enter_act(world: "D2RRWorld", difficulty: int, act: int) -> Callable[[CollectionState], bool]:
    """Rule on the entrance into an act."""
    skills = skill_points_needed(world, difficulty, act)
    stats = stat_bundles_needed(world, difficulty, act)
    previous_baal = boss_event_name(ids.BAAL_ACT, difficulty - 1) if difficulty > 0 and act == 0 else None
    player = world.player

    def rule(state: CollectionState) -> bool:
        if previous_baal is not None and not state.has(previous_baal, player):
            return False
        return (state.has(ids.SKILL_POINT_ITEM, player, skills)
                and state.has(ids.STAT_POINTS_ITEM, player, stats))

    return rule


def can_open_gate(world: "D2RRWorld", gate: str) -> Callable[[CollectionState], bool]:
    """Rule on the entrance into Tal Rasha's Chamber or the Durance of Hate."""
    if not world.options.key_items:
        return lambda state: True
    need = ids.KEYS_FOR_HORADRIC_STAFF if gate == ids.TAL_RASHA else ids.KEYS_FOR_KHALIMS_WILL
    player = world.player
    return lambda state: state.has(ids.HORADRIC_KEY_ITEM, player, need)


COW_KING_EVENT = "Cow King Defeated ({})"


def cow_king_event_name(difficulty: int) -> str:
    return COW_KING_EVENT.format(ids.DIFFICULTY_NAMES[difficulty])


def set_completion(world: "D2RRWorld") -> None:
    """When the slot is done, by goal type."""
    goal_type = world.options.goal_type
    player = world.player
    difficulty = world.goal_difficulty
    if goal_type.value == goal_type.option_all_bosses:
        events = [boss_event_name(act, difficulty) for act in range(ids.ACTS)]
        world.multiworld.completion_condition[player] = lambda state: state.has_all(events, player)
    elif goal_type.value == goal_type.option_cow_king:
        event = cow_king_event_name(difficulty)
        world.multiworld.completion_condition[player] = lambda state: state.has(event, player)
    elif goal_type.value == goal_type.option_check_percentage:
        # The world cannot count its own checks in logic. The client reports the goal once
        # enough are found; for the fill it is enough that the last act is reachable, since
        # every location must be reachable anyway.
        goal_region = world.goal_region_name()
        world.multiworld.completion_condition[player] = lambda state: state.can_reach(goal_region, "Region", player)
    else:
        goal_event = boss_event_name(world.goal_act, difficulty)
        world.multiworld.completion_condition[player] = lambda state: state.has(goal_event, player)
