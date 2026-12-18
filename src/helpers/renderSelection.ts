import type { IBuildingCheck } from "./buildingPlacement";
import { getEquipmentDepth, getHeldDepth } from "./drawDepths";
import { getBottomRow } from "./furniture";
import type { IItemPreview } from "./itemPreview";
import { getThingTiles, isFloorThing, isRugThing } from "./planThings";
import type { IEarlyEnd } from "./shownDays";
import type { ISpriteTarget } from "./sprites";
import {
  getRowMarkDepth,
  highlightTiles,
  type IHighlightImages,
  type ISortDepth,
  type TTileDepth,
  type TTileMark,
} from "./tileMarks";

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

type THolders = IItemPreview["holders"];

// The tiles of a thing go in the bottom row of its box. An Item Pedestal and a
// crab pot can sort at the top line of their row or above it, so their tiles
// go at their own depth, under them.
function getGroundMarkDepth(thing: TFarmItem, water?: IFarmWater): ISortDepth {
  const rowMark = getRowMarkDepth(getBottomRow(thing));

  return thing.type === "equipment"
    ? {
        ...rowMark,
        depth: Math.min(rowMark.depth, getEquipmentDepth(thing, water)),
      }
    : rowMark;
}

// A floor and a rug draw on the ground, and a held thing at its own depth,
// over its holder.
function getThingDepth(
  thing: TFarmItem,
  holders: THolders,
  water?: IFarmWater,
): TTileDepth {
  const holder = holders?.get(thing);

  if (holder !== undefined && thing.type === "equipment") {
    return { depth: getHeldDepth(thing, holder), layer: "held" };
  }

  if (isFloorThing(thing)) {
    return "floor";
  }

  return isRugThing(thing) ? "rug" : getGroundMarkDepth(thing, water);
}

function getDepthByTile(
  things: readonly TFarmItem[],
  holders: THolders,
  water?: IFarmWater,
) {
  const depths = new Map<string, TTileDepth>();

  things.forEach((thing) => {
    const holder = holders?.get(thing);

    getThingTiles(holder ?? thing).forEach((tile) => {
      depths.set(tileKey(tile), getThingDepth(thing, holders, water));
    });
  });

  return depths;
}

const getEndTiles = (earlyEnds: readonly IEarlyEnd[]) =>
  earlyEnds.flatMap(({ tiles }) => tiles);

// A red or an amber tile (⏳) is a warning, so no thing of the plan or of
// the map hides it.
const warningMark = (colour: "amber" | "red", tile: IFarmTile): TTileMark => ({
  colour,
  depth: "top",
  tile,
});

// A green tile goes under the thing in hand.
function getPlacedMark(
  tile: IFarmTile,
  depth: TTileDepth,
  amber: ReadonlySet<string>,
): TTileMark {
  return amber.has(tileKey(tile))
    ? warningMark("amber", tile)
    : { colour: "green", depth, place: "under", tile };
}

// No thing goes on a gap tile, so it is grey, as an empty tile of an erase
// is. It is no warning, so it goes under the things of its row, as a green
// tile with no thing on it does.
const gapMark = (tile: IFarmTile): TTileMark => ({
  colour: "grey",
  depth: getRowMarkDepth(tile.y),
  place: "under",
  tile,
});

// A tree of the plan that a new thing stops is amber, as a tree in hand that
// a thing stops is.
const getPlanTreeMarks = (
  blocked: readonly TFarmItem[],
  placed: ReadonlySet<string>,
) =>
  blocked
    .filter((thing) => !placed.has(tileKey(thing)))
    .map(({ x, y }) => warningMark("amber", { x, y }));

// All the green tiles of a box go at the depth of the piece, also when it
// does not go down. water is the farm water that a crab pot floats in.
export function getItemMarks(
  preview: IItemPreview | undefined,
  water?: IFarmWater,
): TTileMark[] {
  if (preview === undefined) {
    return [];
  }

  const depths = getDepthByTile(
    [...preview.placed, ...preview.refused],
    preview.holders,
    water,
  );
  const depthAt = (tile: IFarmTile): TTileDepth =>
    depths.get(tileKey(tile)) ?? getRowMarkDepth(tile.y);
  const amber = new Set(
    [...preview.blocked, ...getEndTiles(preview.earlyEnds)].map(tileKey),
  );
  const placed = new Set(preview.placedTiles.map(tileKey));

  return [
    ...preview.gapTiles.map(gapMark),
    ...preview.placedTiles.map((tile) =>
      getPlacedMark(tile, depthAt(tile), amber),
    ),
    ...preview.refusedTiles.map((tile) => warningMark("red", tile)),
    ...getPlanTreeMarks(preview.blocked, placed),
  ];
}

// The amber tile of a blocker goes over all the sprites, and after the red
// tiles so that it shows on a red tile too. 1 amber layer only makes a red
// tile a bit more orange, so a red blocker tile takes 2: a strong gold that
// is not red and not amber.
export function drawBlockerTiles(
  target: ISpriteTarget,
  images: IHighlightImages,
  preview: IItemPreview | undefined,
) {
  const { blockerTiles = [], refusedTiles = [] } = preview ?? {};
  const red = new Set(refusedTiles.map(tileKey));

  highlightTiles(target, images.amber, [
    ...blockerTiles,
    ...blockerTiles.filter((tile) => red.has(tileKey(tile))),
  ]);
}

// depth is the depth of the building that the click changes or puts down.
// earlyEnd is the end of the new building when a later thing ends it (⏳).
export function getBuildingMarks(
  buildingCheck: IBuildingCheck | undefined,
  depth: ISortDepth,
  earlyEnd?: IEarlyEnd,
): TTileMark[] {
  if (buildingCheck === undefined) {
    return [];
  }

  const amber = new Set((earlyEnd?.tiles ?? []).map(tileKey));

  return [
    ...buildingCheck.freeTiles.map((tile) => getPlacedMark(tile, depth, amber)),
    ...buildingCheck.blockedTiles.map((tile) => warningMark("red", tile)),
  ];
}
