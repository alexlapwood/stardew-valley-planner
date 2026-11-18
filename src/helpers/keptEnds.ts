import { changeOnTiles } from "./itemErase";
import { getStartDay, isBuilding, type TPlanThing } from "./planThings";
import {
  findThingsEndedBy,
  getEarlyEndDay,
  type IPlanThings,
} from "./shownDays";

// The plan after an erase.
export interface IPlanParts {
  buildings: IPlannedBuilding[];
  crops: IFarmCrops;
  equipment: IFarmEquipment;
}

// ends are the stored ends that the erase writes, and gone are the things
// that leave the plan.
interface IKeptEnds {
  ends: Map<TPlanThing, number>;
  gone: Set<TPlanThing>;
}

// The plan works out an end from the start day of the later thing (shownDays),
// so a thing that leaves the plan would bring back each thing that it ended.
// That thing keeps the end as a stored end instead. An end on its own first day
// takes it out of the plan, as an erase on that day does, and then the things
// that it ended keep their ends in turn. plan is the plan before the erase.
function keepEndsOf(
  plan: IPlanThings,
  kept: IKeptEnds,
  leaving: readonly TPlanThing[],
) {
  const queue = [...leaving];

  leaving.forEach((thing) => {
    kept.gone.add(thing);
  });

  for (let thing = queue.pop(); thing !== undefined; thing = queue.pop()) {
    const day = getStartDay(thing);

    findThingsEndedBy(plan, thing).forEach((ended) => {
      if (kept.gone.has(ended) || getEarlyEndDay(plan, ended) !== day) {
        return;
      }

      if (getStartDay(ended) === day) {
        kept.gone.add(ended);
        queue.push(ended);
      } else {
        kept.ends.set(ended, day);
      }
    });
  }
}

// A new object for each changed thing, because the caches of the plan keep a
// result for as long as the objects that it was made from (shownDays).
function endOn<T extends TPlanThing>(thing: T, kept: IKeptEnds): T[] {
  if (kept.gone.has(thing)) {
    return [];
  }

  const dateDestroyed = kept.ends.get(thing);

  return dateDestroyed === undefined ? [thing] : [{ ...thing, dateDestroyed }];
}

function withKeptEnds(erased: IPlanParts, kept: IKeptEnds): IPlanParts {
  const changed = [...kept.gone, ...kept.ends.keys()];
  const farmItems = changed.filter(
    (thing): thing is TFarmItem => !isBuilding(thing),
  );

  return {
    buildings: changed.some(isBuilding)
      ? erased.buildings.flatMap((plannedBuilding) =>
          endOn(plannedBuilding, kept),
        )
      : erased.buildings,
    crops: changeOnTiles(erased.crops, farmItems, (crop) => endOn(crop, kept)),
    equipment: changeOnTiles(erased.equipment, farmItems, (installed) =>
      endOn(installed, kept),
    ),
  };
}

// An erase never brings back a thing that the things that it takes away
// ended. An erase on the first day of a thing takes it out of the plan, and an
// erase on a later day keeps its start day, so it keeps the ends that it made.
// erasedThings are the things of the plan that the erase takes on the date,
// and erased is the plan after the erase. endedThings are the things that the
// erase ends on their first day but does not take (eraseEnds), as a tapper
// whose tree it takes or keeps small. They leave the plan too, so that a later
// change that lets the tree grow, or puts a new tree on the tile, does not
// bring a tapper back.
export function keepEnds(
  plan: IPlanThings,
  erased: IPlanParts,
  erasedThings: readonly TPlanThing[],
  date: number,
  endedThings: readonly TPlanThing[],
): IPlanParts {
  const kept: IKeptEnds = { ends: new Map(), gone: new Set() };

  keepEndsOf(plan, kept, [
    ...erasedThings.filter((thing) => getStartDay(thing) === date),
    ...endedThings,
  ]);

  return withKeptEnds(erased, kept);
}
