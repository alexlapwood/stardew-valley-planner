type TFarmLayerGroup = "AlwaysFront" | "Back" | "Buildings" | "Front";

interface IFarmTilesheet {
  columns: number;
  firstGid: number;
  id: string;
  images: Partial<Record<string, string>>;
  rows: number;
  seasonal: boolean;
  tileHeight: number;
  tileWidth: number;
}

interface IFarmAnimation {
  frames: number[];
  gid: number;
  interval: number;
}

interface IFarmLayerData {
  group: string;
  id: string;
  tiles: number[];
}

interface IFarmSpot {
  height: number;
  width: number;
  x: number;
  y: number;
}

interface IFarmSpots {
  farmhouse: IFarmSpot;
  greenhouse: IFarmSpot;
  petBowl: IFarmSpot;
  shippingBin: IFarmSpot;
}

// treeGrowthBlocked marks the tiles where a tree never grows past the stage
// that it starts with (SV › Tree.GetMaxSizeHere).
interface IFarmRuleFlags {
  blocked: number;
  buildable: number;
  crabPot: number;
  floorable: number;
  noFurniture: number;
  noSprinklers: number;
  tillable: number;
  treeGrowthBlocked: number;
  water: number;
  wildTreeSeed: number;
}

type TTileRuleFlag = keyof IFarmRuleFlags;

// Each plane has 1 row for each map row and 1 character for each tile. Plane
// k holds bits 6k to 6k + 5 of the flags, so that a new rule adds a plane and
// the planes before it stay the same.
interface IFarmRulesData {
  flags: IFarmRuleFlags;
  planes: string[][];
}

interface IFarmTile {
  x: number;
  y: number;
}

interface IFarmPathTile extends IFarmTile {
  gid: number;
}

type TRgba = [red: number, green: number, blue: number, alpha: number];

// offset is in pixels, and can have a fraction.
interface IFarmTileOffset extends IFarmTile {
  offset: TPixelOffset;
}

// crabPotOffsets move a crab pot on its tile away from the land next to it
// (SV › Objects.CrabPot.updateOffset).
interface IFarmWater {
  crabPotOffsets?: IFarmTileOffset[];
  hidden?: IFarmTile[];
  tints: Partial<Record<string, TRgba>>;
}

interface IFarmStartBuilding extends IFarmTile {
  building: string;
}

interface IFarmStartItem extends IFarmTile {
  item: string;
  skin: string;
}

// The things that a new game puts on this farm, more than the fixed buildings
// in spots (SV › Farm.onNewGame).
interface IFarmStart {
  buildings: IFarmStartBuilding[];
  items: IFarmStartItem[];
}

// x and y are the first tile of the footprint. The game draws no shadow for a
// bush that starts under a Front tile (SV › Bush).
interface IFarmBush extends IFarmTile {
  destroyable: boolean;
  noShadow?: true;
  size: TBushSize;
}

type TFarmTilePair = [x: number, y: number];

// The key of a tree is a wild tree of trees.json, or random for a tree whose
// type the game rolls from randomTrees when it makes the farm (SV ›
// Farm.onNewGame, Paths tile 23). youngTrees are the trees of a fixed type
// that the map makes young (SpawnTree tile property with a growth stage), with
// the same keys as the wild trees of trees. The export leaves youngTrees out
// when a farm has no young tree. The key of grass is a type of grass.json.
interface IFarmMapData {
  animations: IFarmAnimation[];
  bushes: IFarmBush[];
  grass: Partial<Record<string, TFarmTilePair[]>>;
  greenhousePath: IFarmPathTile[];
  height: number;
  layers: IFarmLayerData[];
  map: string;
  name: string;
  randomTrees?: string[];
  rules: IFarmRulesData;
  saplingRows: string[];
  spots: IFarmSpots;
  start: IFarmStart;
  tilesheets: IFarmTilesheet[];
  tillable: number;
  trees: Partial<Record<string, TFarmTilePair[]>>;
  water: IFarmWater;
  width: number;
  youngTrees?: Partial<Record<string, TFarmTilePair[]>>;
}

// A wild tree of the farm map. treeId is a key of trees.json. A tree that is
// not young starts full-grown, also beside another full-grown tree. A young
// tree, which is a random tree or a tree of youngTrees, has the rules of a
// tree that the player plants: a full-grown tree beside it keeps it small, and
// on a tile that stops tree growth it never grows (wildTreeGrowth).
interface IFarmTree extends IFarmTile {
  treeId: string;
  young?: true;
}

// A tile of full grass of the farm map.
interface IFarmGrass extends IFarmTile {
  grass: TGrassType;
}

interface IFarmMapFile {
  farm: IFarmMapData;
  gameVersion: string;
}

interface IFarmLayer {
  gids: Uint32Array;
  group: TFarmLayerGroup;
  id: string;
}

interface IFarmMap {
  animations: Map<number, IFarmAnimation>;
  bushes: IFarmBush[];
  flags: Uint32Array;
  grass: IFarmGrass[];
  greenhousePath: IFarmPathTile[];
  height: number;
  id: string;
  layers: IFarmLayer[];
  name: string;
  ruleFlags: IFarmRuleFlags;
  saplings: Uint8Array;
  spots: IFarmSpots;
  start: IFarmStart;
  tilesheets: IFarmTilesheet[];
  trees: IFarmTree[];
  water: IFarmWater;
  width: number;
}

interface IFarmScene {
  map: IFarmMap;
  season: string;
  sheets: CanvasImageSource[];
}

type TGreenhouseLook = "broken" | "repaired";

// house is a key of the farmhouse looks in buildings.json, and petBowl is a
// skin of the pet bowl, as in IPlannedPaint. houseColors are the paint of the
// house.
interface IFarmLooks {
  greenhouse: TGreenhouseLook;
  house: string;
  houseColors?: TPaintColors;
  petBowl: string;
}
