type TGrassType = "blue_grass" | "grass";

type TGrassTileBlocker = Exclude<TTreeGrowthBlocker, "building"> | "grass";

// seasons has the 3 blade frames of each season, and the winter frames are
// the frost look (SV › Grass.loadSprite).
interface IGrassKind {
  gameType: number;
  name: string;
  seasons: Partial<Record<string, TSpriteRect[]>>;
  starterItemId: string;
}

// x and y are the place of the top-left of the blade sprite in pixels from
// the top-left of the tile, and sortY is as in ISortedSpritePiece
// (SV › Grass.draw).
interface IGrassBladeSlot {
  sortY: number;
  x: number;
  y: number;
}

// Each blade moves by offset pixels across and down, and frontShift more
// pixels down where the map has a Front tile (SV › Grass.setUpRandom).
interface IGrassBlades {
  frontShift: number;
  offset: [min: number, max: number];
  slots: IGrassBladeSlot[];
}

// tileRule is the farm rule flag of the tiles that take a starter, and the
// tileBlockers are the things that a starter does not go on
// (SV › Object.placementAction).
interface IGrassPlacement {
  onPassableBuildingTiles: boolean;
  onTilledSoil: boolean;
  tileBlockers: TGrassTileBlocker[];
  tileRule: TTileRuleFlag;
}

interface IGrass {
  blades: IGrassBlades;
  placement: IGrassPlacement;
  types: Record<TGrassType, IGrassKind>;
}
