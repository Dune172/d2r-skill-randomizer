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
export const AP_WORLD_VERSION = '0.11.0';
export const AP_MINIMUM_ARCHIPELAGO = '0.6.7';

interface BaseOption {
  key: string;
  label: string;
  help: string;
  group: 'Goal' | 'Skill Points' | 'Checks' | 'Gameplay' | 'Items' | 'Open Acts' | 'Mercenaries' | 'Experimental';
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

/** Any of a fixed list of names (Archipelago's OptionSet). */
export interface SetOption extends BaseOption {
  type: 'set';
  choices: { value: string; label: string }[];
  default: string[];
}

export interface TextOption extends BaseOption {
  type: 'text';
  maxLength: number;
  placeholder: string;
  default: string;
}

export type ApOption = ChoiceOption | RangeOption | ToggleOption | SetOption | TextOption;
export type ApOptionValue = string | number | boolean | string[];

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
    key: 'monster_shuffle', label: 'Randomize monsters', group: 'Gameplay', type: 'toggle', default: true,
    help: 'Ordinary enemy families move between acts, with stats and rewards balanced for their new areas. Bosses and scripted encounters stay in place.',
  },
  {
    key: 'xp_multiplier', label: 'XP boost', group: 'Gameplay', type: 'choice',
    choices: [
      { value: '1x', label: '1×' }, { value: '1_5x', label: '1.5×' }, { value: '2x', label: '2×' },
      { value: '2_5x', label: '2.5×' }, { value: '3x', label: '3×' },
    ],
    default: '3x',
    help: 'Your levels keep up with the skill points you are sent (skills still need their usual level). Lower it for a slower game.',
  },
  {
    key: 'xp_acts', label: 'XP boost acts', group: 'Gameplay', type: 'set',
    choices: ['I', 'II', 'III', 'IV', 'V'].map(n => ({ value: `Act ${n}`, label: n })),
    default: ['Act I', 'Act II', 'Act III', 'Act IV', 'Act V'],
    help: 'The acts where the XP boost applies.',
  },
  {
    key: 'xp_difficulties', label: 'XP boost difficulties', group: 'Gameplay', type: 'set',
    choices: choice(['Normal', 'Nightmare', 'Hell']),
    default: ['Normal', 'Nightmare', 'Hell'],
    help: 'The difficulties where the XP boost applies.',
  },
  {
    key: 'shuffle_amount', label: 'Shuffle amount', group: 'Gameplay', type: 'choice',
    choices: [{ value: '25', label: '25%' }, { value: '50', label: '50%' }, { value: '100', label: '100% (full)' }],
    default: '100',
    help: 'How much of each class’s skill tree gets shuffled. At 50% or 25%, every class keeps its own tree pages and the rest of its skills stay in their normal spots.',
  },
  {
    key: 'no_prerequisites', label: 'No skill prerequisites', group: 'Gameplay', type: 'toggle', default: false,
    help: 'Skills need no earlier skill in the tree: put points in any you are old enough for.',
  },
  {
    key: 'disable_chat', label: 'Disable chat', group: 'Gameplay', type: 'toggle', default: false,
    help: 'Removes the in-game chat box, so /players can’t be used. The room’s messages have a box of their own and still appear.',
  },
  {
    key: 'seasonal_decorations', label: 'Seasonal decorations', group: 'Gameplay', type: 'toggle', default: false,
    help: 'Adds the autumn or winter town decorations, when there are any in the month the mod is made. The download gets about 50 MB larger.',
  },
  {
    key: 'item_stats', label: 'Item stats', group: 'Items', type: 'choice',
    choices: [
      { value: 'vanilla', label: 'Vanilla' }, { value: 'partly_random', label: 'Partly random' },
      { value: 'fully_random', label: 'Fully random' },
    ],
    default: 'vanilla',
    help: 'Rerolls the stats on unique items, set items, set bonuses and runewords, from vanilla items of the same kind and level. Partly random rerolls about half of each item’s stats.',
  },
  {
    key: 'starting_cube', label: 'Start with Horadric Cube', group: 'Items', type: 'toggle', default: true,
    help: 'A Horadric Cube in your starting inventory. Off, it is in the Halls of the Dead as usual.',
  },
  {
    key: 'any_class_items', label: 'Any class can use class items', group: 'Items', type: 'toggle', default: false,
    help: 'Every class can equip class-only items, except Assassin claws. Their skill bonuses still only count for the class they name.',
  },
  {
    key: 'teleport_staff', label: 'Teleport Staff', group: 'Items', type: 'toggle', default: false,
    help: 'A boss drops a staff with Teleport charges, every time it is killed.',
  },
  {
    key: 'teleport_staff_source', label: 'Teleport Staff dropped by', group: 'Items', type: 'choice',
    choices: [
      { value: 'corpsefire', label: 'Corpsefire' }, { value: 'griswold', label: 'Griswold' },
      { value: 'coldworm', label: 'Coldworm the Burrower' },
    ],
    default: 'corpsefire',
    help: 'The boss that drops it.',
  },
  {
    key: 'teleport_staff_level', label: 'Teleport Staff required level', group: 'Items', type: 'choice',
    choices: choice(['1', '6', '12', '18', '24']), default: '1',
    help: 'The character level it needs.',
  },
  {
    key: 'teleport_staff_speed', label: 'Teleport Staff: +15% Faster Run/Walk', group: 'Items', type: 'toggle', default: true,
    help: 'Adds a +15% Faster Run/Walk bonus to the staff.',
  },
  {
    key: 'open_acts', label: 'Start with acts open', group: 'Open Acts', type: 'choice',
    choices: [
      { value: 'none', label: 'None' }, { value: 'act_2', label: 'Act II' },
      { value: 'acts_2_to_3', label: 'Acts II and III' }, { value: 'acts_2_to_4', label: 'Acts II, III and IV' },
    ],
    default: 'acts_2_to_3',
    help: 'The app makes your character with these acts open, so you load it instead of creating one. The Search for Cain is then not a check: leaving Act I before freeing Cain closes it. Act V can’t start open: that would mark Terror’s End, a check, as done.',
  },
  {
    key: 'hardcore_starter', label: 'Hardcore starter', group: 'Open Acts', type: 'toggle', default: false,
    help: 'The character the app makes is hardcore: one death ends it. To start over, close the game and the app, delete its file from the room’s save folder and start the app: it makes the character again and your points come back. Take care with DeathLink.',
  },
  {
    key: 'starter_name', label: 'Starter name', group: 'Open Acts', type: 'text', maxLength: 15, placeholder: 'Class name', default: '',
    help: 'Name of the character the app makes: 2–15 letters, with at most one - or _ (not at the start or end). Empty uses the class name.',
  },
  {
    key: 'mercenary_auras', label: 'All mercenaries have an aura', group: 'Mercenaries', type: 'toggle', default: true,
    help: 'Each mercenary grants a random Paladin aura, giving a passive bonus to you too.',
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
  {
    key: 'quest_item_shuffle', label: 'Quest item shuffle', group: 'Experimental', type: 'choice',
    choices: [
      { value: 'off', label: 'Off' }, { value: 'objects', label: 'Chests and quest objects' },
      { value: 'objects_and_bosses', label: 'Objects and bosses' },
    ],
    default: 'off',
    help: 'Moves the Cube, the Staff of Kings, the Viper Amulet, the Scroll of Inifuss, Khalim’s Eye, Brain and Heart and four more quest items to other spots in Acts I–III. They stay in your own game; logic knows every spot and your quest log names each item’s act. Needs a goal of Mephisto or later and Open Acts. Your character starts with Cain rescued (Tristram open), so The Search for Cain is not a check.',
  },
];

export type ApOptionValues = Record<string, ApOptionValue>;

/**
 * A choice or range left to chance. Archipelago's generator rolls it: "random" for a
 * choice, "random-range-<min>-<max>" for a range.
 */
export const AP_RANDOM = 'random';

/** Whether an option can be left to chance on the page. Toggles, lists and text stay plain. */
export function canRandomize(option: ApOption): boolean {
  return option.type === 'choice' || option.type === 'range';
}

/** Goal types that play every act of the goal difficulty, whatever the goal boss. */
export const WHOLE_DIFFICULTY_GOALS = ['all_bosses', 'cow_king'];

/**
 * Whether an option matters with these values. The page hides the goal boss when the goal
 * type ignores it, the percentage unless the goal is a share of checks, and the details of
 * a boost, staff or starter that is off. All still go into the file, where they do nothing.
 */
export function optionApplies(key: string, values: ApOptionValues): boolean {
  const goalType = values.goal_type;
  if (key === 'goal_boss') return !WHOLE_DIFFICULTY_GOALS.includes(String(goalType));
  if (key === 'goal_check_percentage') return goalType === 'check_percentage' || goalType === AP_RANDOM;
  if (key === 'xp_acts' || key === 'xp_difficulties') return values.xp_multiplier !== '1x';
  if (key.startsWith('teleport_staff_')) return values.teleport_staff === true;
  if (key === 'hardcore_starter' || key === 'starter_name') return values.open_acts !== 'none';
  return true;
}

/** The YAML value for an option. */
export function yamlValue(option: ApOption, value: ApOptionValue): string {
  if (option.type === 'set') {
    const picked = Array.isArray(value) ? value : option.default;
    return `[${option.choices.filter(c => picked.includes(c.value)).map(c => yamlString(c.value)).join(', ')}]`;
  }
  if (option.type === 'text') return yamlString(String(value).trim());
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
