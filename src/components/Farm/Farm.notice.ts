import { describeRefusal } from "../../helpers/buildingReasons";
import type { TBuildingRefusal } from "../../helpers/buildingRules";
import { describeEarlyEnds } from "../../helpers/earlyEndReasons";
import { previewItems } from "../../helpers/itemPreview";
import { getShownPlan } from "../../helpers/shownDays";
import { findSignTextOn } from "../../helpers/signText";
import type { ITooltipLine } from "../../helpers/tooltip";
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
