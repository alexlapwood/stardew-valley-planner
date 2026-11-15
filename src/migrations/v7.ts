import { getBushTiles, toPlanBush } from "../helpers/bushes";
import { isInSpot } from "../helpers/defaultBuildings";
import type { TFarmId } from "../helpers/farmMapLoader";
import { getFarmItemsOn } from "../helpers/furniture";
import { getDoorTile, getFootprint } from "../helpers/plannedBuildings";
import { getStartDay } from "../helpers/planThings";
import type { IBadItem, IFarmData } from "../state/farmData";

// Version 7 keeps the bushes of the farm map as things of the plan, in the
// crops, as the trees and the grass of the map. An older file has them as a
// layer of the map, and keeps the days of the erases that cut them in
// cutBushes. The file has no farm map, so this step runs when the plan loads,
// with the bushes of its farm, and not in migratePlanFile. The plan shows the
// same bushes on the same days after the step.

// x and y are the first tile of a bush of the farm map, which is not on the
// farm from dateCut.
export interface IBushCut {
  dateCut: number;
  x: number;
  y: number;
}

export type TLoadFarmBushes = (
  farm: TFarmId,
) => Promise<Pick<IFarmMap, "bushes">>;

const cutsPath = "cutBushes";

function isWholeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function toCut(value: unknown): IBushCut | undefined {
  return typeof value === "object" &&
    value !== null &&
    "dateCut" in value &&
    typeof value.dateCut === "number" &&
    "x" in value &&
    isWholeNumber(value.x) &&
    "y" in value &&
    isWholeNumber(value.y)
    ? { dateCut: value.dateCut, x: value.x, y: value.y }
    : undefined;
}

const isAt =
  ({ x, y }: IFarmTile) =>
  (tile: IFarmTile | undefined) =>
    tile?.x === x && tile.y === y;

// The read of the file has no farm map, so it checks only the shape of each
// cut, and migrateToV7 checks the cuts against the bushes of the farm.
export function readBushCuts(value: unknown) {
  const badItems: IBadItem[] = [];
  const cuts: IBushCut[] = [];

  if (value !== undefined && !Array.isArray(value)) {
    badItems.push({ path: cutsPath, value });
  }

  const entries: readonly unknown[] = Array.isArray(value) ? value : [];

  entries.forEach((entry, index) => {
    const cut = toCut(entry);

    if (cut === undefined || cuts.some(isAt(cut))) {
      badItems.push({ path: `${cutsPath}[${index}]`, value: entry });
    } else {
      cuts.push(cut);
    }
  });

  return { badItems, cuts };
}

// The game cannot cut a bush that is not destroyable (SV ›
// Bush.isDestroyable).
function findBadCuts(
  cuts: readonly IBushCut[],
  bushes: readonly IFarmBush[],
): IBadItem[] {
  return cuts.flatMap((cut, index) =>
    bushes.some((bush) => bush.destroyable && isAt(cut)(bush))
      ? []
      : [{ path: `${cutsPath}[${index}]`, value: cut }],
  );
}

// A bush of the layer refused the things of the plan on its tiles, and a
// building with the tile below its door there, but a plan from before that
// rule can have them. Such a bush showed until the first day of the first of
// them.
function findFirstStart(
  bush: IFarmBush,
  { buildings, crops, equipment }: IFarmData,
) {
  const starts = getBushTiles(bush).flatMap((tile) =>
    [
      ...getFarmItemsOn(
        { currentCrops: crops, currentEquipment: equipment },
        tile,
      ),
      ...buildings.filter(
        (plannedBuilding) =>
          isInSpot(getFootprint(plannedBuilding), tile.x, tile.y) ||
          isAt(tile)(getDoorTile(plannedBuilding)),
      ),
    ].map(getStartDay),
  );

  return starts.length === 0 ? undefined : Math.min(...starts);
}

const earliest = (...days: (number | undefined)[]) => {
  const known = days.filter((day): day is number => day !== undefined);

  return known.length === 0 ? undefined : Math.min(...known);
};

function findEnd(bush: IFarmBush, cuts: readonly IBushCut[], data: IFarmData) {
  return bush.destroyable
    ? earliest(cuts.find(isAt(bush))?.dateCut, findFirstStart(bush, data))
    : undefined;
}

// A bush that ends on day 0 never shows, so it does not go in the plan.
export function migrateToV7<T extends IFarmData>(
  data: T,
  cuts: readonly IBushCut[],
  bushes: readonly IFarmBush[],
): { badItems: IBadItem[]; data: T } {
  const crops: IFarmCrops = { ...data.crops };

  bushes.forEach((bush) => {
    const end = findEnd(bush, cuts, data);

    if (end !== undefined && end <= 0) {
      return;
    }

    const row = { ...crops[bush.y] };

    row[bush.x] = [toPlanBush(bush, end), ...(row[bush.x] ?? [])];
    crops[bush.y] = row;
  });

  return { badItems: findBadCuts(cuts, bushes), data: { ...data, crops } };
}

// bushCuts are only for a file from before version 7. A plan of version 7
// has its bushes, so it never gets the bushes of the map again, also when an
// erase took one out. An older plan does not open when its map does not
// load, so that it stays as it is.
export async function loadToV7<T extends IFarmData>(
  data: T,
  bushCuts: readonly IBushCut[] | undefined,
  loadFarmBushes: TLoadFarmBushes,
): Promise<{ badItems: IBadItem[]; data: T } | undefined> {
  if (bushCuts === undefined) {
    return { badItems: [], data };
  }

  const farmBushes = await loadFarmBushes(data.farm).catch((error: unknown) => {
    console.error(`Could not load the map of the ${data.farm} farm.`, error);
  });

  return farmBushes === undefined
    ? undefined
    : migrateToV7(data, bushCuts, farmBushes.bushes);
}
