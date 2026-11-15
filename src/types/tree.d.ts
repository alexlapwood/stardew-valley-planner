interface ITreeQualityStep {
  daysMature: number;
  quality: number;
}

interface ITreeHarvest {
  firstDay?: number;
  lastDay?: number;
  maxFruit: number;
  quality?: ITreeQualityStep[];
}

type TTreeSpacingKind = "fruitTree" | "wildTree";

type TTreeGrowthBlocker =
  | "building"
  | "bush"
  | "crop"
  | "floor"
  | "fruitTree"
  | "furniture"
  | "object"
  | "resourceClump"
  | "teaBush"
  | "wildTree";

interface ITreePlacement {
  gardenPot: boolean;
  growthBlockers?: TTreeGrowthBlocker[];
  growthClearance?: number;
  spacingTrees?: TTreeSpacingKind[];
  treeSpacing?: number;
}

interface ITreeSeasonSprites {
  growing: TSpriteRect[];
  mature: TSpriteRect;
  ready?: TSpriteRect;
}

interface ITreeSpotShift {
  divisor: number;
  modulo: number;
  times: number;
}

interface ITreeFruitSpot {
  flipped: boolean;
  shiftX?: ITreeSpotShift;
  shiftY?: ITreeSpotShift;
  x: number;
  y: number;
}

interface ITreeSprites {
  fruit: TSpriteRect;
  fruitSpots?: ITreeFruitSpot[];
  growingOffset: IPixelOffset;
  matureOffset: IPixelOffset;
  sapling: TSpriteRect;
  seasons: Partial<Record<string, ITreeSeasonSprites>>;
  shelteredSeason: string;
}

// A fruit tree or a tea bush, which grows from a sapling.
interface IFruitTree {
  daysToMature: number;
  fruitItemId: string;
  harvest: ITreeHarvest;
  name: string;
  placement: ITreePlacement;
  saplingItemId: string;
  saplingName: string;
  saplingPrices: Partial<Record<string, IShopOffer>>;
  seasons: string[];
  sell: number;
  sprites: ITreeSprites;
  stages: number[];
  type: "fruitTree" | "teaBush";
}

type TWildTreeTileBlocker = TTreeGrowthBlocker | "grass";

// tileRule is the farm rule flag of the tiles that take the seed. A full-grown
// wild tree in the matureClearance tiles around a tree keeps it small
// (SV › Tree.IsGrowthBlockedByNearbyTree).
interface IWildTreePlacement {
  gardenPot: boolean;
  matureBlockers: TTreeSpacingKind[];
  matureClearance: number;
  onTilledSoil: boolean;
  tileBlockers: TWildTreeTileBlocker[];
  tileRule: TTileRuleFlag;
}

// A tree that is a stump in the season has a stump and no mature sprite.
interface IWildTreeSeasonSprites {
  mature?: TSpriteRect;
  shadow?: TSpriteRect;
  small: TSpriteRect;
  stump?: TSpriteRect;
}

interface IWildTreeSprites {
  matureOffset: IPixelOffset;
  seasons: Partial<Record<string, IWildTreeSeasonSprites>>;
  seed: TSpriteRect;
  shadowOffset: IPixelOffset;
  smallOffset: IPixelOffset;
  stumpOffset: IPixelOffset;
}

// The Mossy Seed grows 1 of 3 trees, so the 3 trees are 3 looks of 1 row.
interface IWildTreeLook {
  group: string;
  name: string;
  order: number;
}

interface ITapDaysWhen {
  condition: string;
  days: number;
}

// The first product that matches is the next one (SV › Tree.TryGetTapperOutput).
// A null in previousItemIds is the first product of a tapper.
interface ITapProduct {
  condition?: string;
  days: number;
  daysWhen?: ITapDaysWhen[];
  itemId?: string;
  previousItemIds?: (string | null)[];
  sameAsPrevious?: boolean;
  season?: string;
  stack?: [min: number, max: number];
}

// A tree of Data/WildTrees, which grows from a seed.
interface IWildTree {
  canBeTapped: boolean;
  gameId: string;
  look?: IWildTreeLook;
  name: string;
  placement: IWildTreePlacement;
  seedItemId: string;
  seedName: string;
  sprites: IWildTreeSprites;
  tapProducts?: ITapProduct[];
  type: "wildTree";
}

type TTree = IFruitTree | IWildTree;
