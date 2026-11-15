import type { TFarmId } from "../../../helpers/farmMapLoader";
import { getMapSlots } from "../../../helpers/mapSlots";
import { createRandomPicker } from "../../../helpers/randomPicker";
import type { IFarmData } from "../../../state/farmData";
import { newFarmDataFrom } from "../../../state/plan";
import { drawMap, drawPlan } from "../../Farm/Farm.canvas";

const tileSize = 16;

export const previewTileSize = 4;

const newPlans = new WeakMap<IFarmMap, IFarmData>();

// The draw caches keep a result for as long as the objects of the plan, so 1
// plan for each map keeps them for the next time that the preview shows.
export function getNewPlanData(farm: TFarmId, map: IFarmMap) {
  const cached = newPlans.get(map);

  if (cached !== undefined) {
    return cached;
  }

  const newPlan = newFarmDataFrom(farm, map);
  newPlans.set(map, newPlan);

  return newPlan;
}

function getContext(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");

  if (context === null) {
    throw new Error("Could not get context for the farm preview canvas");
  }

  return context;
}

// The map code draws only whole 16 px tiles, so the farm is drawn at full size
// and then made smaller.
export function drawFarmPreview(
  canvas: HTMLCanvasElement,
  scene: IFarmScene,
  newPlan: IFarmData,
  images: HTMLImageElement[],
) {
  const { map } = scene;
  const fullSize = document.createElement("canvas");
  fullSize.width = map.width * tileSize;
  fullSize.height = map.height * tileSize;
  canvas.width = map.width * previewTileSize;
  canvas.height = map.height * previewTileSize;

  const context = getContext(canvas);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  const copyToPreview = () => {
    context.drawImage(fullSize, 0, 0, canvas.width, canvas.height);
  };

  drawMap(fullSize, scene, 0, getMapSlots(scene, images));
  copyToPreview();
  drawPlan(fullSize, {
    ...newPlan,
    images,
    pickRandom: createRandomPicker().pick,
    scene,
    time: 0,
  });
  copyToPreview();
}
