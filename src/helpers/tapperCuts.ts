import { findStoredHolder } from "./holderFinds";
import { isHeldThing, type TPlanThing } from "./planThings";
import type { TTileIndex } from "./tileIndex";
import { getTreeGrowthOn } from "./tree";
import { getWildTreeSchedule, isWildTreeItem } from "./wildTreeGrowth";

// A tapper goes only on a full-grown tree (tapperTrees), but a wild tree that
// the plan puts beside that tree on an earlier day can keep it small
// (wildTreeGrowth). A click refuses such a tree, and an erase takes such a
// tapper out of the plan (tappedTrees), but an older plan can still have one.
// A full-grown wild tree stays full-grown until it goes, so only the start
// day of the tapper can find its tree small. Then the tapper ends on its
// start day, and it does not come back when the tree grows later.
// items are the stored things by tile, and shownCrops are the crops as they
// show.
export function findTapperCuts(
  items: TTileIndex<TFarmItem>,
  farmMap: IFarmMap,
  shownCrops: IFarmCrops,
) {
  const cuts = new Map<TPlanThing, number>();

  items.forEach(({ things }) => {
    things.filter(isHeldThing).forEach((held) => {
      const holder = findStoredHolder(things, held);

      if (
        holder !== undefined &&
        isWildTreeItem(holder) &&
        !getTreeGrowthOn(
          getWildTreeSchedule(farmMap, shownCrops, holder),
          held.dateInstalled,
        ).isMature
      ) {
        cuts.set(held, held.dateInstalled);
      }
    });
  });

  return cuts;
}
