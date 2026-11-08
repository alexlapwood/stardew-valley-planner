import { eraseRepairOn } from "./greenhouseRepair";
import {
  eraseHouseUpgradeOn,
  farmhouseId,
  keepShownHouseColorPaints,
} from "./houseUpgrades";
import type { ICurrentItems } from "./itemPlacement";
import { getFootprintTiles } from "./plannedBuildings";

export type TFixedSpot = "farmhouse" | "greenhouse";

// tiles are the footprints of the fixed buildings that the erase changes.
export interface IFixedErase {
  greenhouseRepair?: IPlannedRepair;
  houseColorPaints: readonly IPlannedColorPaint[];
  houseUpgrades: readonly IPlannedHouseUpgrade[];
  tiles: IFarmTile[];
}

function getSpotTiles(buildingId: string, { x, y }: IFarmSpot) {
  return getFootprintTiles({ buildingId, x, y });
}

// The game cannot demolish the farmhouse or the greenhouse, so an erase only
// takes back a house upgrade on its date, or the greenhouse repair from its
// date.
export function getErasableSpots(
  { currentGreenhouseRepair, currentHouseUpgrades = [] }: ICurrentItems,
  date: number,
): TFixedSpot[] {
  return [
    ...(eraseHouseUpgradeOn(currentHouseUpgrades, date) === currentHouseUpgrades
      ? []
      : ["farmhouse" as const]),
    ...(eraseRepairOn(currentGreenhouseRepair, date) === currentGreenhouseRepair
      ? []
      : ["greenhouse" as const]),
  ];
}

// The erase of a house upgrade takes out the paint that only the levels that
// it takes back could show.
export function planFixedErase(
  {
    currentGreenhouseRepair,
    currentHouseColorPaints = [],
    currentHouseUpgrades = [],
  }: ICurrentItems,
  { spots }: IFarmMap,
  erasedSpots: ReadonlySet<TFixedSpot>,
  date: number,
): IFixedErase {
  const houseUpgrades = erasedSpots.has("farmhouse")
    ? eraseHouseUpgradeOn(currentHouseUpgrades, date)
    : currentHouseUpgrades;
  const greenhouseRepair = erasedSpots.has("greenhouse")
    ? eraseRepairOn(currentGreenhouseRepair, date)
    : currentGreenhouseRepair;

  return {
    greenhouseRepair,
    houseColorPaints:
      houseUpgrades === currentHouseUpgrades
        ? currentHouseColorPaints
        : keepShownHouseColorPaints(
            currentHouseColorPaints,
            houseUpgrades,
            date,
          ),
    houseUpgrades,
    tiles: [
      ...(houseUpgrades === currentHouseUpgrades
        ? []
        : getSpotTiles(farmhouseId, spots.farmhouse)),
      ...(greenhouseRepair === currentGreenhouseRepair
        ? []
        : getSpotTiles("greenhouse", spots.greenhouse)),
    ],
  };
}
