import { touchesRegion } from "./buildingErase";
import {
  findCut,
  getBushFootprint,
  getBushTiles,
  isBushHereOn,
} from "./bushes";
import type { IDragRegion } from "./dragPlacement";
import type { ICurrentItems } from "./itemPlacement";
import { getBushCutDay, getShownPlan, type IPlanThings } from "./shownDays";

// cutTiles are the tiles of the bushes that the erase cuts, and backTiles are
// the tiles of the cut bushes that it gives back.
export interface IBushErase {
  backTiles: IFarmTile[];
  cutBushes: readonly ICutBush[];
  cutTiles: IFarmTile[];
}

function setCut(
  cutBushes: readonly ICutBush[],
  { x, y }: IFarmTile,
  dateCut: number | undefined,
) {
  const others = cutBushes.filter((cut) => cut.x !== x || cut.y !== y);

  return dateCut === undefined ? others : [...others, { dateCut, x, y }];
}

// The erase cuts a bush that is on the farm on the date, and gives back a
// bush that goes on the date, unless a thing that the erase leaves (after)
// starts on its tiles on that date. The game cannot cut a bush that is not
// destroyable (Bush.isDestroyable), so the erase leaves it.
export function planBushErase(
  farmMap: IFarmMap,
  currentItems: ICurrentItems,
  region: IDragRegion,
  date: number,
  after: IPlanThings = currentItems,
): IBushErase {
  const before = currentItems.currentCutBushes ?? [];
  const shownCuts = getShownPlan(currentItems, farmMap).currentCutBushes ?? [];
  const erase: IBushErase = { backTiles: [], cutBushes: before, cutTiles: [] };

  farmMap.bushes
    .filter(
      (bush) =>
        bush.destroyable && touchesRegion(getBushFootprint(bush), region),
    )
    .forEach((bush) => {
      if (isBushHereOn(bush, shownCuts, date)) {
        erase.cutBushes = setCut(erase.cutBushes, bush, date);
        erase.cutTiles.push(...getBushTiles(bush));
        return;
      }

      const cutAfter = getBushCutDay(after, farmMap, bush);

      if (
        findCut(shownCuts, bush)?.dateCut !== date ||
        (cutAfter !== undefined && cutAfter <= date)
      ) {
        return;
      }

      if (findCut(before, bush)?.dateCut === date) {
        erase.cutBushes = setCut(erase.cutBushes, bush, undefined);
      }

      erase.backTiles.push(...getBushTiles(bush));
    });

  return erase;
}
