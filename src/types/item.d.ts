interface IItemRange {
  radius: number;
  shape: "circle" | "diamond" | "tiles";
  tiles?: TTileOffset[];
}

interface IFenceSkin {
  block: TSpriteRect;
  gate: boolean;
}

interface IFloorCorners<T> {
  ne: T;
  nw: T;
  se: T;
  sw: T;
}

interface IFloorCornerPatch {
  at: [x: number, y: number];
  source: TSpriteRect;
}

interface IFloorSkin {
  block: TSpriteRect;
  connectType: string;
  corners?: IFloorCorners<IFloorCornerPatch>;
  cornerSize: number;
  id: string;
  shadowType: string;
  winterBlock?: TSpriteRect;
}

// A look of a piece of furniture that the player can turn. The game draws a
// flipped look as the sprite mirrored (SV › Furniture.draw).
interface IItemTurn {
  flipped?: true;
  size: { height: number; width: number };
  sprite: TSpriteRect;
}

// The parts of a plant that has a random top, middle and bottom. Each offset
// is from the top-left corner of the tile.
interface IPlantParts {
  bottom: TSpriteRect[];
  bottomOffset: TPixelOffset;
  middle: TSpriteRect[];
  middleOffset: TPixelOffset;
  top: TSpriteRect[];
  topOffset: TPixelOffset;
}

// The frames of the flame of a torch, in a loop. offset is from the top-left
// corner of the tile, and can have a fraction.
interface IItemFlame {
  frameMs: number;
  frames: TSpriteRect[];
  offset: TPixelOffset;
}

// size is the box of a piece of furniture in tiles, in its default turn. The
// game draws the sprite with its bottom-left corner on the bottom-left corner
// of the box (SV › Furniture.updateDrawPosition). turns are the looks of a
// piece that turns, in the order of the game (SV › Furniture.rotate), and
// turns[0] is the front: the sprite and the size of the skin.
interface IItemSkin {
  buy?: Partial<Record<string, IShopOffer>>;
  crowRange?: IItemRange;
  fence?: IFenceSkin;
  flame?: IItemFlame;
  floor?: IFloorSkin;
  flowerRange?: IItemRange;
  icon: TSpriteRect;
  itemId: string;
  name: string;
  passable?: boolean;
  plantParts?: IPlantParts;
  size?: { height: number; width: number };
  sprite?: TSpriteRect;
  spritesBySeason?: Partial<Record<string, TSpriteRect>>;
  turns?: IItemTurn[];
  waterRange?: IItemRange;
}

interface ISideValues {
  e: number;
  n: number;
  s: number;
  w: number;
}

interface IGatePart {
  closed: TSpriteRect;
  offset: TTileOffset;
  open: TSpriteRect;
}

interface IFenceDrawing {
  cellHeight: number;
  cellOffset: TTileOffset;
  cellWidth: number;
  columns: number;
  drawGuide: Partial<Record<string, number>>;
  gate: {
    otherCell: number;
    partsBySum: Partial<Record<string, IGatePart[]>>;
  };
  neighbours: ISideValues;
}

interface IFloorNeighbours extends ISideValues {
  ne: number;
  nw: number;
  se: number;
  sw: number;
}

interface IFloorCornerRule {
  empty: keyof IFloorNeighbours;
  needs: (keyof IFloorNeighbours)[];
}

interface IFloorShadow {
  offset: TTileOffset;
  opacity: number;
}

interface IFloorDrawing {
  corners: IFloorCorners<IFloorCornerRule>;
  drawGuide: Partial<Record<string, number>>;
  neighbours: IFloorNeighbours;
  shadow: IFloorShadow;
  tileSize: number;
  tilesPerRow: number;
  variants: number[];
}

interface IItem {
  fenceDrawing?: IFenceDrawing;
  floorDrawing?: IFloorDrawing;
  kind: "bigCraftable" | "fence" | "floor" | "furniture" | "object";
  name: string;
  skinOrder: string[];
  skins: Partial<Record<string, IItemSkin>>;
}
