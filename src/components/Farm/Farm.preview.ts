import { checkColorPaint } from "../../helpers/buildingColorPaint";
import {
  checkBuildingOrder,
  type IOrderRequest,
} from "../../helpers/buildingOrders";
import { checkPaint, type IPaintRequest } from "../../helpers/buildingPaint";
import type { IBuildingCheck } from "../../helpers/buildingPlacement";
import { describeRefusal } from "../../helpers/buildingReasons";
import type { TBuildingRefusal } from "../../helpers/buildingRules";
import { describeEarlyEnds } from "../../helpers/earlyEndReasons";
import {
  checkFixedOrder,
  type IFixedUpgradeItem,
  isFixedUpgradeItem,
} from "../../helpers/fixedBuildingOrders";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import { previewItems } from "../../helpers/itemPreview";
import {
  findEarlyEnd,
  getShownPlanBuildings,
  type IEarlyEnd,
} from "../../helpers/shownDays";
import type { ITooltipLine } from "../../helpers/tooltip";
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

// tile is the tile under the cursor.
export interface IPlanNotice {
  lines: ITooltipLine[];
  tile: IFarmTile;
}

export interface IPreviewState {
  currentItems: ICurrentItems;
  date: number;
  farmMap: IFarmMap;
  highlightedRegion?: IRegion;
  selectedItem?: ISelectedItem;
}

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
        : findEarlyEnd(state.currentItems, newBuilding),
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
        buildings: getShownPlanBuildings(state.currentItems, preview.buildings),
      };
}

function describeRefusalOf(refusal: TBuildingRefusal): ITooltipLine[] {
  const line = describeRefusal(refusal);

  return line === undefined ? [] : [line];
}

function describeEarlyEndsOf(
  state: IPreviewState,
  region: IRegion,
  preview: IBuildingPreview | undefined,
): ITooltipLine[] {
  const { currentItems, date, farmMap, selectedItem } = state;

  if (preview?.newBuilding !== undefined) {
    return preview.earlyEnd === undefined
      ? []
      : describeEarlyEnds([preview.newBuilding], [preview.earlyEnd], date);
  }

  const items =
    selectedItem === undefined
      ? undefined
      : previewItems({ currentItems, date, farmMap, region, selectedItem });

  return items === undefined
    ? []
    : describeEarlyEnds(items.placed, items.earlyEnds, date);
}

// preview is the building preview of the same state, when the caller has it.
// A refused click puts nothing down, so only its reason shows.
export function getPlanNotice(
  state: IPreviewState,
  preview = getBuildingPreview(state),
): IPlanNotice | undefined {
  const { highlightedRegion } = state;
  const refusal = preview?.refusal;

  if (highlightedRegion === undefined) {
    return undefined;
  }

  const lines =
    refusal === undefined
      ? describeEarlyEndsOf(state, highlightedRegion, preview)
      : describeRefusalOf(refusal);

  return lines.length === 0
    ? undefined
    : { lines, tile: { x: highlightedRegion.x1, y: highlightedRegion.y1 } };
}
