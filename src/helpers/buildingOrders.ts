import { checkBuildingToPlace, type IBuildingCheck } from "./buildingPlacement";
import { findLimitRefusal, type TBuildingRefusal } from "./buildingRules";
import { withSkin } from "./buildingSkins";
import { getTierOn } from "./buildingTiers";
import type { IDragRegion } from "./dragPlacement";
import type { ICurrentItems } from "./itemPlacement";
import {
  getBuildingClick,
  getFootprintTiles,
  replaceBuilding,
  type TBuildingClick,
} from "./plannedBuildings";
import { getShownDays, getShownPlanBuildings } from "./shownDays";

export interface IOrderRequest {
  buildingId: string;
  currentItems: ICurrentItems;
  date: number;
  farmMap: IFarmMap;
  region: IDragRegion;
  skin?: string;
}

// after is the plan as the click would leave it.
interface IClickChange {
  after: readonly IPlannedBuilding[];
  before: readonly IPlannedBuilding[];
  click: TBuildingClick;
}

export interface IBuildingOrder extends IClickChange {
  check: IBuildingCheck;
  refusal?: TBuildingRefusal;
}

// The game does not check the tiles for an upgrade, because the higher tier
// has the same footprint (SV › CarpenterMenu.receiveLeftClick).
export function footprintCheck(
  plannedBuilding: Pick<IPlannedBuilding, "buildingId" | "x" | "y">,
  fits: boolean,
): IBuildingCheck {
  const footprint = getFootprintTiles(plannedBuilding);

  return {
    blockedTiles: fits ? [] : footprint,
    fits,
    freeTiles: fits ? footprint : [],
  };
}

function planClick({
  buildingId,
  currentItems,
  date,
  region,
  skin,
}: IOrderRequest): IClickChange {
  const before = currentItems.currentBuildings ?? [];
  const click = getBuildingClick(before, buildingId, region, date, (building) =>
    getShownDays(currentItems, building),
  );

  if (click.type === "new") {
    const plannedBuilding = withSkin(click.plannedBuilding, skin);

    return {
      after: [...before, plannedBuilding],
      before,
      click: { ...click, plannedBuilding },
    };
  }

  return {
    after:
      click.upgraded === undefined
        ? before
        : replaceBuilding(before, click.target, click.upgraded),
    before,
    click,
  };
}

// A limit counts each building only on the days that it shows.
function findShownLimitRefusal(
  currentItems: ICurrentItems,
  { after, before }: IClickChange,
) {
  return findLimitRefusal(
    getShownPlanBuildings(currentItems, before),
    getShownPlanBuildings(currentItems, after),
  );
}

function checkUpgrade(
  { buildingId, currentItems, date }: IOrderRequest,
  change: IClickChange,
  click: Extract<TBuildingClick, { type: "upgrade" }>,
): IBuildingOrder {
  const refusal: TBuildingRefusal | undefined =
    click.upgraded === undefined
      ? {
          fromId: getTierOn(click.target, date).buildingId,
          type: "upgrade",
          upgradeId: buildingId,
        }
      : findShownLimitRefusal(currentItems, change);

  return {
    ...change,
    check: footprintCheck(click.target, refusal === undefined),
    refusal,
  };
}

// The tiles come first, because they are about the spot under the cursor.
export function checkBuildingOrder(request: IOrderRequest): IBuildingOrder {
  const change = planClick(request);
  const { click } = change;

  if (click.type === "upgrade") {
    return checkUpgrade(request, change, click);
  }

  const check = checkBuildingToPlace(
    click.plannedBuilding,
    request.currentItems,
    request.farmMap,
  );

  if (check.blocker !== undefined) {
    return {
      ...change,
      check,
      refusal: { blocker: check.blocker, type: "tile" },
    };
  }

  const refusal = findShownLimitRefusal(request.currentItems, change);

  return refusal === undefined
    ? { ...change, check }
    : {
        ...change,
        check: footprintCheck(click.plannedBuilding, false),
        refusal,
      };
}
