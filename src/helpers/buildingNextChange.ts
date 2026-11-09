import { water as waterStrip } from "../data/game/water.json";
import { getBuildingSprite, type IPlacedBuilding } from "./defaultBuildings";
import type { TNextChange } from "./mapFrames";
import { getAnimationNextChange } from "./spriteAnimation";
import { getWaterNextChange } from "./water";

function getAnimations({ building, lookKey }: IPlacedBuilding, season: string) {
  return [
    getBuildingSprite(building, season, lookKey).animation,
    building.fishPond?.edge.animation,
  ].filter((animation) => animation !== undefined);
}

// A fish pond shows the farm water, so it changes when the farm water does.
export function getBuildingsNextChange(
  placedBuildings: readonly IPlacedBuilding[],
  season: string,
): TNextChange {
  const animations = [
    ...new Set(
      placedBuildings.flatMap((placedBuilding) =>
        getAnimations(placedBuilding, season),
      ),
    ),
  ];
  const hasWater = placedBuildings.some(
    ({ building }) => building.fishPond !== undefined,
  );

  return (time) =>
    Math.min(
      ...animations.map((animation) => getAnimationNextChange(animation, time)),
      hasWater ? getWaterNextChange(waterStrip, time) : Infinity,
    );
}
