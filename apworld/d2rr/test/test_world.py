import unittest

from BaseClasses import CollectionState, ItemClassification

from .. import D2RRItem, ids, quest_shuffle, rules
from ..options import OpenActs, XPMultiplier
from . import D2RRTestBase

EVERYTHING = {"key_items": True, "stat_points": "pooled", "trap_percentage": 15}


class TestDefaults(D2RRTestBase):
    def test_pool_fills_the_locations_exactly(self) -> None:
        unfilled = [loc for loc in self.multiworld.get_locations(self.player) if loc.address is not None]
        self.assertEqual(len(self.multiworld.itempool), len(unfilled))

    def test_goal_is_out_of_reach_until_the_points_are_found(self) -> None:
        self.assertBeatable(False)
        self.collect_all_but([])
        self.assertBeatable(True)


class TestSkillPointGates(D2RRTestBase):
    options = {"goal_boss": "baal", "skill_points": 100, "starting_skill_points": 0, "logic_difficulty": "strict"}

    def test_each_act_asks_for_more_points_than_the_last(self) -> None:
        needs = [rules.skill_points_needed(self.world, 0, act) for act in range(ids.ACTS)]
        self.assertEqual(needs[0], 0)
        self.assertEqual(needs, sorted(needs))
        self.assertGreater(needs[-1], needs[1])
        self.assertLess(needs[-1], self.world.pool["skill_points"])

    def test_act_two_waits_for_its_points(self) -> None:
        need = rules.skill_points_needed(self.world, 0, 1)
        self.assertGreater(need, 0)
        location = ids.quest_location_name(0, 1, 0)  # Radament's Lair
        self.assertFalse(self.can_reach_location(location))
        points = self.get_items_by_name(ids.SKILL_POINT_ITEM)
        self.collect(points[:need - 1])
        self.assertFalse(self.can_reach_location(location))
        self.collect(points[need - 1:need])
        self.assertTrue(self.can_reach_location(location))


class TestKeyGates(D2RRTestBase):
    options = {"key_items": True, "goal_boss": "baal"}

    def test_five_keys_are_in_the_pool(self) -> None:
        self.assertEqual(len(self.get_items_by_name(ids.HORADRIC_KEY_ITEM)), ids.KEYS_FOR_KHALIMS_WILL)

    def test_duriel_needs_two_keys_and_mephisto_five(self) -> None:
        duriel = ids.quest_location_name(0, 1, 5)
        mephisto = ids.quest_location_name(0, 2, 5)
        travincal = ids.quest_location_name(0, 2, 4)  # The Blackened Temple: before the Durance
        keys = self.get_items_by_name(ids.HORADRIC_KEY_ITEM)
        self.collect(self.get_items_by_name([ids.SKILL_POINT_ITEM, ids.STAT_POINTS_ITEM]))

        self.assertFalse(self.can_reach_location(duriel))
        self.collect(keys[:1])
        self.assertFalse(self.can_reach_location(duriel))
        self.collect(keys[1:2])
        self.assertTrue(self.can_reach_location(duriel))
        self.assertTrue(self.can_reach_location(travincal))
        self.assertFalse(self.can_reach_location(mephisto))
        self.collect(keys[2:4])
        self.assertFalse(self.can_reach_location(mephisto))
        self.collect(keys[4:])
        self.assertTrue(self.can_reach_location(mephisto))

    def test_act_four_is_behind_the_durance(self) -> None:
        self.assertAccessDependency(
            [ids.quest_location_name(0, 3, 0)], [[ids.HORADRIC_KEY_ITEM]], only_check_listed=True)


class TestShortGoalCarriesOnlyTheKeysItNeeds(D2RRTestBase):
    options = {"key_items": True, "goal_boss": "duriel"}

    def test_two_keys(self) -> None:
        self.assertEqual(len(self.get_items_by_name(ids.HORADRIC_KEY_ITEM)), ids.KEYS_FOR_HORADRIC_STAFF)


class TestAndarielGoal(D2RRTestBase):
    options = {"goal_boss": "andariel", **EVERYTHING}

    def test_nothing_past_act_one(self) -> None:
        for location in self.multiworld.get_locations(self.player):
            self.assertNotIn(" A2: ", location.name)
        self.assertEqual(self.get_items_by_name(ids.HORADRIC_KEY_ITEM), [])


class TestQuestsOnlyWithEverything(D2RRTestBase):
    options = {"include_waypoints": False, "include_areas": False, "include_level_milestones": False,
               "skill_points": 600, **EVERYTHING}


class TestHellEverything(D2RRTestBase):
    options = {"goal_difficulty": "hell", "skill_points": 600, "logic_difficulty": "strict", **EVERYTHING}


class TestNightmareDiablo(D2RRTestBase):
    options = {"goal_difficulty": "nightmare", "goal_boss": "diablo", "starting_skill_points": 5}

    def test_normal_is_played_in_full_first(self) -> None:
        names = {location.name for location in self.multiworld.get_locations(self.player)}
        self.assertIn(rules.boss_event_name(ids.BAAL_ACT, 0), names)
        self.assertIn(rules.boss_event_name(3, 1), names)
        self.assertNotIn(ids.quest_location_name(1, 4, 0), names)


class TestOpenActs(D2RRTestBase):
    """Open Acts (the default): Act III is entered from Act I, so it needs no keys."""
    options = {"key_items": True, "goal_boss": "baal", "open_acts": True}

    def test_act_three_does_not_wait_for_duriel(self) -> None:
        travincal = ids.quest_location_name(0, 2, 4)  # The Blackened Temple
        duriel = ids.quest_location_name(0, 1, 5)
        mephisto = ids.quest_location_name(0, 2, 5)
        self.collect(self.get_items_by_name([ids.SKILL_POINT_ITEM, ids.STAT_POINTS_ITEM]))
        self.assertTrue(self.can_reach_location(travincal))
        self.assertFalse(self.can_reach_location(duriel))
        self.assertFalse(self.can_reach_location(mephisto))


class TestClosedActs(D2RRTestBase):
    """Without Open Acts, Act III follows Duriel's lair, and with it the Horadric Staff."""
    options = {"key_items": True, "goal_boss": "baal", "open_acts": False}

    def test_act_three_waits_for_the_staff(self) -> None:
        travincal = ids.quest_location_name(0, 2, 4)
        keys = self.get_items_by_name(ids.HORADRIC_KEY_ITEM)
        self.collect(self.get_items_by_name([ids.SKILL_POINT_ITEM, ids.STAT_POINTS_ITEM]))
        self.assertFalse(self.can_reach_location(travincal))
        self.collect(keys[:ids.KEYS_FOR_HORADRIC_STAFF])
        self.assertTrue(self.can_reach_location(travincal))


class TestActFourOpen(D2RRTestBase):
    """Act IV is entered from Act I too, but Hell's Forge needs Mephisto's soulstone."""
    options = {"key_items": True, "goal_boss": "diablo", "open_acts": "acts_2_to_4"}

    def test_act_four_does_not_wait_for_mephisto(self) -> None:
        izual = ids.quest_location_name(0, 3, 0)
        diablo = ids.quest_location_name(0, 3, 1)
        forge = ids.quest_location_name(0, *ids.HELLS_FORGE)
        self.collect(self.get_items_by_name([ids.SKILL_POINT_ITEM, ids.STAT_POINTS_ITEM]))
        self.assertTrue(self.can_reach_location(izual))
        self.assertTrue(self.can_reach_location(diablo))
        self.assertFalse(self.can_reach_location(forge))
        self.collect(self.get_items_by_name(ids.HORADRIC_KEY_ITEM))
        self.assertTrue(self.can_reach_location(forge))

    def test_the_mod_is_told(self) -> None:
        slot_data = self.world.fill_slot_data()
        self.assertEqual(slot_data["open_acts_through"], 4)
        self.assertEqual(slot_data["mod_options"]["openActsThrough"], 4)


class TestNoCainCheckWithOpenActs(D2RRTestBase):
    """Leaving Act I before freeing Cain closes his quest, so no item may be placed on it."""
    options = {"goal_difficulty": "hell", "goal_boss": "andariel"}

    def test_not_a_check_on_any_difficulty(self) -> None:
        names = {location.name for location in self.multiworld.get_locations(self.player)}
        for d in range(ids.DIFFICULTIES):
            self.assertNotIn(ids.quest_location_name(d, *ids.SEARCH_FOR_CAIN), names)
            self.assertIn(ids.quest_location_name(d, 0, 4), names)  # The Forgotten Tower
        self.assertFalse(self.world.fill_slot_data()["search_for_cain"])

    def test_its_names_and_ids_stay_in_the_tables(self) -> None:
        for d in range(ids.DIFFICULTIES):
            self.assertIn(ids.quest_location_name(d, *ids.SEARCH_FOR_CAIN), self.world.location_name_to_id)


class TestNoCainCheckWithOneActOpen(D2RRTestBase):
    options = {"open_acts": "act_2"}

    def test_not_a_check(self) -> None:
        self.assertNotIn(ids.quest_location_name(0, *ids.SEARCH_FOR_CAIN), self.world._active_location_names())


class TestCainCheckWithClosedActs(D2RRTestBase):
    options = {"open_acts": "none", "goal_difficulty": "nightmare", "goal_boss": "andariel"}

    def test_a_check_on_every_difficulty(self) -> None:
        names = {location.name for location in self.multiworld.get_locations(self.player)}
        for d in range(2):
            self.assertIn(ids.quest_location_name(d, *ids.SEARCH_FOR_CAIN), names)
        self.assertTrue(self.world.fill_slot_data()["search_for_cain"])
        # He is a check here, so the mod must not hand it out.
        self.assertNotIn("cainRescued", self.world.fill_slot_data()["mod_options"])


class TestUniversalTrackerKeepsTheCainCheck(D2RRTestBase):
    """Whether Cain is a check comes from the room, not from its open acts."""
    options = {"goal_boss": "andariel"}

    def rebuild(self, slot_data: dict) -> bool:
        self.multiworld.re_gen_passthrough = {self.world.game: slot_data}
        try:
            self.world.generate_early()
        finally:
            del self.multiworld.re_gen_passthrough
        return ids.quest_location_name(0, *ids.SEARCH_FOR_CAIN) in self.world._active_location_names()

    def test_a_room_without_it(self) -> None:
        self.assertFalse(self.rebuild(self.world.fill_slot_data()))

    def test_a_room_from_before_0_10_0_has_it(self) -> None:
        slot_data = self.world.fill_slot_data()
        del slot_data["search_for_cain"]
        self.assertTrue(slot_data["open_acts"])
        self.assertTrue(self.rebuild(slot_data))


class TestOnlyActTwoOpen(D2RRTestBase):
    """With only Act II open, Act III waits for the staff as in the base game."""
    options = {"key_items": True, "goal_boss": "baal", "open_acts": "act_2"}

    def test_act_three_waits_for_the_staff(self) -> None:
        travincal = ids.quest_location_name(0, 2, 4)
        self.collect(self.get_items_by_name([ids.SKILL_POINT_ITEM, ids.STAT_POINTS_ITEM]))
        self.assertFalse(self.can_reach_location(travincal))
        self.collect(self.get_items_by_name(ids.HORADRIC_KEY_ITEM)[:ids.KEYS_FOR_HORADRIC_STAFF])
        self.assertTrue(self.can_reach_location(travincal))


class TestModSettingsAreTheSitesDefaults(D2RRTestBase):
    """With no settings in the YAML, the mod is the one rooms made before 0.9.0 got, but with
    Cain rescued from the start (0.12.0), which keeps Tristram open."""

    def test_defaults(self) -> None:
        self.assertEqual(self.world.fill_slot_data()["mod_options"], {
            "keyItems": False, "pooledStats": True, "xpMultiplier": 3.0, "xpActs": [1, 2, 3, 4, 5],
            "xpDifficulties": [1, 2, 3], "monsterShuffle": True, "openActs": True, "openActsThrough": 3,
            "hardcoreStarter": False, "starterName": "", "noPrerequisites": False, "shuffleAmount": 100,
            "disableChat": False, "seasonal": False, "teleportStaff": False,
            "teleportStaffSource": "Corpsefire", "teleportStaffLevel": 1, "teleportStaffSpeed": True,
            "startingCube": True, "anyClassItems": False, "itemStats": 0, "mercenaryAuras": True,
            "cainRescued": True,
        })


class TestModSettingsReachTheMod(D2RRTestBase):
    options = {
        "xp_multiplier": "1_5x", "xp_acts": ["Act II", "Act I"], "xp_difficulties": ["Normal"],
        "hardcore_starter": True, "starter_name": " Swan-ny ", "no_prerequisites": True, "shuffle_amount": 50,
        "disable_chat": True, "seasonal_decorations": True, "teleport_staff": True,
        "teleport_staff_source": "coldworm", "teleport_staff_level": 18, "teleport_staff_speed": False,
        "starting_cube": False, "any_class_items": True, "item_stats": "fully_random", "mercenary_auras": False,
        "monster_shuffle": False, "open_acts": "act_2",
    }

    def test_every_setting(self) -> None:
        self.assertEqual(self.world.fill_slot_data()["mod_options"], {
            "keyItems": False, "pooledStats": True, "xpMultiplier": 1.5, "xpActs": [1, 2],
            "xpDifficulties": [1], "monsterShuffle": False, "openActs": True, "openActsThrough": 2,
            "hardcoreStarter": True, "starterName": "Swan-ny", "noPrerequisites": True, "shuffleAmount": 50,
            "disableChat": True, "seasonal": True, "teleportStaff": True,
            "teleportStaffSource": "Coldworm the Burrower", "teleportStaffLevel": 18, "teleportStaffSpeed": False,
            "startingCube": False, "anyClassItems": True, "itemStats": 2, "mercenaryAuras": False,
            "cainRescued": True,
        })


class TestOlderPlayerFilesStillWork(unittest.TestCase):
    """xp_multiplier was a range from 1 to 3 and open_acts a toggle before 0.9.0."""

    def test_xp_multiplier(self) -> None:
        for old, new in ((1, 100), (2, 200), (3, 300), ("2", 200), ("2_5x", 250)):
            self.assertEqual(XPMultiplier.from_any(old).value, new)
        self.assertIn(XPMultiplier.from_any("random-range-1-3").value, XPMultiplier.name_lookup)
        self.assertEqual(XPMultiplier.get_option_name(250), "2.5x")

    def test_open_acts(self) -> None:
        for old, new in ((True, 3), (False, 0), ("true", 3), ("off", 0), ("none", 0), ("acts_2_to_4", 4)):
            self.assertEqual(OpenActs.from_any(old).value, new)


class TestUniversalTrackerRebuildsTheSlot(D2RRTestBase):
    options = {"goal_difficulty": "nightmare", "goal_boss": "mephisto", "include_areas": False,
               "logic_difficulty": "strict", "open_acts": False, **EVERYTHING}

    def test_slot_data_restores_the_options_that_shape_the_slot(self) -> None:
        world = self.world
        slot_data = world.fill_slot_data()
        locations = world._active_location_names()
        # Scramble what slot_data must restore, as a regeneration without the YAML would.
        world.options.goal_difficulty.value = 0
        world.options.goal_boss.value = ids.BAAL_ACT
        world.options.include_areas.value = 1
        world.options.logic_difficulty.value = 0
        world.options.open_acts.value = 1
        world.options.key_items.value = 0
        world.options.stat_points.value = world.options.stat_points.option_vanilla

        world.use_tracker_slot_data(world.interpret_slot_data(slot_data))
        world.goal_difficulty = world.options.goal_difficulty.value
        world.goal_act = world.options.goal_boss.value
        self.assertEqual(world._active_location_names(), locations)
        self.assertEqual(world.options.logic_difficulty.value, 2)
        self.assertFalse(world.options.open_acts.value)
        # A room made before 0.9.0 says only that Open Acts was on: Acts II and III.
        world.use_tracker_slot_data({k: v for k, v in slot_data.items() if k != "open_acts_through"}
                                    | {"open_acts": True})
        self.assertEqual(world.options.open_acts.value, 3)
        self.assertTrue(world.options.key_items.value)
        self.assertEqual(world.options.stat_points.value, world.options.stat_points.option_pooled)


class TestFillerIsGold(D2RRTestBase):
    options = {"goal_boss": "baal"}

    def test_no_training_fragments_and_gold_fills_the_rest(self) -> None:
        names = [item.name for item in self.multiworld.itempool if item.player == self.player]
        self.assertNotIn(ids.TRAINING_FRAGMENT_ITEM, names)
        self.assertGreater(names.count(ids.GOLD_ITEM), 0)
        self.assertEqual(self.world.get_filler_item_name(), ids.GOLD_ITEM)


class TestStatPointsArePooledByDefault(D2RRTestBase):
    def test_default_places_stat_points_and_tells_the_mod(self) -> None:
        self.assertGreater(len(self.get_items_by_name(ids.STAT_POINTS_ITEM)), 0)
        self.assertTrue(self.world.fill_slot_data()["mod_options"]["pooledStats"])


class TestDefaultPoolsMatchTheGoal(D2RRTestBase):
    options = {"goal_difficulty": "hell", "goal_boss": "baal"}

    def test_points_match_an_unmodded_character_at_level_99(self) -> None:
        self.assertEqual(self.world.pool["skill_points"], 110)
        self.assertEqual(len(self.get_items_by_name(ids.STAT_POINTS_ITEM)), 98)
        self.assertFalse(any(" Area: " in name for name in self.world._active_location_names()))


class TestStatPointsAreInLogic(D2RRTestBase):
    options = {"goal_boss": "baal", "logic_difficulty": "strict"}

    def test_gates_rise_and_stay_under_what_logic_can_see(self) -> None:
        needs = [rules.stat_bundles_needed(self.world, 0, act) for act in range(ids.ACTS)]
        self.assertEqual(needs, sorted(needs))
        self.assertEqual(needs[0], 0)
        self.assertGreater(needs[1], 0)
        self.assertLess(needs[-1], self.world.pool["logic_stat_bundles"])

    def test_bundles_past_the_density_limit_are_not_progression(self) -> None:
        bundles = self.get_items_by_name(ids.STAT_POINTS_ITEM)
        self.assertEqual(len(bundles), self.world.pool["stat_bundles"])
        self.assertEqual(sum(b.advancement for b in bundles), self.world.pool["logic_stat_bundles"])

    def test_an_act_waits_for_stat_points_too(self) -> None:
        skills = [self.world.create_item(ids.SKILL_POINT_ITEM) for _ in range(39)]
        stats = [self.world.create_item(ids.STAT_POINTS_ITEM) for _ in range(35)]
        self.collect(skills)
        self.assertFalse(self.can_reach_region("Normal Act II"))
        self.collect(stats[:rules.stat_bundles_needed(self.world, 0, 1)])
        self.assertTrue(self.can_reach_region("Normal Act II"))

    def test_a_tracker_leaves_an_older_rooms_logic_alone(self) -> None:
        self.assertTrue(self.world.fill_slot_data()["stat_points_in_logic"])
        self.world.stat_logic = False
        self.assertEqual(rules.stat_bundles_needed(self.world, 0, 4), 0)
        self.assertEqual(rules.skill_points_needed(self.world, 0, 4), int(0.55 * 39 * 4 / 5))


class TestVanillaStatPoints(D2RRTestBase):
    options = {"stat_points": "vanilla"}

    def test_vanilla_places_no_stat_points(self) -> None:
        self.assertEqual(self.get_items_by_name(ids.STAT_POINTS_ITEM), [])
        self.assertFalse(self.world.fill_slot_data()["mod_options"]["pooledStats"])


class TestAllBossesGoal(D2RRTestBase):
    options = {"goal_type": "all_bosses", "goal_boss": "andariel", "goal_difficulty": "normal"}

    def test_every_act_has_checks_and_every_boss_counts(self) -> None:
        names = {location.name for location in self.multiworld.get_locations(self.player)}
        for act in range(ids.ACTS):
            self.assertIn(rules.boss_event_name(act, 0), names)
        self.assertIn(ids.quest_location_name(0, 4, 0), names)
        self.assertEqual(self.world.fill_slot_data()["goal_act"], ids.BAAL_ACT)

    def test_beatable_only_with_everything(self) -> None:
        self.assertBeatable(False)
        self.collect_all_but([])
        self.assertBeatable(True)


class TestCheckPercentageGoal(D2RRTestBase):
    options = {"goal_type": "check_percentage", "goal_check_percentage": 40, "goal_boss": "duriel"}

    def test_checks_stop_at_the_goal_boss_and_slot_data_says_how_many(self) -> None:
        names = {location.name for location in self.multiworld.get_locations(self.player)}
        self.assertNotIn(ids.quest_location_name(0, 2, 0), names)
        slot_data = self.world.fill_slot_data()
        self.assertEqual(slot_data["goal_type"], 2)
        self.assertEqual(slot_data["goal_check_percentage"], 40)

    def test_beatable_once_the_last_act_is_reachable(self) -> None:
        self.assertBeatable(False)
        self.collect_all_but([])
        self.assertBeatable(True)


class TestCowKingGoal(D2RRTestBase):
    options = {"goal_type": "cow_king", "goal_difficulty": "nightmare", "goal_boss": "mephisto"}

    def test_the_cow_king_waits_for_baal(self) -> None:
        names = {location.name for location in self.multiworld.get_locations(self.player)}
        self.assertIn(rules.cow_king_event_name(1), names)
        self.assertIn(ids.quest_location_name(1, 4, 0), names)
        self.assertBeatable(False)
        self.collect_all_but([])
        self.assertBeatable(True)


class TestUniversalTrackerKeepsTheGoalType(D2RRTestBase):
    options = {"goal_type": "check_percentage", "goal_check_percentage": 85}

    def test_goal_type_survives_slot_data(self) -> None:
        world = self.world
        slot_data = world.fill_slot_data()
        world.options.goal_type.value = 0
        world.options.goal_check_percentage.value = 10
        world.use_tracker_slot_data(world.interpret_slot_data(slot_data))
        self.assertEqual(world.options.goal_type.value, 2)
        self.assertEqual(world.options.goal_check_percentage.value, 85)


class TestSuperUniqueKills(D2RRTestBase):
    options = {"include_super_uniques": True, "goal_difficulty": "nightmare", "goal_boss": "mephisto"}

    def test_kills_are_checks_up_to_the_goal(self) -> None:
        names = {location.name for location in self.multiworld.get_locations(self.player)}
        self.assertIn("Normal Kill: Lister the Tormentor", names)
        self.assertIn("Nightmare Kill: Icehawk Riftwing", names)
        self.assertNotIn("Nightmare Kill: Hephasto the Armorer", names)
        self.assertNotIn("Hell Kill: Bishibosh", names)
        self.assertTrue(self.world.fill_slot_data()["include_super_uniques"])

    def test_beatable(self) -> None:
        self.collect_all_but([])
        self.assertBeatable(True)


class TestNoKillsByDefault(D2RRTestBase):
    def test_no_kill_locations(self) -> None:
        self.assertFalse(any(" Kill: " in location.name for location in self.multiworld.get_locations(self.player)))


def _event(world, name: str) -> D2RRItem:
    return D2RRItem(name, ItemClassification.progression, None, world.player)


class TestQuestItemShuffle(D2RRTestBase):
    options = {"goal_difficulty": "nightmare", "goal_boss": "mephisto", "quest_item_shuffle": "objects_and_bosses",
               "open_acts": "act_2", "starting_cube": False, "include_areas": True, "include_super_uniques": True,
               **EVERYTHING}

    def _items_only(self) -> CollectionState:
        """Every real item of the slot and none of its events."""
        state = CollectionState(self.multiworld)
        for item in self.multiworld.itempool:
            if item.player == self.player:
                state.collect(item, prevent_sweep=True)
        return state

    def test_placement_is_one_the_site_accepts(self) -> None:
        world = self.world
        placed = world.quest_placement
        settings = world._quest_settings()
        self.assertEqual(settings.pool, quest_shuffle.LATEST_POOL)
        self.assertTrue(settings.bosses)
        self.assertEqual(sorted(placed.values()),
                         sorted(settings.keys()
                                + quest_shuffle.filler_items(settings.pool, settings.bosses)))
        for spot, code in placed.items():
            self.assertTrue(quest_shuffle.can_host(quest_shuffle.location(spot), code), f"{code} at {spot}")
        self.assertTrue(quest_shuffle.beatable(placed, settings))
        self.assertTrue(quest_shuffle.interesting(placed, settings))

    def test_every_difficulty_has_an_event_at_each_spot(self) -> None:
        for d in range(self.world.goal_difficulty + 1):
            for spot, code in self.world.quest_placement.items():
                location = self.multiworld.get_location(rules.quest_spot_event_name(spot, d), self.player)
                self.assertEqual(location.item.name, rules.quest_item_event_name(code, d))
                self.assertIsNone(location.address)

    def test_search_for_cain_is_not_a_check(self) -> None:
        names = {loc.name for loc in self.multiworld.get_locations(self.player)}
        for d in range(self.world.goal_difficulty + 1):
            self.assertNotIn(ids.quest_location_name(d, *ids.SEARCH_FOR_CAIN), names)
        self.assertFalse(self.world.fill_slot_data()["search_for_cain"])

    def test_tristram_is_open_without_the_scroll(self) -> None:
        self.assertNotIn("bks", self.world.quest_placement.values())
        for d in range(self.world.goal_difficulty + 1):
            name = self.world._tristram_name(d)
            entrance = self.multiworld.get_entrance(f"{self.world._region_name(d, 0)} -> {name}", self.player)
            state = self._items_only()
            self.assertTrue(entrance.access_rule(state))
            region = self.multiworld.get_region(name, self.player)
            self.assertIn(ids.area_location_name(d, ids.AREA_LABELS.index("Tristram")),
                          {loc.name for loc in region.locations})

    def test_the_amulet_lies_before_the_palace(self) -> None:
        settings = self.world._quest_settings()
        spot = next(s for s, code in self.world.quest_placement.items() if code == "vip")
        self.assertEqual(quest_shuffle.spot_act(spot), 2)
        self.assertEqual(settings.gate(quest_shuffle.location(spot)), "none")

    def test_the_lairs_wait_for_the_recipe_items(self) -> None:
        for gate, act, needs in ((ids.TAL_RASHA, 1, ("box", "msf", "vip")),
                                 (ids.DURANCE, 2, ("box", "qhr", "qey", "qbr"))):
            for d in range(self.world.goal_difficulty + 1):
                lair = self.world._region_name(d, act, gate)
                entrance = self.multiworld.get_entrance(f"{self.world._region_name(d, act)} -> {lair}", self.player)
                state = self._items_only()
                for code in needs:
                    self.assertFalse(entrance.access_rule(state), f"{lair} open before {code}")
                    state.collect(_event(self.world, rules.quest_item_event_name(code, d)), prevent_sweep=True)
                self.assertTrue(entrance.access_rule(state), lair)

    def test_quests_wait_for_their_items(self) -> None:
        for d in range(self.world.goal_difficulty + 1):
            for (act, index), code in rules.QUEST_ITEM_QUESTS.items():
                location = self.multiworld.get_location(ids.quest_location_name(d, act, index), self.player)
                state = self._items_only()
                self.assertFalse(location.access_rule(state), location.name)
                state.collect(_event(self.world, rules.quest_item_event_name(code, d)), prevent_sweep=True)
                self.assertTrue(location.access_rule(state), location.name)

    def test_slot_data_carries_the_placement_for_the_site(self) -> None:
        slot_data = self.world.fill_slot_data()
        sent = slot_data["mod_options"]["questShuffle"]
        self.assertEqual(sent, slot_data["quest_item_shuffle"])
        self.assertEqual(sent["v"], quest_shuffle.LATEST_POOL)
        self.assertTrue(sent["bosses"])
        self.assertEqual(sent["placements"], self.world.quest_placement)

    def test_beatable_with_everything(self) -> None:
        self.assertBeatable(False)
        self.collect_all_but([])
        self.assertBeatable(True)


class TestTrackerRebuildsAnOlderRoom(D2RRTestBase):
    """A room made with apworld 0.11.0 has the Scroll of Inifuss in its shuffle (pool 2). A
    tracker rebuilding it keeps Tristram behind the Scroll, as the room's logic had it."""
    options = {"goal_boss": "mephisto", "quest_item_shuffle": "objects", "open_acts": "acts_2_to_3"}

    def test_tristram_still_waits_for_the_scroll(self) -> None:
        old = quest_shuffle.Settings(True, False, [2, 3], 2)
        world = self.world
        world.quest_pool = 2
        world.quest_placement = quest_shuffle.shuffle(world.random, old)
        self.assertIn("bks", world.quest_placement.values())
        self.multiworld.regions.entrance_cache[self.player].clear()
        self.multiworld.regions.location_cache[self.player].clear()
        self.multiworld.regions.region_cache[self.player].clear()
        world.create_regions()
        entrance = self.multiworld.get_entrance(
            f"{world._region_name(0, 0)} -> {world._tristram_name(0)}", self.player)
        state = CollectionState(self.multiworld)
        self.assertFalse(entrance.access_rule(state))
        state.collect(_event(world, rules.quest_item_event_name("bks", 0)), prevent_sweep=True)
        self.assertTrue(entrance.access_rule(state))


class TestQuestItemShuffleObjectsOnly(D2RRTestBase):
    options = {"goal_boss": "baal", "quest_item_shuffle": "objects", "open_acts": "acts_2_to_3", "starting_cube": True}

    def test_only_object_spots_and_no_cube(self) -> None:
        placed = self.world.quest_placement
        self.assertNotIn("box", placed.values())
        self.assertTrue(all(quest_shuffle.spot_kind(spot) == "object" for spot in placed))
        self.assertFalse(self.world.fill_slot_data()["mod_options"]["questShuffle"]["bosses"])

    def test_the_staff_gate_skips_the_cube(self) -> None:
        entrance = self.multiworld.get_entrance(
            f"{self.world._region_name(0, 1)} -> {self.world._region_name(0, 1, ids.TAL_RASHA)}", self.player)
        state = CollectionState(self.multiworld)
        for code in ("msf", "vip"):
            state.collect(_event(self.world, rules.quest_item_event_name(code, 0)), prevent_sweep=True)
        self.assertTrue(entrance.access_rule(state))


class TestQuestItemShuffleWithCowKing(D2RRTestBase):
    options = {"goal_type": "cow_king", "quest_item_shuffle": "objects"}

    def test_the_cow_level_needs_the_leg(self) -> None:
        cow = f"{ids.DIFFICULTY_NAMES[self.world.goal_difficulty]} Moo Moo Farm"
        entrance = self.multiworld.get_entrance(f"{self.world._region_name(self.world.goal_difficulty, 0)} -> {cow}",
                                                self.player)
        state = CollectionState(self.multiworld)
        state.collect(_event(self.world, rules.boss_event_name(ids.BAAL_ACT, self.world.goal_difficulty)),
                      prevent_sweep=True)
        self.assertFalse(entrance.access_rule(state))
        state.collect(_event(self.world, rules.quest_item_event_name("leg", self.world.goal_difficulty)),
                      prevent_sweep=True)
        self.assertTrue(entrance.access_rule(state))


class TestQuestItemShuffleNeedsMephisto(D2RRTestBase):
    options = {"goal_boss": "duriel", "quest_item_shuffle": "objects_and_bosses", "open_acts": "act_2"}

    def test_a_short_goal_turns_it_off(self) -> None:
        self.assertIsNone(self.world.quest_placement)
        self.assertEqual(self.world.options.quest_item_shuffle.value, 0)
        self.assertNotIn("questShuffle", self.world.fill_slot_data()["mod_options"])


class TestQuestItemShuffleNeedsOpenActs(D2RRTestBase):
    options = {"goal_boss": "mephisto", "quest_item_shuffle": "objects", "open_acts": "none"}

    def test_closed_acts_turn_it_off(self) -> None:
        self.assertIsNone(self.world.quest_placement)
        self.assertEqual(self.world.options.quest_item_shuffle.value, 0)
        names = {loc.name for loc in self.multiworld.get_locations(self.player)}
        self.assertIn(ids.quest_location_name(0, *ids.SEARCH_FOR_CAIN), names)
        self.assertNotIn("questShuffle", self.world.fill_slot_data()["mod_options"])


class TestUniversalTrackerRebuildsTheQuestItems(D2RRTestBase):
    options = {"goal_boss": "mephisto", "quest_item_shuffle": "objects_and_bosses", "starting_cube": True}

    def test_slot_data_restores_the_placement(self) -> None:
        world = self.world
        slot_data = world.fill_slot_data()
        placed = dict(world.quest_placement)
        world.quest_placement = None
        world.quest_bosses = False
        world.options.quest_item_shuffle.value = 0
        world.options.starting_cube.value = 0

        tracked = world.interpret_slot_data(slot_data)
        world.use_tracker_slot_data(tracked)
        world._place_quest_items(tracked)
        self.assertEqual(world.quest_placement, placed)
        self.assertTrue(world.quest_bosses)
        self.assertEqual(world.options.quest_item_shuffle.value, world.options.quest_item_shuffle.option_objects_and_bosses)
        self.assertTrue(world.options.starting_cube.value)
