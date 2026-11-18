import {
  forEachTreeNear,
  isEndedAtDoor,
  isEndedOnTile,
  isTooClose,
} from "./endRules";
import { findStoredHolder } from "./holderFinds";
import { getDoorTile } from "./plannedBuildings";
import {
  getStartDay,
  getThingTiles,
  isBuilding,
  isHeldThing,
  type TPlanThing,
} from "./planThings";
import { getHolderEnd, type IBuildingCuts } from "./tileCuts";
import { thingsAt } from "./tileIndex";
import { isCutBy } from "./tileSharing";

// A later thing that ends a thing which is not in the plan yet, on the start
// day of the later thing. tile is the tile of the new thing that the later
// thing needs, also for a later tree that is too close. A holder ends the
// thing that it holds on the day that the holder goes, and a building cuts
// the grass on its tiles.
export interface IEndCause {
  day: number;
  reason: "cut" | "door" | "holder" | "spacing" | "tile";
  thing: TPlanThing;
  tile: IFarmTile;
}

function findHolderCause(
  found: IBuildingCuts,
  held: IInstalledEquipment,
): IEndCause | undefined {
  const tile = { x: held.x, y: held.y };
  const holder = findStoredHolder(thingsAt(found.itemCuts.items, tile), held);
  const day = holder === undefined ? undefined : getHolderEnd(found, holder);

  return holder === undefined || day === undefined
    ? undefined
    : { day, reason: "holder", thing: holder, tile };
}

// The causes of the cuts that findItemCuts and findBuildingCuts give a thing
// that is not in the plan yet.
export function findNewThingCauses(found: IBuildingCuts, thing: TPlanThing) {
  const { buildings, doors, itemCuts } = found;
  const holderCause = isHeldThing(thing)
    ? findHolderCause(found, thing)
    : undefined;
  const causes: IEndCause[] = holderCause === undefined ? [] : [holderCause];

  getThingTiles(thing).forEach((tile) => {
    [...thingsAt(itemCuts.items, tile), ...thingsAt(buildings, tile)].forEach(
      (later) => {
        if (isEndedOnTile(thing, later, tile)) {
          causes.push({
            day: getStartDay(later),
            reason: isCutBy(thing, later) ? "cut" : "tile",
            thing: later,
            tile,
          });
        }
      },
    );
    thingsAt(doors, tile).forEach((building) => {
      if (isEndedAtDoor(thing, building, tile)) {
        causes.push({
          day: building.datePlaced,
          reason: "door",
          thing: building,
          tile,
        });
      }
    });
  });

  if (!isBuilding(thing) && thing.type === "tree") {
    forEachTreeNear(itemCuts.items, thing, (later) => {
      if (later.datePlanted > thing.datePlanted && isTooClose(thing, later)) {
        causes.push({
          day: later.datePlanted,
          reason: "spacing",
          thing: later,
          tile: { x: thing.x, y: thing.y },
        });
      }
    });
  }

  return causes;
}

// The things of the plan that a thing ends on its own start day, the other way
// round from findNewThingCauses. A holder ends what it holds when it goes, not
// when it starts, so a held thing is not here for its holder.
export function findEndedThings(found: IBuildingCuts, thing: TPlanThing) {
  const { buildings, itemCuts } = found;
  const ended = new Set<TPlanThing>();
  const thingsOn = (tile: IFarmTile) => [
    ...thingsAt(itemCuts.items, tile),
    ...thingsAt(buildings, tile),
  ];

  getThingTiles(thing).forEach((tile) => {
    thingsOn(tile).forEach((earlier) => {
      if (isEndedOnTile(earlier, thing, tile)) {
        ended.add(earlier);
      }
    });
  });

  if (isBuilding(thing)) {
    const doorTile = getDoorTile(thing);

    if (doorTile !== undefined) {
      thingsOn(doorTile).forEach((earlier) => {
        if (isEndedAtDoor(earlier, thing, doorTile)) {
          ended.add(earlier);
        }
      });
    }
  } else if (thing.type === "tree") {
    forEachTreeNear(itemCuts.items, thing, (earlier) => {
      if (
        thing.datePlanted > earlier.datePlanted &&
        isTooClose(earlier, thing)
      ) {
        ended.add(earlier);
      }
    });
  }

  return [...ended];
}

export function getFirstCutDay(causes: readonly IEndCause[]) {
  return causes.length === 0
    ? undefined
    : Math.min(...causes.map(({ day }) => day));
}
