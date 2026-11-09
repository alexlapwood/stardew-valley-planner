import { getBuildingsNextChange } from "../../helpers/buildingNextChange";
import { getSeasonName } from "../../helpers/date";
import { getDefaultBuildings } from "../../helpers/defaultBuildings";
import { getFarmLooksOn } from "../../helpers/farmLooks";
import { getHouseLook } from "../../helpers/houseUpgrades";
import { earliestChange } from "../../helpers/mapFrames";
import { toPreviewBuilding } from "../../helpers/plannedBuildings";
import {
  getDrawnBuildingsOn,
  type IBuildScene,
} from "../../helpers/renderBuildingSites";
import { getPassesNextChange } from "../../helpers/renderFarmMap";
import { getShownPlanBuildings } from "../../helpers/shownDays";
import type { IBuildingPreview } from "./Farm.preview";

// buildings are the buildings that the plan stores, and crops and equipment
// are the things that can end them early (shownDays).
export interface IPlanBuildings {
  buildingPreview?: IBuildingPreview;
  buildings: readonly IPlannedBuilding[];
  crops: IFarmCrops;
  date: number;
  equipment: IFarmEquipment;
  greenhouseRepair?: IPlannedRepair;
  houseColorPaints?: readonly IPlannedColorPaint[];
  houseUpgrades?: readonly IPlannedHouseUpgrade[];
  petBowlPaints?: readonly IPlannedPaint[];
}

export function getFixedLooks(
  plan: IPlanBuildings,
  buildingPreview: IBuildingPreview | undefined,
  { house }: IBuildScene,
): IFarmLooks {
  const looks = getFarmLooksOn(
    {
      currentGreenhouseRepair: plan.greenhouseRepair,
      currentHouseColorPaints:
        buildingPreview?.houseColorPaints ?? plan.houseColorPaints,
      currentHouseUpgrades: plan.houseUpgrades,
      currentPetBowlPaints:
        buildingPreview?.petBowlPaints ?? plan.petBowlPaints,
    },
    plan.date,
  );

  return house === undefined
    ? looks
    : { ...looks, house: getHouseLook(house.level) };
}

// The buildings of the preview are already the buildings as they show. They
// have the upgrade or the paint of the preview, and not the new building in
// hand.
export function getPlanBuildingsShown(
  { buildings, crops, date, equipment }: IPlanBuildings,
  buildingPreview: IBuildingPreview | undefined,
  buildScene: IBuildScene,
) {
  const shown =
    buildingPreview?.buildings ??
    getShownPlanBuildings({
      currentBuildings: buildings,
      currentCrops: crops,
      currentEquipment: equipment,
    });

  return getDrawnBuildingsOn(shown, date, buildScene);
}

// The preview has a new building only where all its tiles are good.
export function getHandBuildings(
  buildingPreview: IBuildingPreview | undefined,
) {
  const newBuilding = buildingPreview?.newBuilding;

  return newBuilding === undefined ? [] : [toPreviewBuilding(newBuilding)];
}

function getShownBuildings(
  plan: IPlanBuildings,
  buildingPreview: IBuildingPreview | undefined,
  buildScene: IBuildScene,
) {
  return [
    ...getPlanBuildingsShown(plan, buildingPreview, buildScene),
    ...getHandBuildings(buildingPreview),
  ];
}

const noBuilds: IBuildScene = { built: new Set(), sites: [], upgrading: [] };

// The build animations keep their own clock, so this clock takes the
// buildings as they are when no build plays.
export function getPlanNextChange(map: IFarmMap, plan: IPlanBuildings) {
  const { buildingPreview } = plan;
  const looks = getFixedLooks(plan, buildingPreview, noBuilds);

  return earliestChange([
    getPassesNextChange(map, ["front", "above"]),
    getBuildingsNextChange(
      [
        ...getDefaultBuildings(map, looks),
        ...getShownBuildings(plan, buildingPreview, noBuilds),
      ],
      getSeasonName(plan.date),
    ),
  ]);
}
