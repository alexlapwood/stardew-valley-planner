// The building or the upgrade is on the plan from datePlaced, with no build
// days, so that the player can plan many buildings on any day.
interface IPlannedUpgrade {
  buildingId: string;
  datePlaced: number;
}

// The game has no skin id for the look with no skin, so the planner uses the
// id of the building for it.
interface IPlannedPaint {
  datePainted: number;
  skin: string;
}

// The values of the game's paint sliders (SV › BuildingPaintColor).
// lightness is in the range of the region in the building's paint data.
interface IPaintColor {
  hue: number;
  lightness: number;
  saturation: number;
}

// The keys are the region ids of the building's paint data. A region with no
// colour has no paint, as with the game's default button.
type TPaintColors = Partial<Record<string, IPaintColor>>;

// The colours that the building has from datePainted.
interface IPlannedColorPaint {
  colors: TPaintColors;
  datePainted: number;
}

// lightness is the place of the slider from 0 to 100, because each building
// has its own lightness range for a region, as the game does for a saved
// colour (SV › BuildingPaintMenu.receiveLeftClick).
interface IBrushColor {
  hue: number;
  lightness: number;
  saturation: number;
}

type TBrushColors = Partial<Record<string, IBrushColor>>;

// buildingId is the lowest tier. Each upgrade is the next tier, in order.
// skin is the look picked for the order, and each paint is a later change of
// look, in date order. Each colour paint is a later change of colours, in
// date order. A starter building is on the farm when the game starts, so the
// player does not pay for it (SV › Farm.onNewGame). dateDestroyed is the day
// of the erase that demolishes it.
interface IPlannedBuilding {
  buildingId: string;
  colorPaints?: IPlannedColorPaint[];
  dateDestroyed?: number;
  datePlaced: number;
  paints?: IPlannedPaint[];
  skin?: string;
  starter?: true;
  upgrades?: IPlannedUpgrade[];
  x: number;
  y: number;
}

// level is the house level from datePlaced. Each upgrade is the next level,
// in order.
interface IPlannedHouseUpgrade {
  datePlaced: number;
  level: number;
}

// datePlaced is the day of the Pantry bundle or the Joja payment.
interface IPlannedRepair {
  datePlaced: number;
}

interface IFarmItems<T> {
  [y: string]: {
    [x: string]: T;
  };
}

interface IFarmCrops extends IFarmItems<TPlantedItem[]> {}
interface IFarmEquipment extends IFarmItems<IInstalledEquipment[]> {}
interface IFarmFlooring extends IFarmItems<IInstalledEquipment[]> {}

interface IPlantedCrop {
  cropId: string;
  datePlanted: number;
  dateDestroyed?: number;
  type: "crop";
  x: number;
  y: number;
}

// A tree that startsGrown is a wild tree of the farm map that the game makes
// full-grown with the farm, also beside another full-grown tree. plantOrder
// is the place of a wild tree in the order that the wild trees went down in
// the plan, which the keys of the crops map do not keep. Of 2 wild trees side
// by side on 1 day, the earlier one grows (wildTreeGrowth). A wild tree with
// no plantOrder, such as a tree of the farm map, went down before the others.
interface IPlantedTree {
  dateDestroyed?: number;
  datePlanted: number;
  plantOrder?: number;
  startsGrown?: true;
  treeId: string;
  type: "tree";
  x: number;
  y: number;
}

// x and y are the top-left tile of the footprint, as the game keeps it
// (SV › GiantCrop).
interface IPlantedGiantCrop {
  dateDestroyed?: number;
  datePlanted: number;
  giantCropId: string;
  type: "giantCrop";
  x: number;
  y: number;
}

// A bush of the farm map, which the game makes with the farm, before the
// first day. The plan has no way to put a bush down. The game cannot cut a
// bush that is not destroyable (SV › Bush.isDestroyable), so no erase and no
// later thing ends it.
interface IPlantedBush extends IFarmBush {
  dateDestroyed?: number;
  datePlanted: number;
  type: "bush";
}

// A tree, a giant crop and a bush share the crops map with the crops.
type TPlantedItem =
  | IPlantedBush
  | IPlantedCrop
  | IPlantedGiantCrop
  | IPlantedTree;

// dateDestroyed is the day of the erase that ends the thing. The plan stores
// no other end, because a later thing on the tile ends it (shownDays).
type TFarmItem = TPlantedItem | IInstalledEquipment;

// The places of the parts of a plant in the parts of its skin (plantParts),
// as the game saves them (SV › RandomizedPlantFurniture.topIndex,
// middleIndex and bottomIndex).
interface IPlantPartIndexes {
  bottom: number;
  middle: number;
  top: number;
}

// The place of a thing in its holder. A table, a sign and an Item Pedestal
// each have 1 place for any thing that they take, and Rarecrow #126 and a
// mannequin have 1 place for a hat. A sprinkler has 1 place for a part and 1
// for a torch, a fence 1 for a torch, and a wild tree 1 for a tapper.
type THeldSlot = "hat" | "held" | "tapper" | "torch";

// turn is the place of the look of a thing, such as a piece of furniture or a
// mannequin, in the turns of its skin. The plan keeps no turn for the front,
// turns[0]. variant is the random look of a random floor (floorVariant). A
// thing with a slot is in a holder, and the plan keeps it on the top-left tile
// of the holder (holders). text is the text of a Text Sign on the ground
// (signText).
interface IInstalledEquipment {
  dateInstalled: number;
  dateDestroyed?: number;
  equipmentId: string;
  parts?: IPlantPartIndexes;
  skin: string;
  slot?: THeldSlot;
  text?: string;
  turn?: number;
  type: "equipment";
  variant?: number;
  x: number;
  y: number;
}

// The id of a house upgrade is its level. colors are the colours of the
// paint item. turn is the look of the thing in hand, as the plan keeps it
// (IInstalledEquipment). text is the text of a Text Sign in hand, as
// the user types it.
interface ISelectedItem {
  colors?: TBrushColors;
  id: string;
  skin?: string;
  text?: string;
  turn?: number;
  type:
    | "building"
    | "crop"
    | "equipment"
    | "giantCrop"
    | "greenhouseRepair"
    | "houseUpgrade"
    | "paint"
    | "tool"
    | "tree";
}
