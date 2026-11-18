import { describeRefusal } from "../../helpers/buildingReasons";
import type { TBuildingRefusal } from "../../helpers/buildingRules";
import {
  describeEarlyEnds,
  describeEraseEnds,
} from "../../helpers/earlyEndReasons";
import { previewItems } from "../../helpers/itemPreview";
import { planRegionErase } from "../../helpers/regionErase";
import { getShownPlan } from "../../helpers/shownDays";
import { findSignTextOn } from "../../helpers/signText";
import type { ITooltipLine } from "../../helpers/tooltip";
import { pickAxe } from "./Farm.drag";
import {
  getBuildingPreview,
  type IBuildingPreview,
  type IPreviewState,
} from "./Farm.preview";
import type { IRegion } from "./Farm.region";

// tile is the tile under the cursor.
export interface IPlanNotice {
  lines: ITooltipLine[];
  tile: IFarmTile;
}

function describeRefusalOf(refusal: TBuildingRefusal): ITooltipLine[] {
  const line = describeRefusal(refusal);

  return line === undefined ? [] : [line];
}

// An erase ends no thing that it does not take, but for the held things whose
// holders it takes before their start day, and the tappers whose trees it
// keeps small.
function describeEraseEndsOf(
  { currentItems, date, farmMap }: IPreviewState,
  region: IRegion,
): ITooltipLine[] {
  return describeEraseEnds(
    planRegionErase(currentItems, farmMap, region, date).ends,
  );
}

function describeEarlyEndsOf(
  state: IPreviewState,
  region: IRegion,
  preview: IBuildingPreview | undefined,
): ITooltipLine[] {
  const { currentItems, date, farmMap, selectedItem } = state;

  if (selectedItem?.type === "tool" && selectedItem.id === pickAxe.id) {
    return describeEraseEndsOf(state, region);
  }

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

const signTextIcon = "🪧";

function describeSignText(
  { currentItems, date, farmMap }: IPreviewState,
  tile: IFarmTile,
): ITooltipLine[] {
  const text = findSignTextOn(
    getShownPlan({ ...currentItems, farmMap }).currentEquipment,
    tile,
    date,
  );

  return text === undefined ? [] : [{ icon: signTextIcon, text }];
}

// preview is the building preview of the same state, when the caller has it.
// A refused click puts nothing down, so only its reason shows. The text of a
// Text Sign under the cursor shows first.
export function getPlanNotice(
  state: IPreviewState,
  preview = getBuildingPreview(state),
): IPlanNotice | undefined {
  const { highlightedRegion } = state;
  const refusal = preview?.refusal;

  if (highlightedRegion === undefined) {
    return undefined;
  }

  const tile = { x: highlightedRegion.x1, y: highlightedRegion.y1 };
  const lines = [
    ...describeSignText(state, tile),
    ...(refusal === undefined
      ? describeEarlyEndsOf(state, highlightedRegion, preview)
      : describeRefusalOf(refusal)),
  ];

  return lines.length === 0 ? undefined : { lines, tile };
}
