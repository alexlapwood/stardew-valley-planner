import { getBuildingsNextChange } from "../../helpers/buildingNextChange";
import {
  getCrabPotsNextChange,
  getShownBobbingPots,
  isBobbingPot,
  toBobbingPot,
} from "../../helpers/crabPotClock";
import { getCrabPotOverlayNextChange } from "../../helpers/crabPotOverlay";
import { isCrabPotInHand } from "../../helpers/crabPots";
import { getSeasonName } from "../../helpers/date";
import { getDefaultBuildings } from "../../helpers/defaultBuildings";
import { getFarmLooksOn } from "../../helpers/farmLooks";
import { getHouseLook } from "../../helpers/houseUpgrades";
import { previewItems } from "../../helpers/itemPreview";
import {
  getCursesNextChange,
  getShownCursedMannequins,
  isCursedMannequin,
  isCursedMannequinInHand,
  toClockMannequin,
} from "../../helpers/mannequinCurseClock";
import { earliestChange } from "../../helpers/mapFrames";
import { toPreviewBuilding } from "../../helpers/plannedBuildings";
import {
  getPrismaticNextChange,
  hasShownPrismatic,
  isPrismatic,
  isPrismaticInHand,
} from "../../helpers/prismaticHats";
import {
  getDrawnBuildingsOn,
  type IBuildScene,
} from "../../helpers/renderBuildingSites";
import { getPassesNextChange } from "../../helpers/renderFarmMap";
import { getShownPlanBuildings } from "../../helpers/shownDays";
import {
  getFlamesNextChange,
  getItemFlame,
  getShownFlames,
  getThingFlame,
} from "../../helpers/torchFlame";
import type { IBuildingPreview, IPreviewState } from "./Farm.preview";

// buildings are the buildings that the plan stores, and crops and equipment
// are the things that can end them early (shownDays).
export interface IPlanBuildings {
  buildingPreview?: IBuildingPreview;
  buildings: readonly IPlannedBuilding[];
  crops: IFarmCrops;
  date: number;
  equipment: IFarmEquipment;
  farmMap: IFarmMap;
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
  { buildings, crops, date, equipment, farmMap }: IPlanBuildings,
  buildingPreview: IBuildingPreview | undefined,
  buildScene: IBuildScene,
) {
  const shown =
    buildingPreview?.buildings ??
    getShownPlanBuildings({
      currentBuildings: buildings,
      currentCrops: crops,
      currentEquipment: equipment,
      farmMap,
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

function toPlanBuildings(
  { currentItems, date, farmMap }: IPreviewState,
  buildingPreview: IBuildingPreview | undefined,
): IPlanBuildings {
  return {
    buildingPreview,
    buildings: currentItems.currentBuildings ?? [],
    crops: currentItems.currentCrops,
    date,
    equipment: currentItems.currentEquipment,
    farmMap,
    greenhouseRepair: currentItems.currentGreenhouseRepair,
    houseColorPaints: currentItems.currentHouseColorPaints,
    houseUpgrades: currentItems.currentHouseUpgrades,
    petBowlPaints: currentItems.currentPetBowlPaints,
  };
}

const movesInHand = (item: ISelectedItem | undefined) =>
  getItemFlame(item) !== undefined ||
  isCrabPotInHand(item) ||
  isPrismaticInHand(item) ||
  isCursedMannequinInHand(item);

// A torch, a crab pot, a Prismatic hat or a cursed mannequin in hand shows
// only on the tiles that take it, not on a red tile (getHandItems), and with
// the flame, the bob or the curse of the place where it goes. The check of the
// tiles is slow, so the clock does it only for a thing in hand that moves.
function getMovingInHand({
  currentItems,
  date,
  farmMap,
  highlightedRegion,
  selectedItem,
}: IPreviewState) {
  if (
    !movesInHand(selectedItem) ||
    highlightedRegion === undefined ||
    selectedItem === undefined
  ) {
    return [];
  }

  const preview = previewItems({
    currentItems,
    date,
    farmMap,
    region: highlightedRegion,
    selectedItem,
  });

  return (preview?.placed ?? []).flatMap((thing) =>
    thing.type === "equipment" ? [thing] : [],
  );
}

function getMotionNextChange(state: IPreviewState) {
  const { currentItems, date, farmMap } = state;
  const plan = { ...currentItems, farmMap };
  const inHand = getMovingInHand(state);
  const flames = inHand.flatMap((thing) => getThingFlame(thing) ?? []);
  const pots = [
    ...getShownBobbingPots(plan, date),
    ...inHand.filter(isBobbingPot),
  ];

  return earliestChange([
    getFlamesNextChange([...getShownFlames(plan, date), ...flames]),
    getCrabPotsNextChange(pots.map((pot) => toBobbingPot(pot, farmMap.water))),
    getCrabPotOverlayNextChange(farmMap, pots),
    getPrismaticNextChange(
      inHand.some(isPrismatic) || hasShownPrismatic(plan, date),
    ),
    getCursesNextChange([
      ...getShownCursedMannequins(plan, date),
      ...inHand.filter(isCursedMannequin).map(toClockMannequin),
    ]),
  ]);
}

// The build animations keep their own clock, so this clock takes the
// buildings as they are when no build plays. A flame, a bob or the bank over
// a pot, a prismatic colour or a curse changes the plan only while a torch, a
// crab pot, a Prismatic hat or a cursed mannequin shows, so they set no timer
// when none shows.
export function getPlanNextChange(
  state: IPreviewState,
  buildingPreview: IBuildingPreview | undefined,
) {
  const { farmMap } = state;
  const plan = toPlanBuildings(state, buildingPreview);
  const looks = getFixedLooks(plan, buildingPreview, noBuilds);

  return earliestChange([
    getPassesNextChange(farmMap, ["front", "above"]),
    getBuildingsNextChange(
      [
        ...getDefaultBuildings(farmMap, looks),
        ...getShownBuildings(plan, buildingPreview, noBuilds),
      ],
      getSeasonName(plan.date),
    ),
    getMotionNextChange(state),
  ]);
}
