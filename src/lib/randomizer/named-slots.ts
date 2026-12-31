/**
 * The 28 ordinary named monsters the exploration options use, and where the game puts them.
 * Pure data, so the tracker page can import it too. named-monsters.ts says what is left out.
 */
export interface NamedMonsterSlot {
  /** superuniques.txt key: which row, and so which spot. */
  superunique: string;
  /** The name the game shows for the monster that lives there in vanilla. */
  name: string;
  act: 1 | 2 | 3 | 4 | 5;
  /** levels.txt Id(s) of the spot, as the Archipelago client's checked list has them. */
  areas: readonly number[];
  place: string;
}

const slot = (superunique: string, act: NamedMonsterSlot['act'], areas: number | readonly number[], place: string, name = superunique): NamedMonsterSlot =>
  ({ superunique, name, act, areas: typeof areas === 'number' ? [areas] : areas, place });

export const NAMED_MONSTER_SLOTS: readonly NamedMonsterSlot[] = [
  slot('Corpsefire', 1, 8, 'the Den of Evil'),
  slot('Bishibosh', 1, 3, 'the Cold Plains'),
  slot('Bonebreak', 1, 18, 'the Crypt', 'Bonebreaker'),
  slot('Coldcrow', 1, 9, 'the Cave'),
  slot('Rakanishu', 1, 4, 'the Stony Field'),
  slot('Treehead WoodFist', 1, 5, 'the Dark Wood'),
  slot('Pitspawn Fouldog', 1, 30, 'the Jail'),
  slot('Boneash', 1, 33, 'the Cathedral', 'Bone Ash'),
  slot('Bloodwitch the Wild', 2, 60, 'the Halls of the Dead'),
  slot('Fangskin', 2, 61, 'the Claw Viper Temple'),
  slot('Beetleburst', 2, 43, 'the Far Oasis'),
  slot('Leatherarm', 2, 59, 'the Stony Tomb', 'Creeping Feature'),
  slot('Fire Eye', 2, 54, 'the Palace Cellar'),
  slot('Dark Elder', 2, 44, 'the Lost City'),
  slot('Ancient Kaa the Soulless', 2, [66, 67, 68, 69, 70, 71, 72], "one of Tal Rasha's false tombs"),
  slot('Web Mage the Burning', 3, 85, 'the Spider Cavern', 'Sszark the Burning'),
  slot('Witch Doctor Endugu', 3, 91, 'the Flayer Dungeon'),
  slot('Stormtree', 3, 79, 'Lower Kurast'),
  slot('Sarina the Battlemaid', 3, 94, 'the Ruined Temple', 'Battlemaid Sarina'),
  slot('Dac Farren', 5, 110, 'the Bloody Foothills'),
  slot('Megaflow Rectifier', 5, 111, 'the Frigid Highlands', 'Eldritch the Rectifier'),
  slot('Sharp Tooth Sayer', 5, 111, 'the Frigid Highlands', 'Sharptooth Slayer'),
  slot('Eyeback Unleashed', 5, 111, 'the Frigid Highlands', 'Eyeback the Unleashed'),
  slot('Threash Socket', 5, 112, 'the Arreat Plateau', 'Thresh Socket'),
  slot('Frozenstein', 5, 114, 'the Frozen River'),
  slot('Bonesaw Breaker', 5, 115, 'the Glacial Trail'),
  slot('Snapchip Shatter', 5, 119, 'the Icy Cellar'),
  slot('Pindleskin', 5, 121, "Nihlathak's Temple"),
];
