"""The quest-item shuffle's fill, for the world: a port of the site's
src/lib/randomizer/open-acts/fill.ts (sweep, attempt, interesting, beatable).

The world chooses where the quest items go, so its logic knows the spots, and sends the
placement to the site in mod_options; the site checks it against the same pool and
applies it. The tables come from quest_shuffle_tables.py, generated from the site's
pool.ts. Nothing here imports Archipelago, so apworld/dev can run it without one.

Placements need not match what the site's own fill would pick for a seed: the site only
requires them to be valid and beatable (scripts/verify-ap-quest-shuffle.mjs checks
thousands of them with the site's code).
"""

from random import Random
from typing import Iterable, Optional

from .quest_shuffle_tables import CAN_HOST, ITEMS, LATEST_POOL, LOCATIONS

MAX_TRIES = 500

# LOCATIONS row fields
_ID, _NAME, _KIND, _ACT, _GATE, _SINCE, _WITH_BOSSES = range(7)
# ITEMS row fields
_I_NAME, _I_KEY, _I_VANILLA_ACT, _I_SINCE, _I_ONLY_ACT, _I_BOSS_ONLY = range(6)

Location = tuple


def item_name(code: str) -> str:
    return ITEMS[code][_I_NAME]


def location(spot: str) -> Location:
    return next(row for row in LOCATIONS if row[_ID] == spot)


def spot_act(spot: str) -> int:
    return location(spot)[_ACT]


def spot_gate(spot: str) -> str:
    return location(spot)[_GATE]


def spot_kind(spot: str) -> str:
    return location(spot)[_KIND]


def spot_name(spot: str) -> str:
    return location(spot)[_NAME]


def key_items(pool: int, start_with_cube: bool) -> list[str]:
    return [code for code, row in ITEMS.items()
            if row[_I_SINCE] <= pool and row[_I_KEY] and not (start_with_cube and code == "box")]


def filler_items(pool: int, bosses: bool) -> list[str]:
    return [code for code, row in ITEMS.items()
            if row[_I_SINCE] <= pool and not row[_I_KEY] and (not row[_I_BOSS_ONLY] or bosses)]


def active_locations(pool: int, bosses: bool) -> list[Location]:
    return [row for row in LOCATIONS
            if row[_SINCE] <= pool
            and (bosses if row[_KIND] == "boss" else (not row[_WITH_BOSSES] or bosses))]


def gate_open(gate: str, owned: set, pool: int) -> bool:
    if gate == "none":
        return True
    if gate == "tristram":
        return "bks" in owned
    return "box" in owned and "msf" in owned and (pool < 2 or "vip" in owned)


def goal_reached(owned: set) -> bool:
    return {"box", "qhr", "qey", "qbr"} <= owned


def can_reach(loc: Location, owned: set, open_acts: list[int], pool: int) -> bool:
    if not gate_open(loc[_GATE], owned, pool):
        return False
    return loc[_ACT] != 3 or 3 in open_acts or gate_open("duriel", owned, pool)


def can_host(loc: Location, code: str) -> bool:
    return code in CAN_HOST[loc[_ID]]


class Settings:
    def __init__(self, start_with_cube: bool, bosses: bool, open_acts: list[int], pool: int = LATEST_POOL):
        self.start_with_cube = start_with_cube
        self.bosses = bosses
        self.open_acts = list(open_acts)
        self.pool = pool

    def start(self) -> list[str]:
        return ["box"] if self.start_with_cube else []


def sweep(locs: list[Location], placed: dict, start: Iterable[str], s: Settings) -> tuple[set, list[list[str]]]:
    owned = set(start)
    visited: set = set()
    spheres: list[list[str]] = []
    while True:
        sphere = [loc[_ID] for loc in locs if loc[_ID] not in visited and can_reach(loc, owned, s.open_acts, s.pool)]
        if not sphere:
            break
        visited.update(sphere)
        spheres.append(sphere)
        for spot in sphere:
            if spot in placed:
                owned.add(placed[spot])
    return owned, spheres


def scroll_pinned(s: Settings) -> bool:
    """The site's scrollPinned: with every act closed (pool 2 on), the Scroll of Inifuss
    stays on its tree, since a closed Cain quest makes the game refuse it elsewhere. The
    world never fills that case (the option needs Open Acts), but it fills like the site."""
    return s.pool >= 2 and 2 not in s.open_acts


def _attempt(rng: Random, s: Settings) -> Optional[dict]:
    locs = active_locations(s.pool, s.bosses)
    keys = key_items(s.pool, s.start_with_cube)
    rng.shuffle(keys)
    placed: dict = {}
    if scroll_pinned(s):
        placed["inifuss-tree"] = "bks"
        keys = [k for k in keys if k != "bks"]

    # With bosses, the two-step chain the site builds: a Horadric Staff part behind
    # Tristram and a Khalim organ on Duriel.
    if s.bosses:
        staff_part = rng.choice([k for k in keys if k in ("msf", "box")])
        tristram = [loc for loc in locs if loc[_GATE] == "tristram" and can_host(loc, staff_part)]
        organ = rng.choice([k for k in keys if k in ("qhr", "qey", "qbr")])
        placed[rng.choice(tristram)[_ID]] = staff_part
        placed["duriel"] = organ
        keys = [k for k in keys if k not in (staff_part, organ)]

    # Keys held to one act go first, while that act still has room.
    keys = [k for k in keys if ITEMS[k][_I_ONLY_ACT] is not None] + [k for k in keys if ITEMS[k][_I_ONLY_ACT] is None]

    # Assumed fill: each key where it is reachable holding every key not yet placed.
    for i, code in enumerate(keys):
        _, spheres = sweep(locs, placed, s.start() + keys[i + 1:], s)
        reach = {spot for sphere in spheres for spot in sphere}
        candidates = [loc for loc in locs if loc[_ID] in reach and loc[_ID] not in placed and can_host(loc, code)]
        if not candidates:
            return None
        placed[rng.choice(candidates)[_ID]] = code

    fillers = filler_items(s.pool, s.bosses)
    rng.shuffle(fillers)
    for code in fillers:
        candidates = [loc for loc in locs if loc[_ID] not in placed and can_host(loc, code)]
        if not candidates:
            return None
        placed[rng.choice(candidates)[_ID]] = code
    return placed


def interesting(placed: dict, s: Settings) -> bool:
    locs = {loc[_ID]: loc for loc in active_locations(s.pool, s.bosses)}
    where = {code: locs[spot] for spot, code in placed.items()}
    keys = key_items(s.pool, s.start_with_cube)
    moved = sum(1 for k in keys if where[k][_ACT] != ITEMS[k][_I_VANILLA_ACT])
    if moved < min(4, len(keys) - 1):
        return False
    if not any(where[k][_GATE] != "none" for k in keys):
        return False
    staff_in_act_2 = where["msf"][_ACT] == 2
    if (staff_in_act_2 if s.start_with_cube else staff_in_act_2 and where["box"][_ACT] == 2):
        return False
    if s.bosses:
        _, spheres = sweep(list(locs.values()), placed, s.start(), s)
        deepest = max((n for n, sphere in enumerate(spheres)
                       if any(spot in placed and ITEMS[placed[spot]][_I_KEY] for spot in sphere)), default=-1)
        if deepest < 2:
            return False
    return True


def beatable(placed: dict, s: Settings) -> bool:
    owned, _ = sweep(active_locations(s.pool, s.bosses), placed, s.start(), s)
    return (gate_open("duriel", owned, s.pool) and goal_reached(owned)
            and all(k in owned for k in key_items(s.pool, s.start_with_cube)))


def shuffle(rng: Random, s: Settings) -> dict:
    """A beatable, interesting placement: spot id -> item code."""
    for _ in range(MAX_TRIES):
        placed = _attempt(rng, s)
        if placed is not None and beatable(placed, s) and interesting(placed, s):
            return placed
    raise RuntimeError("D2R Randomizer: no quest-item placement found")


def open_acts_for(open_through: int) -> list[int]:
    """The site's actLadder: Acts II..N for the Open Acts option's value (0 = none)."""
    return [act for act in (2, 3, 4, 5) if act <= open_through]
