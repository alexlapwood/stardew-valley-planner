import {
  forEachTreeNear,
  isEndedAtDoor,
  isEndedOnTile,
  isTooClose,
} from "./endRules";
import {
  getStartDay,
  getThingTiles,
  isBuilding,
  type TPlanThing,
} from "./planThings";
import type { IBuildingCuts } from "./tileCuts";
import { thingsAt } from "./tileIndex";

// A later thing that ends a thing which is not in the plan yet, on the start
// day of the later thing. tile is the tile of the new thing that the later
// thing needs, also for a later tree that is too close.
export interface IEndCause {
  day: number;
  reason: "door" | "spacing" | "tile";
  thing: TPlanThing;
  tile: IFarmTile;
}

// The causes of the cuts that findItemCuts and findBuildingCuts give a thing
// that is not in the plan yet.
export function findNewThingCauses(
  { buildings, doors, itemCuts }: IBuildingCuts,
  thing: TPlanThing,
) {
  const causes: IEndCause[] = [];

  getThingTiles(thing).forEach((tile) => {
    [...thingsAt(itemCuts.items, tile), ...thingsAt(buildings, tile)].forEach(
      (later) => {
        if (isEndedOnTile(thing, later, tile)) {
          causes.push({
            day: getStartDay(later),
            reason: "tile",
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

export function getFirstCutDay(causes: readonly IEndCause[]) {
  return causes.length === 0
    ? undefined
    : Math.min(...causes.map(({ day }) => day));
}
