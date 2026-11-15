import { checkColorPaint } from "../../helpers/buildingColorPaint";
import {
  checkBuildingOrder,
  type IOrderRequest,
} from "../../helpers/buildingOrders";
import { checkPaint, type IPaintRequest } from "../../helpers/buildingPaint";
import type { IBuildingCheck } from "../../helpers/buildingPlacement";
import type { TBuildingRefusal } from "../../helpers/buildingRules";
import {
  checkFixedOrder,
  type IFixedUpgradeItem,
  isFixedUpgradeItem,
} from "../../helpers/fixedBuildingOrders";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import {
  findEarlyEnd,
  getShownPlanBuildings,
  type IEarlyEnd,
} from "../../helpers/shownDays";
import type { IRegion } from "./Farm.region";

// buildings, houseColorPaints and petBowlPaints are the plan as the click
// would leave it, so an upgrade preview shows the new tier, and a paint
// preview shows the new look or colours. earlyEnd is the end of the new
// building when a later thing ends it (⏳).
export interface IBuildingPreview {
  buildings: readonly IPlannedBuilding[];
  check: IBuildingCheck;
  earlyEnd?: IEarlyEnd;
  houseColorPaints?: readonly IPlannedColorPaint[];
  newBuilding?: IPlannedBuilding;
  petBowlPaints?: readonly IPlannedPaint[];
  refusal?: TBuildingRefusal;
}

export interface IPreviewState {
  currentItems: ICurrentItems;
  date: number;
  farmMap: IFarmMap;
  highlightedRegion?: IRegion;
  selectedItem?: ISelectedItem;
}

const toMapPlan = ({ currentItems, farmMap }: IPreviewState) => ({
  ...currentItems,
  farmMap,
});

function toOrderRequest(
  { currentItems, date, farmMap }: IPreviewState,
  { id, skin }: ISelectedItem,
  region: IRegion,
): IOrderRequest & IPaintRequest {
  return { buildingId: id, currentItems, date, farmMap, region, skin };
}

function getPaintPreview(
  { currentItems }: IPreviewState,
  request: IPaintRequest,
): IBuildingPreview | undefined {
  const paint = checkPaint(request);
  const change = paint?.change;

  return paint === undefined
    ? undefined
    : {
        buildings:
          change?.type === "building"
            ? change.buildings
            : (currentItems.currentBuildings ?? []),
        check: paint.check,
        ...(change?.type === "petBowl"
          ? { petBowlPaints: change.petBowlPaints }
          : {}),
        refusal: paint.refusal,
      };
}

function getColorPaintPreview(
  { currentItems, date, farmMap }: IPreviewState,
  { colors }: ISelectedItem,
  region: IRegion,
): IBuildingPreview | undefined {
  const paint = checkColorPaint({
    colors,
    currentItems,
    date,
    farmMap,
    region,
  });
  const change = paint?.change;

  return paint === undefined
    ? undefined
    : {
        buildings:
          change?.type === "building"
            ? change.buildings
            : (currentItems.currentBuildings ?? []),
        check: paint.check,
        ...(change?.type === "house"
          ? { houseColorPaints: change.houseColorPaints }
          : {}),
        refusal: paint.refusal,
      };
}

function getFixedPreview(
  { currentItems, date, farmMap }: IPreviewState,
  item: IFixedUpgradeItem,
  region: IRegion,
): IBuildingPreview | undefined {
  const order = checkFixedOrder({ currentItems, date, farmMap, item, region });

  return order === undefined
    ? undefined
    : {
        buildings: currentItems.currentBuildings ?? [],
        check: order.check,
        refusal: order.refusal,
      };
}

function findBuildingPreview(
  state: IPreviewState,
): IBuildingPreview | undefined {
  const { highlightedRegion, selectedItem } = state;

  if (highlightedRegion !== undefined && isFixedUpgradeItem(selectedItem)) {
    return getFixedPreview(state, selectedItem, highlightedRegion);
  }

  if (highlightedRegion !== undefined && selectedItem?.type === "paint") {
    return getColorPaintPreview(state, selectedItem, highlightedRegion);
  }

  if (highlightedRegion === undefined || selectedItem?.type !== "building") {
    return undefined;
  }

  const request = toOrderRequest(state, selectedItem, highlightedRegion);
  const paintPreview = getPaintPreview(state, request);

  if (paintPreview !== undefined) {
    return paintPreview;
  }

  const order = checkBuildingOrder(request);
  const isAllowed = order.refusal === undefined;
  const { click } = order;
  const newBuilding =
    isAllowed && click.type === "new" ? click.plannedBuilding : undefined;

  return {
    buildings:
      isAllowed && click.type === "upgrade" ? order.after : order.before,
    check: order.check,
    earlyEnd:
      newBuilding === undefined
        ? undefined
        : findEarlyEnd(toMapPlan(state), newBuilding),
    newBuilding,
    refusal: order.refusal,
  };
}

// The sprite and the tiles of the preview share 1 check, because the check
// reads the tiles on each day from the date, which is too slow to do 2 times
// in each frame. The buildings of the preview are drawn, so they are the
// buildings as they show.
export function getBuildingPreview(
  state: IPreviewState,
): IBuildingPreview | undefined {
  const preview = findBuildingPreview(state);

  return preview === undefined
    ? undefined
    : {
        ...preview,
        buildings: getShownPlanBuildings(toMapPlan(state), preview.buildings),
      };
}
