import { makeTestFarmMapFile } from "../__mocks__/testFarmMap";
import {
  drawPlan,
  type IFarmCanvasState,
} from "../components/Farm/Farm.canvas";
import type { IRegion } from "../components/Farm/Farm.region";
import { decodeFarmMap } from "../helpers/farmMap";
import type { TRgb } from "../helpers/prismaticColour";
import type { TMapPass } from "../helpers/renderFarmMap";
import {
  createSpriteList,
  emptySprite,
  type ISprite,
  type TRecolour,
  type TSpriteImage,
} from "../helpers/sprites";
import mockImages from "./images";

const mapSize = 20;

const passes: readonly TMapPass[] = ["back", "buildings", "front", "above"];

export const gidOf = (pass: TMapPass) => passes.indexOf(pass) + 1;

export function tileAt(x: number, y: number, gid: number) {
  const cell = y * mapSize + x;

  return [-cell, gid, -(mapSize * mapSize - cell - 1)].filter(
    (value) => value !== 0,
  );
}

// Each map pass has its own tilesheet of 1 tile, so a sprite of the map shows
// its pass by its image. The Front layer has 1 tile at 5, 3, and the
// AlwaysFront layer 1 tile at 0, 0.
export function makeScene(edit?: (farm: IFarmMapData) => void): IFarmScene {
  const file = makeTestFarmMapFile(mapSize, mapSize);
  file.farm.tilesheets = passes.map((pass, index) => ({
    columns: 1,
    firstGid: index + 1,
    id: pass,
    images: { spring: pass },
    rows: 1,
    seasonal: false,
    tileHeight: 16,
    tileWidth: 16,
  }));
  file.farm.layers = [
    { group: "Front", id: "Front", tiles: tileAt(5, 3, gidOf("front")) },
    {
      group: "AlwaysFront",
      id: "AlwaysFront",
      tiles: tileAt(0, 0, gidOf("above")),
    },
  ];
  file.farm.spots = {
    farmhouse: { height: 5, width: 9, x: 0, y: 8 },
    greenhouse: { height: 6, width: 7, x: 10, y: 10 },
    petBowl: { height: 2, width: 2, x: 14, y: 4 },
    shippingBin: { height: 1, width: 2, x: 10, y: 3 },
  };
  edit?.(file.farm);

  return {
    map: decodeFarmMap("order", file),
    season: "spring",
    sheets: passes.map(() => document.createElement("canvas")),
  };
}

// args are the source rect and then the place.
export interface IPlanSprite {
  alpha: number;
  args: number[];
  colour?: TRgb;
  flipX: boolean;
  image: TSpriteImage;
  recolour?: TRecolour;
}

export const toPlanSprite = ({
  alpha = 1,
  colour,
  flipX,
  height,
  image,
  recolour,
  source,
  width,
  x,
  y,
}: ISprite): IPlanSprite => ({
  alpha,
  args: [...source, x, y, width, height],
  ...(colour === undefined ? {} : { colour }),
  flipX: flipX === true,
  image,
  ...(recolour === undefined ? {} : { recolour }),
});

export function drawPlanSprites(
  state: Partial<IFarmCanvasState> = {},
): IPlanSprite[] {
  const { list, target } = createSpriteList("plan");

  drawPlan(target, {
    buildings: [],
    crops: {},
    date: 0,
    equipment: {},
    images: mockImages,
    pickRandom: () => 0,
    ...state,
    scene: state.scene ?? makeScene(),
  });

  return list.sprites
    .filter((sprite) => sprite !== emptySprite)
    .map(toPlanSprite);
}

export function mapTileOf(scene: IFarmScene, { args, image }: IPlanSprite) {
  const sheet = scene.sheets.findIndex((sheetImage) => sheetImage === image);

  return sheet === -1
    ? undefined
    : `${passes[sheet]} ${args[4] / 16},${args[5] / 16}`;
}

export const isImageOf = (image: TSpriteImage, path: string) =>
  image instanceof HTMLImageElement && image.src.includes(path);

export const highlightOf = (image: TSpriteImage) =>
  image instanceof HTMLImageElement
    ? /highlight-(\w+)\.png/u.exec(image.src)?.[1]
    : undefined;

export const rectKey = (rect: readonly number[]) => rect.slice(0, 4).join(",");

export const runsOf = <T>(kinds: readonly T[]) =>
  kinds.filter((kind, index) => kind !== kinds[index - 1]);

export const cursorOn = (x: number, y: number): IRegion => ({
  x1: x,
  x2: x,
  y1: y,
  y2: y,
});

export function installed(
  equipmentId: string,
  skin: string,
  x: number,
  y: number,
): IInstalledEquipment {
  return { dateInstalled: 0, equipmentId, skin, type: "equipment", x, y };
}

export const scarecrow = (x: number, y: number) =>
  installed("scarecrow", "scarecrow", x, y);

// The coop is whole from day 2, the day it goes down.
export function coop(
  overrides: Partial<IPlannedBuilding> = {},
): IPlannedBuilding {
  return { buildingId: "coop", datePlaced: 2, x: 1, y: 1, ...overrides };
}
