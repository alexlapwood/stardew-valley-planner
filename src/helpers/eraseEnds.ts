import { isOnDay } from "./daySpan";
import { getCropsAtLocation, getEquipmentAtLocation } from "./farm";
import { findStoredHolder, isHolder, type THolder } from "./holderFinds";
import { isBuilding, isHeldThing, type TPlanThing } from "./planThings";
import { getShownDays, type IPlanThings } from "./shownDays";
import { findTappersEndedByErase } from "./tappedTrees";

// An end that an erase gives a thing that it does not take, on the first day
// of the thing (⏳), so the thing leaves the plan (keptEnds). The erase takes
// its holder before that day, or keeps the tree of a tapper small
// (tappedTrees).
export interface IEraseEnd {
  holder: THolder;
  reason: "holder" | "smallTree";
  thing: IInstalledEquipment;
}

const isHolderThing = (thing: TPlanThing): thing is THolder =>
  !isBuilding(thing) && isHolder(thing);

// A held thing ends when its holder goes, also before its first day
// (tileCuts). A holder that leaves the plan leaves the thing with no holder,
// or with an older holder that ends by the first day of the newer one, so
// the thing never shows. On a day that the thing shows, it is the top of the
// tile of its holder (tileLayers), so the erase takes the thing and not its
// holder. A thing that never shows has no day to lose.
function findHeldEnds(
  plan: IPlanThings,
  erasedThings: readonly TPlanThing[],
  date: number,
): IEraseEnd[] {
  const erased = new Set(erasedThings);

  return erasedThings.filter(isHolderThing).flatMap(({ x, y }) => {
    const tileEquipment = getEquipmentAtLocation(plan.currentEquipment, x, y);
    const tileItems = [
      ...getCropsAtLocation(plan.currentCrops, x, y),
      ...tileEquipment,
    ];

    return tileEquipment.flatMap((held): IEraseEnd[] => {
      const holder = isHeldThing(held)
        ? findStoredHolder(tileItems, held)
        : undefined;

      return holder !== undefined &&
        erased.has(holder) &&
        !erased.has(held) &&
        held.dateInstalled >= date &&
        isOnDay(getShownDays(plan, held), held.dateInstalled)
        ? [{ holder, reason: "holder", thing: held }]
        : [];
    });
  });
}

// erasedThings are the things of the plan that the erase takes on the date.
export function findEraseEnds(
  plan: IPlanThings,
  erasedThings: readonly TPlanThing[],
  date: number,
): IEraseEnd[] {
  return [
    ...findHeldEnds(plan, erasedThings, date),
    ...findTappersEndedByErase(plan, erasedThings, date).map(
      ({ tapper, tree }): IEraseEnd => ({
        holder: tree,
        reason: "smallTree",
        thing: tapper,
      }),
    ),
  ];
}
