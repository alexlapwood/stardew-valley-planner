import { buildings } from "../../data/game/buildings.json";
import { getBuildingDepth } from "../../helpers/buildingDepth";
import type { IBuildingCheck } from "../../helpers/buildingPlacement";
import type { IBushGhost } from "../../helpers/bushReturn";
import { type IPlacedBuilding, isInSpot } from "../../helpers/defaultBuildings";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import { toPlacedBuilding } from "../../helpers/plannedBuildings";
import { getBushGhostMarks } from "../../helpers/renderBushGhosts";
import type { IItemMotion } from "../../helpers/renderEquipment";
import {
  getEraseMarks,
  getGoneItemDraws,
  previewErase,
} from "../../helpers/renderErase";
import type { TGetTreeSchedule } from "../../helpers/renderItems";
import {
  drawBlockerTiles,
  getBuildingMarks,
  getItemMarks,
} from "../../helpers/renderSelection";
import type { ISortedDraw } from "../../helpers/renderSorted";
import type { ISpriteTarget } from "../../helpers/sprites";
import { inRegion, type TIsPreviewTile } from "../../helpers/tallSprites";
import {
  getFadeTiles,
  getMarkDraws,
  getRowMarkDepth,
  type IMarkDraws,
  type ISortDepth,
} from "../../helpers/tileMarks";
import type { IHand } from "./Farm.hand";
import type { findPlanImages } from "./Farm.images";
import type { IBuildingPreview } from "./Farm.preview";
import type { IRegion } from "./Farm.region";

// placedBuildings are all the buildings that the map draws, also the one in
// hand. plannedItems are the things of the plan as they show on the date.
// The motion is the motion of the map, for the torches and the crab pots.
// bushGhosts are the bushes that the Bush row can put back (bushReturn).
export interface ITilesScene extends IItemMotion {
  buildingPreview?: IBuildingPreview;
  bushGhosts?: readonly IBushGhost[];
  currentItems: ICurrentItems;
  date: number;
  getTreeSchedule: TGetTreeSchedule;
  hand: IHand;
  highlightedRegion?: IRegion;
  map: IFarmMap;
  placedBuildings: readonly IPlacedBuilding[];
  plannedItems: IFarmItems<TFarmItem[]>;
  selectedItem?: ISelectedItem;
}

// The tiles of the preview are in the sort with the sprites (sorted), and
// the tiles of the floors and the rugs on the ground. drawTop goes over all
// the map.
// fadeTiles gives the tiles that fade the sprites in front of them.
export interface IPreviewTiles extends Omit<IMarkDraws, "drawOverAll"> {
  drawTop: () => void;
  fadeTiles?: TIsPreviewTile;
  sorted: ISortedDraw[];
}

function toDepth(placedBuilding: IPlacedBuilding): ISortDepth {
  return { depth: getBuildingDepth(placedBuilding), layer: "building" };
}

function findBuildingAt(
  placedBuildings: readonly IPlacedBuilding[],
  { x, y }: IFarmTile,
) {
  return placedBuildings.find(({ spot }) => isInSpot(spot, x, y));
}

function getOrderedBuilding(
  selectedItem: ISelectedItem | undefined,
  origin: IFarmTile,
) {
  return selectedItem?.type === "building" &&
    Object.hasOwn(buildings, selectedItem.id)
    ? toPlacedBuilding({ buildingId: selectedItem.id, ...origin })
    : undefined;
}

// The tiles of a building go at the depth of the building that the click
// puts down there, also when it is refused, or else of the building that
// the click changes, as an upgrade or a paint does.
function getCheckDepth(
  { hand, placedBuildings, selectedItem }: ITilesScene,
  { blockedTiles, freeTiles }: IBuildingCheck,
): ISortDepth {
  const tiles = [...freeTiles, ...blockedTiles];
  const origin = {
    x: Math.min(...tiles.map(({ x }) => x)),
    y: Math.min(...tiles.map(({ y }) => y)),
  };
  const building =
    hand.buildings.at(0) ??
    getOrderedBuilding(selectedItem, origin) ??
    findBuildingAt(placedBuildings, origin);

  return building === undefined
    ? getRowMarkDepth(Math.max(...tiles.map(({ y }) => y)))
    : toDepth(building);
}

function getBuildingPreviewMarks(scene: ITilesScene) {
  const { buildingPreview } = scene;

  return buildingPreview === undefined
    ? []
    : getBuildingMarks(
        buildingPreview.check,
        getCheckDepth(scene, buildingPreview.check),
        buildingPreview.earlyEnd,
      );
}

// A green tile of a placement draws at the depth of the thing that the click
// puts down, so the things in front of the tile cover it, and a tree, a bush
// or a building whose top covers it fades. The game draws the tiles over all
// the map (SV › Object.drawPlacementBounds), but the planner shows the thing
// as it is when placed. A red or an amber tile of a placement draws over all
// the map, as in the game, and so do all the tiles of an erase.
export function getPreviewTiles(
  target: ISpriteTarget,
  images: ReturnType<typeof findPlanImages>,
  scene: ITilesScene,
): IPreviewTiles {
  const { date, hand, highlightedRegion } = scene;
  const erase = previewErase(
    scene.currentItems,
    scene.map,
    date,
    highlightedRegion,
    scene.selectedItem,
  );
  const marks = [
    ...getItemMarks(hand.itemPreview, scene.water?.farm),
    ...getBuildingPreviewMarks(scene),
    ...(erase === undefined ? [] : getEraseMarks(erase)),
  ];
  // The red tiles of the ghosts show for as long as the ghosts do, so they
  // fade no sprite.
  const { drawOverAll, ...markDraws } = getMarkDraws(target, images.highlight, [
    ...marks,
    ...getBushGhostMarks(
      scene.bushGhosts ?? [],
      hand.itemPreview?.refusedTiles,
    ),
  ]);

  return {
    ...markDraws,
    drawTop: () => {
      drawOverAll();
      drawBlockerTiles(target, images.highlight, hand.itemPreview);
    },
    fadeTiles: getFadeTiles(
      marks,
      highlightedRegion === undefined ? undefined : inRegion(highlightedRegion),
    ),
    sorted: [
      ...markDraws.sorted,
      ...(erase === undefined
        ? []
        : getGoneItemDraws(target, erase, images, {
            date,
            getTreeSchedule: scene.getTreeSchedule,
            plannedItems: scene.plannedItems,
            time: scene.time,
            water: scene.water,
          })),
    ],
  };
}
