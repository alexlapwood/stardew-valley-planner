import { buildings } from "../data/game/buildings.json";
import { drawSprite } from "./atlas";
import { getPaintJob } from "./buildingColors";
import { getBuildingDepth, getBuildingFadeArea } from "./buildingDepth";
import { getBuildingLayerDraws } from "./buildingLayers";
import { drawPaintedSprite } from "./paintedSprites";
import { getFishPondDraw, type IWaterLook } from "./renderFishPond";
import type { ISortedDraw } from "./renderSorted";
import { getSpriteAt } from "./spriteAnimation";
import type { ISpriteTarget } from "./sprites";
import type { ITallSprite } from "./tallSprites";

// colors are the paint on the date. A look with no paint mask shows none.
export interface IPlacedBuilding {
  building: IBuilding;
  buildingId: string;
  colors?: TPaintColors;
  isUpgrading?: boolean;
  lookKey?: string;
  spot: IFarmSpot;
}

// time is the time of the map clock. With no time, the buildings are still.
// water is the farm water, which a fish pond shows.
export interface IBuildingMotion {
  time?: number;
  water?: IWaterLook;
}

export const buildingIdBySpot: Record<keyof IFarmSpots, string> = {
  farmhouse: "farmhouse",
  greenhouse: "greenhouse",
  petBowl: "pet_bowl",
  shippingBin: "shipping_bin",
};

export const greenhouseLooks: readonly TGreenhouseLook[] = [
  "broken",
  "repaired",
];

const greenhouseLookKey = (greenhouse: TGreenhouseLook) => greenhouse;

const lookKeyBySpot: Partial<
  Record<keyof IFarmSpots, (looks: IFarmLooks) => string>
> = {
  farmhouse: ({ house }) => house,
  greenhouse: ({ greenhouse }) => greenhouseLookKey(greenhouse),
  petBowl: ({ petBowl }) => petBowl,
};

const colorsBySpot: Partial<
  Record<keyof IFarmSpots, (looks: IFarmLooks) => TPaintColors | undefined>
> = {
  farmhouse: ({ houseColors }) => houseColors,
};

const spotNames: (keyof IFarmSpots)[] = [
  "farmhouse",
  "greenhouse",
  "petBowl",
  "shippingBin",
];

function getBuilding(buildingId: string) {
  if (!Object.hasOwn(buildings, buildingId)) {
    throw new Error(`buildings.json has no ${buildingId} building`);
  }

  return buildings[buildingId];
}

function findStartLook<T>(
  buildingId: string,
  looks: readonly T[],
  lookKey: (look: T) => string,
) {
  const { startLook } = getBuilding(buildingId);
  const look = looks.find((candidate) => lookKey(candidate) === startLook);

  if (look === undefined) {
    throw new Error(
      `The ${buildingId} in buildings.json starts with the look "${startLook}", which the planner does not know.`,
    );
  }

  return look;
}

// The pet bowl starts with no skin, and its look with no skin has the id of
// the building.
export const defaultFarmLooks: IFarmLooks = {
  greenhouse: findStartLook("greenhouse", greenhouseLooks, greenhouseLookKey),
  house: findStartLook(
    "farmhouse",
    Object.keys(getBuilding("farmhouse").looks ?? {}),
    (look) => look,
  ),
  petBowl: buildingIdBySpot.petBowl,
};

function findLook(building: IBuilding, lookKey: string) {
  return building.looks?.[lookKey] ?? building.skins?.[lookKey];
}

export function getDefaultBuildings(
  map: IFarmMap,
  looks = defaultFarmLooks,
): IPlacedBuilding[] {
  return spotNames.map((spotName) => {
    const buildingId = buildingIdBySpot[spotName];
    const colors = colorsBySpot[spotName]?.(looks);

    return {
      building: getBuilding(buildingId),
      buildingId,
      ...(colors === undefined ? {} : { colors }),
      lookKey: lookKeyBySpot[spotName]?.(looks),
      spot: map.spots[spotName],
    };
  });
}

export function isInSpot(spot: IFarmSpot, x: number, y: number) {
  return (
    x >= spot.x &&
    x < spot.x + spot.width &&
    y >= spot.y &&
    y < spot.y + spot.height
  );
}

export function isOnDefaultBuilding(map: IFarmMap, x: number, y: number) {
  return spotNames.some((spotName) => isInSpot(map.spots[spotName], x, y));
}

export function findDefaultBuildingAt(map: IFarmMap, x: number, y: number) {
  const spotName = spotNames.find((name) => isInSpot(map.spots[name], x, y));

  return spotName === undefined
    ? undefined
    : { buildingId: buildingIdBySpot[spotName], spot: map.spots[spotName] };
}

const solidCollisionTile = "X";

export function isSolidBuildingTile(
  { building, spot }: Pick<IPlacedBuilding, "building" | "spot">,
  x: number,
  y: number,
) {
  return (
    isInSpot(spot, x, y) &&
    building.collision[y - spot.y]?.[x - spot.x] === solidCollisionTile
  );
}

export function getLookSprite(building: IBuilding, lookKey?: string) {
  return lookKey === undefined
    ? undefined
    : findLook(building, lookKey)?.sprite;
}

interface IShownSprite {
  animation?: ISpriteAnimation;
  offset: IPixelOffset;
  rect: TSpriteRect;
}

// The animation frames are of the sprite, so a season sprite has no
// animation.
export function getBuildingSprite(
  building: IBuilding,
  season: string,
  lookKey?: string,
): IShownSprite {
  const { animation, offset, seasons, sprite } =
    getLookSprite(building, lookKey) ?? building.sprite;
  const seasonRect = seasons?.[season];

  return {
    offset,
    rect: seasonRect ?? sprite,
    ...(animation === undefined || seasonRect !== undefined
      ? {}
      : { animation }),
  };
}

// The game draws the upgrade sign just over the building, with the same fade
// (SV › Building.draw), and nothing else sorts between them.
function getUpgradeSign({ building, isUpgrading }: IPlacedBuilding) {
  return isUpgrading === true ? building.upgradeSign : undefined;
}

function getBuildingDraw(
  target: ISpriteTarget,
  buildingsImage: CanvasImageSource,
  placedBuilding: IPlacedBuilding,
  season: string,
  { time, water }: IBuildingMotion,
): ISortedDraw {
  const { building, colors, lookKey, spot } = placedBuilding;
  const { animation, offset, rect } = getBuildingSprite(
    building,
    season,
    lookKey,
  );
  const [, , , height] = rect;
  const x = spot.x * 16 + offset.x;
  const y = spot.y * 16 + offset.y;
  const sign = getUpgradeSign(placedBuilding);
  const paintJob = getPaintJob(building, lookKey, colors, offset);
  const { fishPond } = building;
  const depth = getBuildingDepth(placedBuilding);
  const tall: ITallSprite = {
    base: spot,
    drawn: getBuildingFadeArea(spot, height),
  };

  if (fishPond !== undefined) {
    const images = { buildings: buildingsImage, water };

    return {
      ...getFishPondDraw(target, images, fishPond, spot, time),
      depth,
      layer: "building",
      tall,
    };
  }

  const drawFrame = (frameTime: number | undefined) => {
    const frame = getSpriteAt(rect, animation, frameTime);

    drawPaintedSprite(target, buildingsImage, frame, x, y, paintJob);
  };

  return {
    depth,
    draw: () => {
      if (animation === undefined) {
        drawFrame(time);
      } else {
        target.moving(drawFrame, time);
      }

      if (sign !== undefined) {
        drawSprite(
          target,
          buildingsImage,
          sign.sprite,
          spot.x * 16 + sign.offset.x,
          spot.y * 16 + sign.offset.y,
        );
      }
    },
    layer: "building",
    tall,
  };
}

// The list starts with the draw of each building, in the order of the
// buildings, and the draw layers that sort on their own come after them.
export function getBuildingDraws(
  target: ISpriteTarget,
  buildingsImage: CanvasImageSource,
  placedBuildings: readonly IPlacedBuilding[],
  season: string,
  motion: IBuildingMotion = {},
): ISortedDraw[] {
  const draws = placedBuildings.map((placedBuilding) =>
    getBuildingDraw(target, buildingsImage, placedBuilding, season, motion),
  );
  const layerDraws = placedBuildings.flatMap(
    ({ building, lookKey, spot }, index) =>
      getBuildingLayerDraws(
        target,
        buildingsImage,
        (getLookSprite(building, lookKey) ?? building.sprite).layers ?? [],
        { season, spot, tall: draws[index].tall },
      ),
  );

  return [...draws, ...layerDraws];
}

export function getDefaultBuildingDraws(
  target: ISpriteTarget,
  buildingsImage: CanvasImageSource,
  map: IFarmMap,
  season: string,
  looks: IFarmLooks,
  motion: IBuildingMotion = {},
): ISortedDraw[] {
  return getBuildingDraws(
    target,
    buildingsImage,
    getDefaultBuildings(map, looks),
    season,
    motion,
  );
}
