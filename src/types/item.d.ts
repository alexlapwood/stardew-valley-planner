interface IItemRange {
  radius: number;
  shape: "circle" | "diamond" | "tiles";
  tiles?: TTileOffset[];
}

// A fence that is not a gate holds 1 torch
// (SV › Fence.performObjectDropInAction).
interface IFenceSkin {
  block: TSpriteRect;
  gate: boolean;
  torch?: IFenceTorch;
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

// Where a mannequin draws its hat in a turn. look is the look of the hat: 0
// front, 1 right, 2 left, 3 back, each 20 pixels below the one before it in
// the atlas, from the sprite of the hat. offset is from the top-left of the
// sprite of the turn (SV › FarmerRenderer.drawHairAndAccesories).
interface IHatPlace {
  look: number;
  offset: TPixelOffset;
}

// Where a cursed mannequin draws its eyes in a turn. offset is from the
// top-left of the sprite of the turn, and width is the pixels of each frame
// that show, from its left (SV › Objects.Mannequin.draw).
interface IEyesPlace {
  offset: TPixelOffset;
  width: number;
}

// A look of a piece of furniture or a mannequin that the player can turn. The
// game draws a flipped look as the sprite mirrored (SV › Furniture.draw).
// arms are the arms of the stand-in farmer that a mannequin draws over its hat
// in this look, in a sprite of the size of sprite that goes in the same place
// (SV › FarmerRenderer.draw).
interface IItemTurn {
  arms?: TSpriteRect;
  eyes?: IEyesPlace;
  flipped?: true;
  hat?: IHatPlace;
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

// A cursed mannequin now and then shows its eyes, which play their frames in a
// loop (SV › Objects.Mannequin.draw).
interface IItemCurse {
  eyeFrameMs: number;
  eyeFrames: TSpriteRect[];
}

// The splash that a crab pot starts at the top of each bob, which plays its
// frames 1 time (SV › Objects.CrabPot.draw). offset is from the top-left of
// the pot with no bob. The splash starts at scale pixels for each pixel of its
// frames, with its top-left in place, and on each update of the game its
// scale grows by scaleChange and its alpha, which starts at 1, fades by
// alphaFade (SV › TemporaryAnimatedSprite.update).
interface IItemSplash {
  alphaFade: number;
  frameMs: number;
  frames: TSpriteRect[];
  offset: TPixelOffset;
  scale: number;
  scaleChange: number;
}

// A table holds 1 thing, and draws a shadow under an object that it holds,
// but not under a piece of furniture. heldLow draws the thing lower, on a
// tea table (SV › Furniture.performObjectDropInAction, Furniture.draw).
interface IItemTable {
  heldLow?: true;
  heldShadow: TSpriteRect;
}

// An Item Pedestal holds 1 object, and draws a shadow under a small object
// (SV › Objects.ItemPedestal.draw, Object.draw).
interface IItemPedestal {
  heldShadow: TSpriteRect;
}

// A tapper goes only on a wild tree, and its product takes the days of the
// tree times daysMultiplier (SV › Tree.TryGetTapperOutput).
interface IItemTapper {
  daysMultiplier: number;
}

// size is the box of a piece of furniture in tiles, in its default turn. The
// game draws the sprite with its bottom-left corner on the bottom-left corner
// of the box (SV › Furniture.updateDrawPosition). turns are the looks of a
// thing that turns, in the order of the game (SV › Furniture.rotate,
// Objects.Mannequin.checkForAction), and turns[0] is the front: the sprite and
// the size of the skin. A heldOnly
// object or hat goes only in a holder, such as a table, because the game does
// not leave it on the ground. A sign holds 1 item of any kind
// (SV › Objects.Sign.checkForAction), and onPedestal marks the items that an
// Item Pedestal takes. A Text Sign holds text, and with text it shows
// textSprite, not sprite, which is the empty sign
// (SV › Object.CheckForActionOnTextSign). A scarecrow that wearsHat holds 1
// hat (SV › Object.CheckForActionOnScarecrow), and so does a mannequin, which
// draws it where the turn says (SV › Objects.Mannequin.draw), and a cursed
// mannequin has a curse. A sprinkler
// holds a part and a torch, and heldTorch is on the torch that it takes. A
// crabPot goes only on the water tiles that take it (crabPots). A flavoured
// object draws in its own colours (SV › Objects.ColoredObject.drawInMenu),
// and a torch object on the ground draws torch, not sprite (SV › Torch.draw).
// A starter puts down full grass of its grass type, and is not left on the
// tile (SV › Object.placementAction).
interface IItemSkin {
  buy?: Partial<Record<string, IShopOffer>>;
  crabPot?: true;
  crowRange?: IItemRange;
  curse?: IItemCurse;
  fence?: IFenceSkin;
  flame?: IItemFlame;
  flavoured?: true;
  floor?: IFloorSkin;
  flowerRange?: IItemRange;
  grass?: TGrassType;
  heldOnly?: true;
  heldTorch?: IHeldTorch;
  icon: TSpriteRect;
  itemId: string;
  mannequin?: true;
  name: string;
  onPedestal?: true;
  passable?: boolean;
  pedestal?: IItemPedestal;
  plantParts?: IPlantParts;
  prismatic?: true;
  sign?: true;
  size?: { height: number; width: number };
  splash?: IItemSplash;
  sprinkler?: IItemSprinkler;
  sprite?: TSpriteRect;
  spritesBySeason?: Partial<Record<string, TSpriteRect>>;
  table?: IItemTable;
  tapper?: IItemTapper;
  textSprite?: TSpriteRect;
  torch?: IHeldTorch;
  turns?: IItemTurn[];
  waterRange?: IItemRange;
  wearsHat?: true;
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
  kind:
    | "bigCraftable"
    | "fence"
    | "floor"
    | "furniture"
    | "grass"
    | "hat"
    | "object";
  name: string;
  skinOrder: string[];
  skins: Partial<Record<string, IItemSkin>>;
}
