"""Standalone tests for the apworld's pure tables and pool sizing.

Runs WITHOUT Archipelago installed, by loading only ids.py (see _load.py). That matters: the failures
these catch (more items than locations, waypoint ranges that skip or double an index,
locations past the goal) all surface inside Archipelago's fill as an opaque generation
error, long after the actual mistake.

    python apworld/dev/test_tables.py
"""

import itertools
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from _load import load_ids  # noqa: E402

ids = load_ids()

GOALS = [(d, act) for d in range(ids.DIFFICULTIES) for act in range(ids.ACTS)]
CHECK_GROUPS = list(itertools.product([False, True], repeat=3))


def locations(goal, groups=(True, True, True), cain=True):
    d, act = goal
    wp, areas, levels = groups
    return ids.active_location_names(d, wp, areas, levels, act, include_search_for_cain=cain)


class TestIdsAreFrozen(unittest.TestCase):
    """Ids are immutable once a multiworld exists. These anchors are what make "append,
    never renumber" enforceable rather than a convention someone remembers."""

    def test_location_group_boundaries_have_not_moved(self):
        base = ids.LOCATION_BASE
        self.assertEqual(ids.quest_location_id(0, 0, 0), base + 0)
        self.assertEqual(ids.waypoint_location_id(0, 0), base + 81)
        self.assertEqual(ids.area_location_id(0, 0), base + 198)
        self.assertEqual(ids.level_location_id(ids.LEVEL_MIN), base + 591)
        self.assertEqual(ids.kill_location_id(0, 0), base + 689)
        self.assertEqual(ids.kill_location_id(2, len(ids.SUPER_UNIQUES) - 1), base + 811)
        self.assertEqual(ids.locations_total(), 812)
        # Kills must stay below the item ids (base + 1000 onwards is the item space).
        self.assertLess(ids.locations_total(), 1000)

    def test_item_ids_have_not_moved(self):
        items = ids.all_item_names()
        base = ids.ITEM_BASE
        self.assertEqual(items["Progressive Skill Point"], base + 2000)
        self.assertEqual(items["Training Fragment"], base + 2001)
        self.assertEqual(items["Stat Points"], base + 2002)
        self.assertEqual(items["Progressive Horadric Key"], base + 2003)
        self.assertEqual(items["Gold"], base + 2004)
        self.assertEqual(items["Mana Burn Trap"], base + 2010)
        self.assertEqual(items["Gold Tax Trap"], base + 2014)
        self.assertEqual(items["El Rune"], base + 2100)
        self.assertEqual(items["Zod Rune"], base + 2132)

    def test_ids_and_names_are_unique(self):
        for table in (ids.all_item_names(), ids.all_location_names()):
            self.assertEqual(len(set(table.values())), len(table))
            self.assertNotIn(None, table.values())
        self.assertEqual(len(ids.all_location_names()), ids.locations_total())

    def test_item_and_location_ids_do_not_overlap(self):
        # Archipelago allows it, but a shared number in a log line is needlessly ambiguous.
        self.assertFalse(set(ids.all_item_names().values()) & set(ids.all_location_names().values()))


class TestSuperUniqueKills(unittest.TestCase):
    def test_kills_follow_the_goal_and_the_option(self):
        off = ids.active_location_names(0, goal_act=1)
        on = ids.active_location_names(0, goal_act=1, include_super_uniques=True)
        kills = [name for name in on if " Kill: " in name]
        self.assertFalse(any(" Kill: " in name for name in off))
        # Acts I and II on Normal only.
        self.assertEqual(len(kills), sum(1 for _, act in ids.SUPER_UNIQUES if act <= 1))
        self.assertIn("Normal Kill: Bishibosh", kills)
        self.assertNotIn("Normal Kill: Sszark the Burning", kills)


class TestSearchForCain(unittest.TestCase):
    """Not a check when acts start open: the game closes it once you leave Act I."""

    def test_only_that_quest_is_left_out_and_on_every_difficulty(self):
        self.assertEqual(ids.QUEST_NAMES[ids.SEARCH_FOR_CAIN[0]][ids.SEARCH_FOR_CAIN[1]], "The Search for Cain")
        for goal in GOALS:
            for groups in CHECK_GROUPS:
                names = locations(goal, groups)
                cain = [n for n in names if n.endswith(": The Search for Cain")]
                self.assertEqual(len(cain), goal[0] + 1)
                self.assertEqual(locations(goal, groups, cain=False), [n for n in names if n not in cain])

    def test_its_ids_stay_put(self):
        base = ids.LOCATION_BASE
        self.assertEqual([ids.quest_location_id(d, *ids.SEARCH_FOR_CAIN) for d in range(ids.DIFFICULTIES)],
                         [base + 3, base + 30, base + 57])
        self.assertEqual(ids.all_location_names()["Hell A1: The Search for Cain"], base + 57)


class TestWaypointsAndAreas(unittest.TestCase):
    def test_act_ranges_cover_every_waypoint_exactly_once(self):
        seen = [i for act in range(ids.ACTS) for i in ids.waypoints_for_act(act)]
        self.assertEqual(seen, list(range(ids.WAYPOINTS)))
        self.assertEqual([ids.waypoint_act(i) for i in (0, 8, 9, 26, 27, 29, 30, 38)],
                         [0, 0, 1, 2, 3, 3, 4, 4])

    def test_act_four_is_the_short_one(self):
        self.assertEqual(len(ids.waypoints_for_act(3)), 3)
        self.assertEqual(ids.QUESTS_PER_ACT[3], 3)

    def test_every_quest_and_waypoint_has_a_name(self):
        self.assertEqual([len(q) for q in ids.QUEST_NAMES], ids.QUESTS_PER_ACT)
        self.assertEqual(len(ids.WAYPOINT_NAMES), ids.WAYPOINTS)

    def test_no_area_a_run_cannot_reach_is_a_location(self):
        # The cow level opens after Baal; the Pandemonium event and the Colossal Summit
        # are endgame. A check there would strand whatever was placed on it.
        self.assertFalse({39, 133, 134, 135, 136, 137} & set(ids.AREA_LEVEL_IDS))
        self.assertEqual(ids.AREAS, 131)
        for label in ("Moo Moo Farm", "Pandemonium Run 1", "ColossalSummit"):
            self.assertNotIn(label, ids.AREA_LABELS)

    def test_areas_are_named_as_the_game_shows_them(self):
        for shown in ("Frigid Highlands", "Halls of Pain", "Kurast Docks", "Chaos Sanctuary",
                      "Tal Rasha's Tomb 7", "Abaddon", "Lut Gholein Sewers Level 1"):
            self.assertIn(shown, ids.AREA_LABELS)
        for internal in ("Rigid Highlands", "Hell1", "Kurast Docktown", "Tristram (38)"):
            self.assertNotIn(internal, ids.AREA_LABELS)

    def test_area_tables_agree(self):
        self.assertEqual(len(ids.AREA_LABELS), ids.AREAS)
        self.assertEqual(len(ids.AREA_ACTS), ids.AREAS)
        self.assertEqual(len(set(ids.AREA_LABELS)), ids.AREAS)
        self.assertTrue(all(0 <= a < ids.ACTS for a in ids.AREA_ACTS))
        for index, level_id in enumerate(ids.AREA_LEVEL_IDS):
            self.assertEqual(ids.area_index_for_level_id(level_id), index)


class TestGoals(unittest.TestCase):
    def test_each_boss_dies_in_the_quest_named_for_it(self):
        names = [ids.QUEST_NAMES[act][ids.GOAL_QUEST_INDEX[act]] for act in range(ids.ACTS)]
        self.assertEqual(names, ["Sisters to the Slaughter", "The Seven Tombs", "The Guardian",
                                 "Terror's End", "Eve of Destruction"])

    def test_the_goal_quest_is_always_a_location(self):
        for d, act in GOALS:
            for groups in CHECK_GROUPS:
                goal = ids.quest_location_name(d, act, ids.GOAL_QUEST_INDEX[act])
                self.assertIn(goal, locations((d, act), groups))

    def test_nothing_past_the_goal_is_a_location(self):
        towns = ids.town_checks()  # never locations (test_no_town_is_a_check)
        for d, act in GOALS:
            names = set(locations((d, act)))
            for later_d in range(ids.DIFFICULTIES):
                for later_act in range(ids.ACTS):
                    past = later_d > d or (later_d == d and later_act > act)
                    quest = ids.quest_location_name(later_d, later_act, 0)
                    self.assertEqual(quest in names, not past, (d, act, later_d, later_act))
                    for wp in ids.waypoints_for_act(later_act):
                        name = ids.waypoint_location_name(later_d, wp)
                        if name not in towns:
                            self.assertEqual(name in names, not past)
            for index in range(ids.AREAS):
                for area_d in range(ids.DIFFICULTIES):
                    past = area_d > d or (area_d == d and ids.area_act(index) > act)
                    name = ids.area_location_name(area_d, index)
                    if name not in towns:
                        self.assertEqual(name in names, not past)

    def test_a_longer_goal_never_has_fewer_locations(self):
        counts = [len(locations(goal)) for goal in GOALS]
        self.assertEqual(counts, sorted(counts))
        self.assertEqual(len(set(counts)), len(counts))

    def test_no_town_is_a_check(self):
        towns = ids.town_checks()
        # Five towns, waypoint and area, on each of the three difficulties.
        self.assertEqual(len(towns), 5 * 2 * ids.DIFFICULTIES)
        self.assertIn("Normal WP: Rogue Encampment", towns)
        self.assertIn("Hell Area: Harrogath", towns)
        for goal in GOALS:
            names = set(locations(goal))
            self.assertFalse(towns & names)
            self.assertFalse(any(n.endswith(": " + town) for n in names for town in ids.TOWNS))
        # Their ids stay reserved: the full table still names them.
        self.assertTrue(towns <= set(ids.all_location_names()))
        # The rest of an act's waypoints are still checks.
        self.assertIn("Nightmare WP: Cold Plains", locations((1, 0)))

    def test_check_groups_switch_off_independently(self):
        for goal in GOALS:
            full = set(locations(goal))
            for groups in CHECK_GROUPS:
                names = locations(goal, groups)
                self.assertEqual(len(names), len(set(names)))
                self.assertTrue(set(names) <= full)
                wp, areas, levels = groups
                self.assertEqual(any(" WP: " in n for n in names), wp)
                self.assertEqual(any(" Area: " in n for n in names), areas)
                self.assertEqual(any(n.startswith("Level ") for n in names), levels)

    def test_level_caps_rise_through_the_game(self):
        flat = [cap for row in ids.LEVEL_CAPS for cap in row]
        self.assertEqual(flat, sorted(flat))
        self.assertEqual(len(set(flat)), len(flat))

    def test_point_levels_rise_through_the_game(self):
        flat = [level for row in ids.POINT_LEVELS for level in row]
        self.assertEqual(flat, sorted(set(flat)))
        self.assertLessEqual(flat[-1], ids.LEVEL_MAX)

    def test_the_point_pools_match_an_unmodded_character_at_the_goal(self):
        baal = [(ids.goal_skill_points(d), ids.goal_stat_bundles(d)) for d in range(ids.DIFFICULTIES)]
        self.assertEqual(baal, [(39, 35), (70, 62), (110, 98)])
        self.assertEqual(ids.goal_skill_points(0, 0), 11)   # level 11: ten level-ups and the Den of Evil
        self.assertEqual(ids.goal_skill_points(1, 0), 47)   # level 43: 42, Normal's 4 and the Den again

    def test_a_default_slot_holds_both_pools_with_little_left_over(self):
        for d in range(ids.DIFFICULTIES):
            # Open Acts, the default, so without The Search for Cain.
            count = len(locations((d, ids.BAAL_ACT), (True, False, True), cain=False))
            pool = ids.resolve_pool(count, skill_points=ids.goal_skill_points(d), starting_skill_points=1,
                                    stat_bundles=ids.goal_stat_bundles(d))
            self.assertEqual(pool["skill_points"], ids.goal_skill_points(d))
            self.assertEqual(pool["stat_bundles"], ids.goal_stat_bundles(d))
            self.assertLess(pool["gold"], count * 0.3)

    def test_every_active_level_sits_in_an_act_the_goal_reaches(self):
        for d, act in GOALS:
            for clvl in range(ids.LEVEL_MIN, ids.LEVEL_MAX + 1):
                home = ids.level_milestone_region(clvl, d, act)
                if clvl > ids.level_cap(d, act):
                    self.assertIsNone(home)
                    continue
                self.assertIsNotNone(home, (d, act, clvl))
                self.assertLess(home[1], ids.acts_in(home[0], d, act))


class TestGates(unittest.TestCase):
    def test_gated_locations_are_the_ones_behind_a_cube_recipe(self):
        gated = {ids.QUEST_NAMES[act][i]: ids.quest_gate(act, i)
                 for act in range(ids.ACTS) for i in range(ids.QUESTS_PER_ACT[act])
                 if ids.quest_gate(act, i)}
        self.assertEqual(gated, {
            "The Horadric Staff": ids.TAL_RASHA, "The Seven Tombs": ids.TAL_RASHA,
            "Khalim's Will": ids.DURANCE, "The Guardian": ids.DURANCE,
        })
        self.assertEqual({ids.WAYPOINT_NAMES[i] for i in range(ids.WAYPOINTS) if ids.waypoint_gate(i)},
                         {"Durance of Hate Level 2"})
        self.assertEqual({ids.AREA_LABELS[i]: ids.area_gate(i) for i in range(ids.AREAS) if ids.area_gate(i)}, {
            "Duriel's Lair": ids.TAL_RASHA,
            "Durance of Hate Level 1": ids.DURANCE,
            "Durance of Hate Level 2": ids.DURANCE,
            "Durance of Hate Level 3": ids.DURANCE,
        })

    def test_gated_areas_and_quests_sit_in_the_right_act(self):
        for i in range(ids.AREAS):
            if ids.area_gate(i):
                self.assertEqual(ids.area_act(i), 1 if ids.area_gate(i) == ids.TAL_RASHA else 2)

    def test_a_goal_only_carries_the_keys_it_needs(self):
        self.assertEqual(ids.keys_in_pool(False, 2, 4), 0)
        self.assertEqual(ids.keys_in_pool(True, 0, 0), 0)   # Andariel: no locked recipe in reach
        self.assertEqual(ids.keys_in_pool(True, 0, 1), 2)   # Duriel: the staff
        self.assertEqual(ids.keys_in_pool(True, 0, 2), 5)   # Mephisto: the staff, then the flail
        self.assertEqual(ids.keys_in_pool(True, 0, 4), 5)
        self.assertEqual(ids.keys_in_pool(True, 1, 0), 5)   # all of Normal came first


class TestPoolSizing(unittest.TestCase):
    REQUESTS = [
        dict(skill_points=sp, starting_skill_points=start, keys=keys, stat_bundles=stats,
             trap_percentage=traps)
        for sp in (20, 110, 600)
        for start in (0, 5)
        for keys in (0, 2, 5)
        for stats in (0, 35, 98)
        for traps in (0, 10, 100)
    ]

    def sizes(self):
        return sorted({len(locations(goal, groups, cain)) for goal in GOALS for groups in CHECK_GROUPS
                       for cain in (True, False)} | {1, 2, 3})

    def test_the_pool_always_fills_the_locations_exactly(self):
        for count in self.sizes():
            for request in self.REQUESTS:
                pool = ids.resolve_pool(count, **request)
                placed = (pool["keys"] + pool["placed_skill_points"] + pool["stat_bundles"]
                          + pool["traps"] + pool["gold"] + pool["fragments"])
                self.assertEqual(placed, count, (count, request, pool))
                self.assertTrue(all(v >= 0 for v in pool.values()), (count, request, pool))

    def test_there_is_always_at_least_one_skill_point(self):
        for count in self.sizes():
            for request in self.REQUESTS:
                self.assertGreaterEqual(ids.resolve_pool(count, **request)["skill_points"], 1)

    def test_skill_points_never_exceed_what_a_character_can_spend(self):
        pool = ids.resolve_pool(5000, skill_points=600)
        self.assertEqual(pool["skill_points"], ids.MAX_SKILL_POINTS)

    def test_progression_stays_under_the_density_cap(self):
        for count in self.sizes():
            if count < 10:
                continue  # with a handful of locations the one guaranteed point dominates
            for request in self.REQUESTS:
                pool = ids.resolve_pool(count, **request)
                progression = pool["keys"] + pool["placed_skill_points"] + pool["logic_stat_bundles"]
                self.assertLessEqual(pool["logic_stat_bundles"], pool["stat_bundles"])
                self.assertLessEqual(progression, max(pool["keys"] + 1, int(count * ids.PROGRESSION_DENSITY_CAP)),
                                     (count, request, pool))

    def test_keys_are_never_trimmed_when_they_fit(self):
        for count in self.sizes():
            for keys in (2, 5):
                pool = ids.resolve_pool(count, skill_points=110, keys=keys)
                self.assertEqual(pool["keys"], min(keys, count - 1))

    def test_starting_points_come_out_of_the_total(self):
        pool = ids.resolve_pool(400, skill_points=110, starting_skill_points=5)
        self.assertEqual(pool["skill_points"], 110)
        self.assertEqual(pool["placed_skill_points"], 105)
        self.assertEqual(pool["starting_skill_points"], 5)

    def test_a_default_request_fits_every_baal_goal(self):
        for d in range(ids.DIFFICULTIES):
            pool = ids.resolve_pool(len(locations((d, ids.BAAL_ACT))), skill_points=110, starting_skill_points=1)
            self.assertEqual(pool["skill_points"], 110)

    def test_the_trap_percentage_splits_the_filler(self):
        pool = ids.resolve_pool(300, skill_points=100, trap_percentage=10)
        filler = 300 - 100
        self.assertEqual(pool["traps"], filler * 10 // 100)
        self.assertEqual(pool["gold"] + pool["fragments"], filler - pool["traps"])
        self.assertEqual(pool["fragments"], 0, "Training Fragments are no longer placed; filler is Gold")
        everything = ids.resolve_pool(300, skill_points=100, trap_percentage=100)
        self.assertEqual((everything["traps"], everything["gold"], everything["fragments"]), (filler, 0, 0))

    def test_no_runes_are_placed(self):
        self.assertNotIn("runes", ids.resolve_pool(300, skill_points=100, trap_percentage=10))

    def test_the_reserved_rune_ids_stay_put(self):
        # Never placed, but their ids are part of the contract with the client.
        self.assertEqual(len(ids.RUNE_NAMES), 33)
        self.assertEqual(ids.rune_item_id(0), ids.RUNE_ID_BASE)
        self.assertEqual(ids.rune_item_id(32), ids.RUNE_ID_BASE + 32)


if __name__ == "__main__":
    unittest.main(verbosity=1)
