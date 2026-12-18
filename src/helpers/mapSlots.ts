import { findAtlas, findImage } from "./atlas";
import { drawDefaultBuildingShadows } from "./buildingShadows";
import {
  earliestChange,
  getNextFrameChange,
  noChange,
  type TNextChange,
} from "./mapFrames";
import { drawTileAt } from "./renderFarmMap";
import type { ISpriteTarget } from "./sprites";
import { getWaterSlot, waterImageUrl } from "./water";

// A picture that never ticks gives no time, so that it adds no moving part.
export interface IMapSlot {
  draw: (target: ISpriteTarget, time: number | undefined) => void;
  nextChange?: TNextChange;
}

export interface IMapSlots {
  underBuildings?: IMapSlot;
  water?: IMapSlot;
}

function getPathAnimations(map: IFarmMap) {
  return [
    ...new Set(
      map.greenhousePath.flatMap(({ gid }) => map.animations.get(gid) ?? []),
    ),
  ];
}

function drawGreenhousePath(
  target: ISpriteTarget,
  scene: IFarmScene,
  time: number | undefined,
) {
  const { greenhousePath, spots } = scene.map;

  greenhousePath.forEach(({ gid, x, y }) => {
    drawTileAt(
      target,
      scene,
      gid,
      spots.greenhouse.x + x,
      spots.greenhouse.y + y,
      time,
    );
  });
}

// The game draws the greenhouse path for the broken and the repaired
// greenhouse, so it does not depend on the farm looks.
export function getUnderBuildingsSlot(
  scene: IFarmScene,
  buildingsImage: CanvasImageSource,
): IMapSlot {
  const pathAnimations = getPathAnimations(scene.map);

  return {
    draw: (target, time) => {
      drawGreenhousePath(target, scene, time);
      drawDefaultBuildingShadows(
        target,
        buildingsImage,
        scene.map,
        "underFloors",
      );
    },
    nextChange: (time) => getNextFrameChange(pathAnimations, time),
  };
}

export function getMapSlots(
  scene: IFarmScene,
  images: HTMLImageElement[],
  canvasScale = 1,
): IMapSlots {
  return {
    underBuildings: getUnderBuildingsSlot(
      scene,
      findAtlas(images, "buildings"),
    ),
    water: getWaterSlot(scene, findImage(images, waterImageUrl), canvasScale),
  };
}

export function drawMapSlot(
  target: ISpriteTarget,
  slot: IMapSlot | undefined,
  time: number | undefined,
) {
  slot?.draw(target, time);
}

export function getSlotsNextChange({
  underBuildings,
  water,
}: IMapSlots): TNextChange {
  return earliestChange(
    [water, underBuildings].map((slot) => slot?.nextChange ?? noChange),
  );
}
