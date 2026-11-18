import { getBushTiles, toPlanBush } from "./bushes";
import { isOnDay } from "./daySpan";
import { getDragTiles, type IDragRegion } from "./dragPlacement";
import { findInTheWay } from "./itemPlacement";
import {
  getNewThingDays,
  getShownDays,
  getShownPlan,
  type IPlanThings,
} from "./shownDays";

// The game cannot make a bush, and a bush that it cuts never grows back (SV ›
// Bush.dayUpdate, Object.placementAction), so a bush goes back only on its
// tile of the farm map. A bush that the game cannot cut never needs to come
// back.
export function getCuttableBushes({ bushes }: Pick<IFarmMap, "bushes">) {
  return bushes.filter(({ destroyable }) => destroyable);
}

export function hasCuttableBushes(
  farmMap: Pick<IFarmMap, "bushes"> | undefined,
) {
  return farmMap !== undefined && getCuttableBushes(farmMap).length > 0;
}

// The plan keeps no id for a bush of the farm map, so its bush in the plan is
// the bush of the same size on the same tile.
const isPlanBushOf =
  (mapBush: IFarmBush) =>
  (farmItem: TFarmItem): farmItem is IPlantedBush =>
    farmItem.type === "bush" &&
    farmItem.size === mapBush.size &&
    farmItem.x === mapBush.x &&
    farmItem.y === mapBush.y;

function findPlanBushes({ currentCrops }: IPlanThings, mapBush: IFarmBush) {
  return (currentCrops[mapBush.y]?.[mapBush.x] ?? []).filter(
    isPlanBushOf(mapBush),
  );
}

// A missing bush is a bush that the game can cut and that is not on the farm
// on the date: an erase took it out on day 0, or ended it on the date or
// before.
export function findMissingBushes(plan: IPlanThings, date: number) {
  return getCuttableBushes(plan.farmMap).filter(
    (mapBush) =>
      !findPlanBushes(plan, mapBush).some((planBush) =>
        isOnDay(getShownDays(plan, planBush), date),
      ),
  );
}

// A thing that starts on day 0 does not end a bush of day 0, so the bush needs
// its tiles free on day 0, as a new thing needs them on its start day
// (itemPlacement), and a later thing on its tiles ends it (shownDays). The
// bush that the put-back takes the place of is not in its way.
function canShowOn(plan: IPlanThings, bush: IPlantedBush, date: number) {
  return (
    findInTheWay(getShownPlan(plan), bush, isPlanBushOf(bush)) === undefined &&
    isOnDay(getNewThingDays(plan, bush), date)
  );
}

// bush is the bush that a put-back adds, from day 0. It is a new object, also
// for a bush that an erase ended, because the caches of the plan keep a
// result for as long as the objects that it was made from (shownDays). A red
// ghost would not show on the date, so the put-back skips it.
export interface IBushGhost {
  bush: IPlantedBush;
  isRed: boolean;
}

export function getBushGhosts(plan: IPlanThings, date: number): IBushGhost[] {
  return findMissingBushes(plan, date).map((mapBush) => {
    const bush = toPlanBush(mapBush);

    return { bush, isRed: !canShowOn(plan, bush, date) };
  });
}

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

function mapGhostTiles(ghosts: readonly IBushGhost[]) {
  const ghostByTile = new Map<string, IBushGhost>();

  ghosts.forEach((ghost) => {
    getBushTiles(ghost.bush).forEach((tile) => {
      ghostByTile.set(tileKey(tile), ghost);
    });
  });

  return ghostByTile;
}

// The row icon is a medium bush, so a click with no missing bush under it
// shows the box of a medium bush. A tile of that box on a ghost keeps the
// look of the ghost.
function getOffBush(
  start: IFarmTile | undefined,
  ghostByTile: ReadonlyMap<string, IBushGhost>,
) {
  if (start === undefined || ghostByTile.has(tileKey(start))) {
    return undefined;
  }

  const bush = toPlanBush({ destroyable: true, size: "medium", ...start });

  return {
    bush,
    tiles: getBushTiles(bush).filter((tile) => !ghostByTile.has(tileKey(tile))),
  };
}

// refusedTiles are the red tiles of the refused bushes, and gapTiles the
// other tiles of the box with no missing bush.
export interface IBushCheck {
  gapTiles: IFarmTile[];
  placed: IPlantedBush[];
  refused: IPlantedBush[];
  refusedTiles: IFarmTile[];
}

// The missing bushes are the only spots of the box, and a tile of a footprint
// finds its bush. As in a tree drag, the tile where the drag started always
// has a bush to check, so a click off the spots is refused, and a drag skips
// the other tiles with no spot.
export function checkBushesToPutBack(
  plan: IPlanThings,
  region: IDragRegion,
  date: number,
): IBushCheck {
  const ghostByTile = mapGhostTiles(getBushGhosts(plan, date));
  const dragTiles = getDragTiles(region);
  const offBush = getOffBush(dragTiles.at(0), ghostByTile);
  const offTiles = new Set((offBush?.tiles ?? []).map(tileKey));
  const isMarked = (tile: IFarmTile) =>
    ghostByTile.has(tileKey(tile)) || offTiles.has(tileKey(tile));
  const ghosts = [
    ...new Set(
      dragTiles.flatMap((tile) => ghostByTile.get(tileKey(tile)) ?? []),
    ),
  ];
  const redGhosts = ghosts.filter(({ isRed }) => isRed);

  return {
    gapTiles: dragTiles.filter((tile) => !isMarked(tile)),
    placed: ghosts.filter(({ isRed }) => !isRed).map(({ bush }) => bush),
    refused: [
      ...(offBush === undefined ? [] : [offBush.bush]),
      ...redGhosts.map(({ bush }) => bush),
    ],
    refusedTiles: [
      ...(offBush?.tiles ?? []),
      ...redGhosts.flatMap(({ bush }) => getBushTiles(bush)),
    ],
  };
}

// The bush takes the place of the bush that an erase ended, so the tile keeps
// 1 bush.
export function putBackBushes(
  crops: IFarmCrops,
  bushes: readonly IPlantedBush[],
): IFarmCrops {
  const putBack: IFarmCrops = { ...crops };

  bushes.forEach((bush) => {
    const isOldBush = isPlanBushOf(bush);
    const tileItems = putBack[bush.y]?.[bush.x] ?? [];
    const kept: TPlantedItem[] = tileItems.filter(
      (farmItem) => !isOldBush(farmItem),
    );
    const oldPlace = tileItems.findIndex(isOldBush);

    putBack[bush.y] = {
      ...putBack[bush.y],
      [bush.x]: kept.toSpliced(
        oldPlace === -1 ? kept.length : oldPlace,
        0,
        bush,
      ),
    };
  });

  return putBack;
}
