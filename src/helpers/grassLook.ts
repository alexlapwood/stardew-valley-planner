import { grass } from "../data/game/grass.json";
import { pickAt } from "./tileHash";

// A tile of full grass, of the plan or of the map.
export interface IGrassTile extends IFarmTile {
  grass: TGrassType;
}

// x and y are the top-left of the sprite in pixels from the top-left of the
// tile, and sortY is as in IGrassBladeSlot.
export interface IGrassBlade {
  flipped: boolean;
  rect: TSpriteRect;
  sortY: number;
  x: number;
  y: number;
}

type TBladeRoll = "flip" | "frame" | "offsetX" | "offsetY";

const bladeRolls: Record<TBladeRoll, number> = {
  flip: 0,
  frame: 1,
  offsetX: 2,
  offsetY: 3,
};

const grassSeed = 0x1b873593;

// The game rolls the look of each blade from the save (SV › Grass.setUpRandom),
// and the plan has no save, so a hash of the tile stands in for each roll.
function rollBlade(
  tile: IFarmTile,
  slot: number,
  roll: TBladeRoll,
  count: number,
) {
  return pickAt(
    tile,
    grassSeed + slot * Object.keys(bladeRolls).length + bladeRolls[roll],
    count,
  );
}

// Full grass has a blade in each slot. The winter frames are the frost look.
// hasFront is true where the map has a tile on its Front layer.
export function getGrassBlades(
  tile: IGrassTile,
  season: string,
  hasFront: boolean,
): IGrassBlade[] {
  const frames = grass.types[tile.grass].seasons[season] ?? [];
  const { frontShift, offset, slots } = grass.blades;
  const [min, max] = offset;
  const offsetCount = max - min + 1;
  const shift = hasFront ? frontShift : 0;

  if (frames.length === 0) {
    return [];
  }

  return slots.map((slot, index): IGrassBlade => {
    const dy = min + rollBlade(tile, index, "offsetY", offsetCount) + shift;

    return {
      flipped: rollBlade(tile, index, "flip", 2) === 1,
      rect: frames[rollBlade(tile, index, "frame", frames.length)],
      sortY: slot.sortY + dy,
      x: slot.x + min + rollBlade(tile, index, "offsetX", offsetCount),
      y: slot.y + dy,
    };
  });
}
