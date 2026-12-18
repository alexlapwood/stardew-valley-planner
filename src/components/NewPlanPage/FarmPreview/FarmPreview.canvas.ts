import type { IFarmSprites, IFarmView } from "../../../gpu/farmRenderer";
import type { TFarmId } from "../../../helpers/farmMapLoader";
import { getMapSlots } from "../../../helpers/mapSlots";
import { createRandomPicker } from "../../../helpers/randomPicker";
import { createSpriteList } from "../../../helpers/sprites";
import type { IFarmData } from "../../../state/farmData";
import { newFarmDataFrom } from "../../../state/plan";
import { drawMap, drawPlan } from "../../Farm/Farm.canvas";

// The map code draws only whole 16 px tiles, so the farm draws at full size
// and the GPU makes it smaller.
const tileSize = 16;

export interface IPreviewScene {
  sprites: IFarmSprites;
  view: IFarmView;
}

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

// A preview never ticks, so its draws get no time and add no moving parts.
export function makePreviewScene(
  scene: IFarmScene,
  newPlan: IFarmData,
  images: HTMLImageElement[],
): IPreviewScene {
  const { map } = scene;
  const mapSprites = createSpriteList("map");
  const planSprites = createSpriteList("plan");

  drawMap(mapSprites.target, scene, undefined, getMapSlots(scene, images));
  drawPlan(planSprites.target, {
    ...newPlan,
    images,
    pickRandom: createRandomPicker().pick,
    scene,
  });

  return {
    sprites: {
      map: mapSprites.list,
      plan: planSprites.list,
      sheets: scene.sheets,
    },
    view: { height: map.height * tileSize, width: map.width * tileSize },
  };
}
