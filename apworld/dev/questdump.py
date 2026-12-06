"""Print quest-item placements from the world's fill as JSON, for
scripts/verify-ap-quest-shuffle.mjs, which checks each one with the site's own code.

    python apworld/dev/questdump.py [seeds-per-setting]

Needs no Archipelago: quest_shuffle imports only its generated tables.
"""

import importlib
import json
import random
import sys

from _load import load_ids

load_ids()  # stands the d2rr package in, so its relative imports resolve
quest_shuffle = importlib.import_module("d2rr.quest_shuffle")
tables = importlib.import_module("d2rr.quest_shuffle_tables")

seeds = int(sys.argv[1]) if len(sys.argv) > 1 else 200
out = []
for pool in tables.POOL_VERSIONS:
    for start_with_cube in (False, True):
        for bosses in (False, True):
            for open_through in (0, 2, 3, 4):
                settings = quest_shuffle.Settings(start_with_cube, bosses, quest_shuffle.open_acts_for(open_through), pool)
                for seed in range(1, seeds + 1):
                    placed = quest_shuffle.shuffle(random.Random(seed), settings)
                    out.append({
                        "opts": {"startWithCube": start_with_cube, "bossLocations": bosses,
                                 "openActs": settings.open_acts, "pool": pool},
                        "placements": placed,
                    })
json.dump(out, sys.stdout)
