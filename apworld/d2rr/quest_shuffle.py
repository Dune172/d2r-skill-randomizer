"""The quest-item shuffle's fill, for the world: a port of the site's
src/lib/randomizer/open-acts/fill.ts (sweep, rollShape, attempt, interesting, beatable).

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


def cain_rescued(open_acts: Iterable[int]) -> bool:
    """The site's cainRescued: starters with Act II open begin with Cain rescued, so the
    Cairn Stones open Tristram by themselves and the Scroll of Inifuss does nothing."""
    return 2 in open_acts


def gate_of(loc: Location, open_acts: Iterable[int], pool: int) -> str:
    """The site's gateOf: the gate that applies in this pool version."""
    gate = loc[_GATE]
    if gate == "palace":
        return "palace" if pool >= 3 else "none"
    if gate == "tristram":
        return "none" if pool >= 3 and cain_rescued(open_acts) else "tristram"
    return gate


def key_items(pool: int, start_with_cube: bool, open_acts: Iterable[int]) -> list[str]:
    return [code for code, row in ITEMS.items()
            if row[_I_SINCE] <= pool and row[_I_KEY] and not (start_with_cube and code == "box")
            and not (code == "bks" and pool >= 3)]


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
    if gate == "palace":
        return "vip" in owned
    return "box" in owned and "msf" in owned and (pool < 2 or "vip" in owned)


def goal_reached(owned: set) -> bool:
    return {"box", "qhr", "qey", "qbr"} <= owned


def can_reach(loc: Location, owned: set, open_acts: list[int], pool: int) -> bool:
    if not gate_open(gate_of(loc, open_acts, pool), owned, pool):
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

    def keys(self) -> list[str]:
        return key_items(self.pool, self.start_with_cube, self.open_acts)

    def gate(self, loc: Location) -> str:
        return gate_of(loc, self.open_acts, self.pool)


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


RELICS = ("qhr", "qey", "qbr")
# The site's SHAPE_ODDS and TRIES_PER_SHAPE.
_ODDS_PALACE, _ODDS_PALACE_STAFF, _ODDS_DURIEL = 0.6, 0.75, 0.6
TRIES_PER_SHAPE = 50


def _roll_shape(rng: Random, s: Settings) -> list[tuple[str, str]]:
    """The site's rollShape (pool version 3): each gated place rolls whether it holds an item
    you need. With Act III open the Cube is never gated: the Travincal Council gives one to a
    player without it. Tristram is open from the start or holds nothing needed."""
    gates = {s.gate(loc) for loc in active_locations(s.pool, s.bosses)}
    parts = ["msf"] if s.start_with_cube or 3 in s.open_acts else ["msf", "box"]
    left = {*parts, *RELICS}
    shape: list[tuple[str, str]] = []

    def put(gate: str, choices: Iterable[str]) -> None:
        code = rng.choice([c for c in choices if c in left])
        left.remove(code)
        shape.append((gate, code))

    if "palace" in gates and rng.random() < _ODDS_PALACE:
        staff = any(p in left for p in parts) and rng.random() < _ODDS_PALACE_STAFF
        put("palace", parts if staff else RELICS)
    if "duriel" in gates and rng.random() < _ODDS_DURIEL:
        put("duriel", RELICS)
    return shape


def _attempt(rng: Random, s: Settings, shape: Optional[list[tuple[str, str]]] = None) -> Optional[dict]:
    """`shape` is given from pool version 3 on; without it the older forced chain applies."""
    locs = active_locations(s.pool, s.bosses)
    keys = s.keys()
    rng.shuffle(keys)
    placed: dict = {}
    if scroll_pinned(s):
        placed["inifuss-tree"] = "bks"
        keys = [k for k in keys if k != "bks"]

    # With bosses, the two-step chain the site builds: a Horadric Staff part behind
    # Tristram and a Khalim organ on Duriel.
    if shape is not None:
        for gate, code in shape:
            spots = [loc for loc in locs if s.gate(loc) == gate and loc[_ID] not in placed and can_host(loc, code)]
            if not spots:
                return None
            placed[rng.choice(spots)[_ID]] = code
            keys.remove(code)
    elif s.bosses:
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
        candidates = [loc for loc in locs if loc[_ID] in reach and loc[_ID] not in placed and can_host(loc, code)
                      and (shape is None or s.gate(loc) == "none")]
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
    keys = s.keys()
    if s.pool >= 3:
        return _interesting_v3(where, keys, s)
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


def _interesting_v3(where: dict, keys: list[str], s: Settings) -> bool:
    """The site's interestingV3: enough of the items that can move did, the Staff isn't simply
    assembled in Act II (a part behind the Palace counts as moved and hidden), and an Act III
    that starts open holds something you need."""
    movable = [k for k in keys if ITEMS[k][_I_ONLY_ACT] is None]
    moved = sum(1 for k in movable
                if where[k][_ACT] != ITEMS[k][_I_VANILLA_ACT] or s.gate(where[k]) != "none")
    if moved < min(3, len(movable) - 1):
        return False
    if 3 in s.open_acts and not any(where[k][_ACT] == 3 for k in keys):
        return False

    def plain(code: str) -> bool:
        return where[code][_ACT] == 2 and s.gate(where[code]) == "none"

    return not (plain("msf") and (s.start_with_cube or plain("box")))


def tristram_safe(placed: dict, s: Settings) -> bool:
    """The site's tristramSafe: from pool 3 on, no needed item in a Tristram that can shut."""
    return s.pool < 3 or not any(s.gate(loc) == "tristram" and placed.get(loc[_ID]) in s.keys()
                                 for loc in active_locations(s.pool, s.bosses))


def beatable(placed: dict, s: Settings) -> bool:
    if not tristram_safe(placed, s):
        return False
    owned, _ = sweep(active_locations(s.pool, s.bosses), placed, s.start(), s)
    return (gate_open("duriel", owned, s.pool) and goal_reached(owned)
            and all(k in owned for k in s.keys()))


def shuffle(rng: Random, s: Settings) -> dict:
    """A beatable, interesting placement: spot id -> item code."""
    shape = None
    for tries in range(MAX_TRIES):
        if s.pool >= 3 and tries % TRIES_PER_SHAPE == 0:
            shape = _roll_shape(rng, s)
        placed = _attempt(rng, s, shape)
        if placed is not None and beatable(placed, s) and interesting(placed, s):
            return placed
    raise RuntimeError("D2R Randomizer: no quest-item placement found")


def open_acts_for(open_through: int) -> list[int]:
    """The site's actLadder: Acts II..N for the Open Acts option's value (0 = none)."""
    return [act for act in (2, 3, 4, 5) if act <= open_through]
