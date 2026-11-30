/**
 * The Archipelago options a D2R Randomizer slot can set, for the YAML builder on
 * /archipelago.
 *
 * A mirror of apworld/d2rr/options.py. Archipelago reads the Python; this file only has
 * to agree with it, and scripts/verify-ap-options.mjs fails if a key, a choice, a range
 * or a default differs.
 */

export const AP_GAME_NAME = 'D2R Randomizer';

/** Versions the page states. Kept beside the options so one check covers both. */
export const AP_WORLD_VERSION = '0.8.0';
export const AP_MINIMUM_ARCHIPELAGO = '0.6.7';

interface BaseOption {
  key: string;
  label: string;
  help: string;
  group: 'Goal' | 'Skill Points' | 'Checks' | 'The Mod' | 'Experimental';
}

export interface ChoiceOption extends BaseOption {
  type: 'choice';
  choices: { value: string; label: string }[];
  default: string;
}

export interface RangeOption extends BaseOption {
  type: 'range';
  min: number;
  max: number;
  /** A named value outside the range, and the number offered when it is turned off. */
  named?: { value: string; label: string; otherwise: number };
  default: number | string;
}

export interface ToggleOption extends BaseOption {
  type: 'toggle';
  default: boolean;
}

export type ApOption = ChoiceOption | RangeOption | ToggleOption;

const choice = (values: string[]) =>
  values.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));

export const AP_OPTIONS: ApOption[] = [
  {
    key: 'character_class', label: 'Character class', group: 'Goal', type: 'choice',
    choices: choice(['amazon', 'sorceress', 'necromancer', 'paladin', 'barbarian', 'druid', 'assassin', 'warlock']),
    default: 'paladin',
    help: 'The class you play. Its tree is shuffled by the mod like every other.',
  },
  {
    key: 'goal_difficulty', label: 'Goal difficulty', group: 'Goal', type: 'choice',
    choices: choice(['normal', 'nightmare', 'hell']), default: 'normal',
    help: 'Earlier difficulties are played in full first. Past Normal, type /difficulty in the app when you change difficulty.',
  },
  {
    key: 'goal_boss', label: 'Goal boss', group: 'Goal', type: 'choice',
    choices: choice(['andariel', 'duriel', 'mephisto', 'diablo', 'baal']), default: 'baal',
    help: 'Killing this boss on the goal difficulty finishes your slot. Andariel on Normal is about an hour.',
  },
  {
    key: 'goal_type', label: 'Goal type', group: 'Goal', type: 'choice',
    choices: [
      { value: 'boss', label: 'Kill the goal boss' },
      { value: 'all_bosses', label: 'Kill all five act bosses' },
      { value: 'check_percentage', label: 'Find a share of your checks' },
      { value: 'cow_king', label: 'Kill the Cow King (experimental)' },
    ],
    default: 'boss',
    help: 'All five bosses and the Cow King play every act of the goal difficulty, whatever the goal boss. The Cow King needs that difficulty’s Baal dead first, and counts once the game has saved.',
  },
  {
    key: 'goal_check_percentage', label: 'Goal check percentage', group: 'Goal', type: 'range', min: 10, max: 100, default: 60,
    help: 'With "Find a share of your checks": how many of your own checks finish the slot. Checks still stop at the goal boss.',
  },
  {
    key: 'skill_points', label: 'Skill points', group: 'Skill Points', type: 'range', min: 20, max: 600,
    named: { value: 'match_goal', label: 'Match the goal', otherwise: 110 }, default: 'match_goal',
    help: 'How many skill points the multiworld holds for you. Matching the goal gives what an unmodded character would have: 39 for Normal Baal, 70 for Nightmare, 110 for Hell. Lowered automatically if your checks cannot hold them.',
  },
  {
    key: 'starting_skill_points', label: 'Starting skill points', group: 'Skill Points', type: 'range', min: 0, max: 5, default: 1,
    help: 'Taken out of the total and handed to you at the start.',
  },
  {
    key: 'logic_difficulty', label: 'Logic difficulty', group: 'Skill Points', type: 'choice',
    choices: choice(['relaxed', 'standard', 'strict']), default: 'standard',
    help: 'How many skill points, and pooled stat points, the logic expects you to hold before each later act.',
  },
  {
    key: 'stat_points', label: 'Stat points', group: 'Skill Points', type: 'choice',
    choices: choice(['vanilla', 'pooled']), default: 'pooled',
    help: 'Pooled: level-ups grant no attribute points; they are items in the multiworld instead (175 points for Normal Baal, 310 for Nightmare, 490 for Hell), and arrive automatically while the app is running. Vanilla: five per level, as usual.',
  },
  {
    key: 'include_waypoints', label: 'Waypoint checks', group: 'Checks', type: 'toggle', default: true,
    help: 'Activating a waypoint is a check.',
  },
  {
    key: 'include_areas', label: 'Area checks', group: 'Checks', type: 'toggle', default: false,
    help: 'Entering an area for the first time is a check. The largest group by far, and most of what it adds is Gold.',
  },
  {
    key: 'include_level_milestones', label: 'Level checks', group: 'Checks', type: 'toggle', default: true,
    help: 'Reaching each character level is a check, up to about the level you have at the goal.',
  },
  {
    key: 'open_acts', label: 'Open Acts', group: 'The Mod', type: 'toggle', default: true,
    help: 'Acts II and III are open from the start. The app makes your character for you, so you load it instead of creating one.',
  },
  {
    key: 'xp_multiplier', label: 'Experience multiplier', group: 'The Mod', type: 'range', min: 1, max: 3, default: 3,
    help: 'Your levels keep up with the skill points you are sent (skills still need their usual level). Lower it for a slower game.',
  },
  {
    key: 'monster_shuffle', label: 'Monster shuffle', group: 'The Mod', type: 'toggle', default: true,
    help: 'Shuffle which monsters appear in which areas.',
  },
  {
    key: 'key_items', label: 'Horadric Keys', group: 'Experimental', type: 'toggle', default: false,
    help: 'The Cube will not assemble the Horadric Staff (2 keys) or Khalim’s Will (5) until you hold enough keys from the multiworld. Keys arrive automatically while the app is running.',
  },
  {
    key: 'trap_percentage', label: 'Trap percentage', group: 'Experimental', type: 'range', min: 0, max: 100, default: 0,
    help: 'Share of filler items that are traps: Mana Burn, Exhaustion, Brush with Death, Skill Lock, Gold Tax.',
  },
  {
    key: 'death_link', label: 'DeathLink', group: 'Experimental', type: 'toggle', default: false,
    help: 'When you die, everyone else with DeathLink dies, and the reverse.',
  },
  {
    key: 'include_super_uniques', label: 'Super-unique kills', group: 'Experimental', type: 'toggle', default: false,
    help: 'Killing a named super-unique (Bishibosh, Griswold, Pindleskin and 38 more) is a check, except those a quest already counts. The app has to be running when it dies.',
  },
];

export type ApOptionValues = Record<string, string | number | boolean>;

/**
 * A choice or range left to chance. Archipelago's generator rolls it: "random" for a
 * choice, "random-range-<min>-<max>" for a range.
 */
export const AP_RANDOM = 'random';

/** Whether an option can be left to chance on the page. Toggles stay plain on/off. */
export function canRandomize(option: ApOption): boolean {
  return option.type !== 'toggle';
}

/** Goal types that play every act of the goal difficulty, whatever the goal boss. */
export const WHOLE_DIFFICULTY_GOALS = ['all_bosses', 'cow_king'];

/**
 * Whether an option matters with these values. The page hides the goal boss when the goal
 * type ignores it, and the percentage unless the goal is a share of checks. Either still
 * goes into the file, where Archipelago ignores it.
 */
export function optionApplies(key: string, values: ApOptionValues): boolean {
  const goalType = values.goal_type;
  if (key === 'goal_boss') return !WHOLE_DIFFICULTY_GOALS.includes(String(goalType));
  if (key === 'goal_check_percentage') return goalType === 'check_percentage' || goalType === AP_RANDOM;
  return true;
}

/** The YAML value for an option. */
export function yamlValue(option: ApOption, value: string | number | boolean): string {
  if (value === AP_RANDOM && canRandomize(option)) {
    return option.type === 'range' ? `random-range-${option.min}-${option.max}` : AP_RANDOM;
  }
  return String(value);
}

/**
 * The apworld's presets, as Archipelago's options page offers them. Mirror of
 * OPTION_PRESETS in apworld/d2rr/options.py; scripts/verify-ap-options.mjs compares them.
 * A preset sets these options and returns the rest to their defaults.
 */
export const AP_PRESETS: { name: string; values: ApOptionValues }[] = [
  {
    name: 'Quick Sync (Normal Andariel)',
    values: { goal_difficulty: 'normal', goal_boss: 'andariel', starting_skill_points: 2 },
  },
  {
    name: 'An Evening (Normal Baal)',
    values: { goal_difficulty: 'normal', goal_boss: 'baal' },
  },
  {
    name: 'Full Playthrough (Hell Baal)',
    values: { goal_difficulty: 'hell', goal_boss: 'baal', logic_difficulty: 'strict' },
  },
];

/** A preset's values over the defaults, keeping the class already picked. */
export function applyPreset(preset: { values: ApOptionValues }, current: ApOptionValues): ApOptionValues {
  return { ...defaultApOptions(), character_class: current.character_class, ...preset.values };
}

export function defaultApOptions(): ApOptionValues {
  return Object.fromEntries(AP_OPTIONS.map(o => [o.key, o.default]));
}

/** Slot names are limited to 16 characters by Archipelago. */
export function cleanSlotName(name: string): string {
  return name.replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 16);
}

/**
 * A YAML double-quoted string. Unquoted, PyYAML reads names like `yes`, `null` or `123`
 * as a boolean, null or number instead of the slot name.
 */
function yamlString(text: string): string {
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** The player options file Archipelago's generator reads. */
export function buildApYaml(slotName: string, values: ApOptionValues): string {
  const lines = [`name: ${yamlString(cleanSlotName(slotName) || 'Player')}`, `game: ${AP_GAME_NAME}`, `${AP_GAME_NAME}:`];
  for (const option of AP_OPTIONS) {
    const value = values[option.key] ?? option.default;
    lines.push(`  ${option.key}: ${yamlValue(option, value)}`);
  }
  return lines.join('\n') + '\n';
}
