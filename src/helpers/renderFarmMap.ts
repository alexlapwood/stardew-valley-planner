import { drawSprite } from "./atlas";
import {
  getFrameIndex,
  getNextFrameChange,
  type TNextChange,
} from "./mapFrames";
import type { ISpriteTarget } from "./sprites";

const tileSize = 16;

export type TMapPass = "above" | "back" | "buildings" | "front";

export interface ITileSource {
  height: number;
  sheet: number;
  sx: number;
  sy: number;
  width: number;
}

interface IPassTiles {
  animatedCells: Map<IFarmAnimation, number[]>;
  layers: IFarmLayer[];
  rows: number[];
}

interface ICellRange {
  from: number;
  to: number;
}

const layerGroupsByPass: Record<TMapPass, readonly TFarmLayerGroup[]> = {
  above: ["AlwaysFront"],
  back: ["Back"],
  buildings: ["Buildings"],
  front: ["Front"],
};

function isInSheet(sheet: IFarmTilesheet, gid: number) {
  return (
    gid >= sheet.firstGid && gid < sheet.firstGid + sheet.columns * sheet.rows
  );
}

export function getTileSource(
  map: IFarmMap,
  gid: number,
  time: number,
): ITileSource | undefined {
  const animation = map.animations.get(gid);
  const tileGid =
    animation === undefined
      ? gid
      : animation.frames[getFrameIndex(animation, time)];
  const sheetIndex = map.tilesheets.findIndex((sheet) =>
    isInSheet(sheet, tileGid),
  );

  if (sheetIndex === -1) {
    return undefined;
  }

  const sheet = map.tilesheets[sheetIndex];
  const index = tileGid - sheet.firstGid;

  return {
    height: sheet.tileHeight,
    sheet: sheetIndex,
    sx: (index % sheet.columns) * sheet.tileWidth,
    sy: Math.floor(index / sheet.columns) * sheet.tileHeight,
    width: sheet.tileWidth,
  };
}

function getMovingAnimation(map: IFarmMap, gid: number) {
  const animation = map.animations.get(gid);

  return animation !== undefined && animation.frames.length > 1
    ? animation
    : undefined;
}

function findPassTiles(map: IFarmMap, pass: TMapPass): IPassTiles {
  const groups = layerGroupsByPass[pass];
  const layers = map.layers.filter((layer) => groups.includes(layer.group));
  const animatedCells = new Map<IFarmAnimation, number[]>();
  const rows = new Set<number>();

  layers.forEach((layer) => {
    layer.gids.forEach((gid, cell) => {
      if (gid === 0) {
        return;
      }

      rows.add(Math.floor(cell / map.width));

      const animation = getMovingAnimation(map, gid);

      if (animation === undefined) {
        return;
      }

      const cells = animatedCells.get(animation);

      if (cells === undefined) {
        animatedCells.set(animation, [cell]);
      } else {
        cells.push(cell);
      }
    });
  });

  return {
    animatedCells,
    layers,
    rows: [...rows].toSorted((a, b) => a - b),
  };
}

const passTilesByMap = new WeakMap<IFarmMap, Map<TMapPass, IPassTiles>>();

function getPassTiles(map: IFarmMap, pass: TMapPass) {
  let passes = passTilesByMap.get(map);

  if (passes === undefined) {
    passes = new Map();
    passTilesByMap.set(map, passes);
  }

  let tiles = passes.get(pass);

  if (tiles === undefined) {
    tiles = findPassTiles(map, pass);
    passes.set(pass, tiles);
  }

  return tiles;
}

export function getFrontRows(map: IFarmMap) {
  return getPassTiles(map, "front").rows;
}

export function getPassesNextChange(
  map: IFarmMap,
  passes: readonly TMapPass[],
): TNextChange {
  const animations = [
    ...new Set(
      passes.flatMap((pass) => [
        ...getPassTiles(map, pass).animatedCells.keys(),
      ]),
    ),
  ];

  return (time) => getNextFrameChange(animations, time);
}

function addTile(
  target: ISpriteTarget,
  scene: IFarmScene,
  gid: number,
  x: number,
  y: number,
  time: number,
) {
  const source = getTileSource(scene.map, gid, time);

  if (source === undefined) {
    return false;
  }

  drawSprite(
    target,
    scene.sheets[source.sheet],
    [source.sx, source.sy, source.width, source.height],
    x * tileSize,
    y * tileSize,
  );

  return true;
}

// Each animated tile is a moving part of its own, so a tick adds only its
// frame again. A frame with no tilesheet adds no sprite, so the part keeps a
// place for the frames that have one. With no time, the tile shows the frame
// at 0 ms.
export function drawTileAt(
  target: ISpriteTarget,
  scene: IFarmScene,
  gid: number,
  x: number,
  y: number,
  time: number | undefined,
) {
  if (getMovingAnimation(scene.map, gid) === undefined) {
    return addTile(target, scene, gid, x, y, time ?? 0);
  }

  let added = false;

  target.moving(
    (frameTime) => {
      added = addTile(target, scene, gid, x, y, frameTime ?? 0);
    },
    time,
    1,
  );

  return added;
}

const warnedGids = new WeakMap<IFarmMap, Set<number>>();

// The plan list builds again on each change of the plan, so each gid warns
// only 1 time for its map.
function warnUnknownGids(map: IFarmMap, gids: ReadonlySet<number>) {
  let warned = warnedGids.get(map);

  if (warned === undefined) {
    warned = new Set();
    warnedGids.set(map, warned);
  }

  const unwarned = [...gids].filter((gid) => !warned.has(gid));

  if (unwarned.length === 0) {
    return;
  }

  unwarned.forEach((gid) => warned.add(gid));
  console.warn(
    `The ${map.id} farm map has tiles with no tilesheet or animation.`,
    unwarned,
  );
}

function drawCells(
  target: ISpriteTarget,
  scene: IFarmScene,
  pass: TMapPass,
  { from, to }: ICellRange,
  time: number | undefined,
) {
  const { map } = scene;
  const { width } = map;
  const unknownGids = new Set<number>();

  getPassTiles(map, pass).layers.forEach(({ gids }) => {
    for (let cell = from; cell < to; cell += 1) {
      const gid = gids[cell];

      if (
        gid !== 0 &&
        !drawTileAt(
          target,
          scene,
          gid,
          cell % width,
          Math.floor(cell / width),
          time,
        )
      ) {
        unknownGids.add(gid);
      }
    }
  });

  warnUnknownGids(map, unknownGids);
}

export function drawPass(
  target: ISpriteTarget,
  scene: IFarmScene,
  pass: TMapPass,
  time?: number,
) {
  const { height, width } = scene.map;

  drawCells(target, scene, pass, { from: 0, to: width * height }, time);
}

export function drawFrontRow(
  target: ISpriteTarget,
  scene: IFarmScene,
  row: number,
  time?: number,
) {
  const { width } = scene.map;

  drawCells(
    target,
    scene,
    "front",
    { from: row * width, to: (row + 1) * width },
    time,
  );
}
