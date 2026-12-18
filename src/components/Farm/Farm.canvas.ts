/* oxlint-disable max-lines -- 1 algorithm: drawPlan works out the hand, the buildings and the tiles of a frame 1 time, and each of its draw steps uses them */
import { mergeDeep } from "immutable";

import type { IBuildAnimation } from "../../helpers/buildAnimation";
import { getBushGhosts } from "../../helpers/bushReturn";
import { getCrabPotOverlayDraws } from "../../helpers/crabPotOverlay";
import { getSeasonName } from "../../helpers/date";
import {
  getBuildingDraws,
  getDefaultBuildingDraws,
  getDefaultBuildings,
} from "../../helpers/defaultBuildings";
import { getRowBottom } from "../../helpers/drawDepths";
import { getFenceMap } from "../../helpers/farm";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import { earliestChange } from "../../helpers/mapFrames";
import {
  drawMapSlot,
  getSlotsNextChange,
  type IMapSlots,
} from "../../helpers/mapSlots";
import type { TPickRandom } from "../../helpers/randomPicker";
import {
  getBuildingSiteDraws,
  getBuildScene,
  getHouseRobinDraws,
  type IBuildScene,
} from "../../helpers/renderBuildingSites";
import { getBushGhostDraws } from "../../helpers/renderBushGhosts";
import {
  getPotWater,
  renderCrabPotSplashes,
} from "../../helpers/renderCrabPot";
import {
  drawFrontRow,
  drawPass,
  getFrontRows,
  getPassesNextChange,
} from "../../helpers/renderFarmMap";
import { getGrassRun, getPlanGrassTiles } from "../../helpers/renderGrass";
import { getItemDraws } from "../../helpers/renderItems";
import {
  type ISortedDraw,
  renderSortedDraws,
} from "../../helpers/renderSorted";
import { getShownPlan } from "../../helpers/shownDays";
import type { ISpriteTarget } from "../../helpers/sprites";
import { fadeTallSprites } from "../../helpers/tallSprites";
import { getTreeSchedule } from "../../helpers/treeGrowth";
import { getFixedLooks, getPlanBuildingsShown } from "./Farm.buildings";
import { drawGround } from "./Farm.ground";
import { getHand, getHandDraws } from "./Farm.hand";
import { findPlanImages } from "./Farm.images";
import { getBuildingPreview, type IBuildingPreview } from "./Farm.preview";
import type { IRegion } from "./Farm.region";
import { getPreviewTiles } from "./Farm.tiles";

// The farm passes the building preview that it works out 1 time for each
// change, so that the animation frames do not check the building again.
// buildTime is the time of the build animations, which play also when the
// device asks for reduced motion. With no time, the map does not animate.
export interface IFarmCanvasState {
  buildAnimations?: readonly IBuildAnimation[];
  buildingPreview?: IBuildingPreview;
  buildings: readonly IPlannedBuilding[];
  buildTime?: number;
  crops: IFarmCrops;
  date: number;
  equipment: IFarmEquipment;
  greenhouseRepair?: IPlannedRepair;
  highlightedRegion?: IRegion;
  houseColorPaints?: readonly IPlannedColorPaint[];
  houseUpgrades?: readonly IPlannedHouseUpgrade[];
  images: HTMLImageElement[];
  petBowlPaints?: readonly IPlannedPaint[];
  pickRandom: TPickRandom;
  scene: IFarmScene;
  selectedItem?: ISelectedItem;
  time?: number;
}

function getCurrentItems(state: IFarmCanvasState): ICurrentItems {
  return {
    currentBuildings: state.buildings,
    currentCrops: state.crops,
    currentEquipment: state.equipment,
    currentGreenhouseRepair: state.greenhouseRepair,
    currentHouseColorPaints: state.houseColorPaints,
    currentHouseUpgrades: state.houseUpgrades,
    currentPetBowlPaints: state.petBowlPaints,
  };
}

function getHouseRobinDrawsOn(
  target: ISpriteTarget,
  robinImage: CanvasImageSource,
  { house }: IBuildScene,
  { date, scene }: IFarmCanvasState,
) {
  return house === undefined
    ? []
    : getHouseRobinDraws(
        target,
        robinImage,
        scene.map.spots.farmhouse,
        getSeasonName(date),
        house.robinFrame,
      );
}

export function getMapNextChange(map: IFarmMap, slots: IMapSlots) {
  return earliestChange([
    getPassesNextChange(map, ["back", "buildings"]),
    getSlotsNextChange(slots),
  ]);
}

export function drawMap(
  target: ISpriteTarget,
  scene: IFarmScene,
  time: number | undefined,
  slots: IMapSlots,
) {
  drawPass(target, scene, "back", time);
  drawMapSlot(target, slots.water, time);
  drawMapSlot(target, slots.underBuildings, time);
  drawPass(target, scene, "buildings", time);
}

// The things draw on the days that they show (shownDays). The checks of the
// preview read the stored plan, as the edits do. The thing in hand and its
// green tiles draw with the things of the plan, at the depth where the click
// puts the thing, so the preview looks as the plan after the click.
export function drawPlan(target: ISpriteTarget, state: IFarmCanvasState) {
  const { buildings, date, highlightedRegion, scene, time } = state;
  const { map } = scene;
  const season = getSeasonName(date);

  const images = findPlanImages(state.images);
  const currentItems = getCurrentItems(state);
  const mapPlan = { ...currentItems, farmMap: map };
  const shown = getShownPlan(mapPlan);

  const buildingPreview =
    state.buildingPreview ??
    getBuildingPreview({
      currentItems,
      date,
      farmMap: map,
      highlightedRegion,
      selectedItem: state.selectedItem,
    });
  const hand = getHand(
    { ...state, currentItems, farmMap: map },
    buildingPreview,
  );
  const bushGhosts =
    state.selectedItem?.type === "bush" ? getBushGhosts(mapPlan, date) : [];
  const equipment = mergeDeep(shown.currentEquipment, hand.equipment);
  const crops = mergeDeep(shown.currentCrops, hand.crops);
  const plannedItems = mergeDeep(crops, equipment);
  const fenceMap = getFenceMap(plannedItems, date);
  const buildScene = getBuildScene(
    state.buildAnimations ?? [],
    { buildings, date, houseUpgrades: state.houseUpgrades ?? [] },
    state.buildTime ?? 0,
  );
  const planBuildings = { ...state, farmMap: map };
  const shownBuildings = getPlanBuildingsShown(
    planBuildings,
    buildingPreview,
    buildScene,
  );
  const looks = getFixedLooks(planBuildings, buildingPreview, buildScene);
  const motion = { time, water: getPotWater(scene, images.water) };
  const getScheduleOf = (plantedTree: IPlantedTree) =>
    getTreeSchedule(mapPlan, plantedTree, hand.crops);
  const tiles = getPreviewTiles(target, images, {
    buildingPreview,
    bushGhosts,
    currentItems,
    date,
    getTreeSchedule: getScheduleOf,
    hand,
    highlightedRegion,
    map,
    placedBuildings: [
      ...getDefaultBuildings(map, looks),
      ...shownBuildings,
      ...hand.buildings,
    ],
    plannedItems,
    selectedItem: state.selectedItem,
    time,
    water: motion.water,
  });

  drawGround(target, images, {
    buildings: shown.currentBuildings ?? [],
    date,
    equipment,
    getTreeSchedule: getScheduleOf,
    hand,
    looks,
    map,
    plannedItems,
    shownBuildings,
    sites: buildScene.sites,
    tiles,
  });
  renderCrabPotSplashes(target, images.items, equipment, {
    date,
    time,
    water: motion.water,
  });

  const planItems = mergeDeep(shown.currentCrops, shown.currentEquipment);

  const frontRowDraws = getFrontRows(map).map((row): ISortedDraw => ({
    depth: getRowBottom(row),
    draw: () => {
      drawFrontRow(target, scene, row, time);
    },
    layer: "front",
  }));

  renderSortedDraws(
    fadeTallSprites(
      target,
      [
        ...getItemDraws(
          target,
          images,
          planItems,
          date,
          getScheduleOf,
          fenceMap,
          motion,
          planItems,
          hand.equipment,
        ),
        ...getDefaultBuildingDraws(
          target,
          images.buildings,
          map,
          season,
          looks,
          motion,
        ),
        ...getBuildingDraws(
          target,
          images.buildings,
          shownBuildings,
          season,
          motion,
        ),
        ...getBuildingSiteDraws(target, images, buildScene.sites, season),
        ...getHouseRobinDrawsOn(target, images.robin, buildScene, state),
        ...frontRowDraws,
        ...getCrabPotOverlayDraws(target, scene, equipment, { date, time }),
        ...getHandDraws(target, images, hand, {
          date,
          fenceMap,
          getTreeSchedule: getScheduleOf,
          holders: planItems,
          motion,
        }),
        ...getBushGhostDraws(target, images.bushes, bushGhosts, {
          date,
          hand: hand.crops,
        }),
        ...tiles.sorted,
      ],
      tiles.fadeTiles,
    ),
    getGrassRun(
      target,
      images.grass,
      getPlanGrassTiles(equipment, date),
      season,
      map,
    ),
  );

  drawPass(target, scene, "above", time);
  tiles.drawTop();
}
