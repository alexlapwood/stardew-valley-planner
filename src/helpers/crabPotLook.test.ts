import { water as strip } from "../data/game/water.json";
import { getCrabPotLook, getHiddenWaterColour } from "./crabPotLook";

const sprite: TSpriteRect = [144, 808, 16, 16];
const tint: TRgba = [120, 200, 255, 127];
const water: IFarmWater = {
  crabPotOffsets: [{ offset: [0, -10.5], x: 0, y: 6 }],
  tints: { fall: tint, spring: tint, summer: tint, winter: tint },
};

describe("getCrabPotLook", () => {
  it("draws a pot by the shore 10.5 pixels up, 2 pixels down at a bob of 8, with a strip of water from 12 pixels down to the bottom of the pot", () => {
    expect(getCrabPotLook({ x: 0, y: 6 }, sprite, water, 0, strip)).toEqual({
      pot: { offset: { x: 0, y: 88 }, sprite },
      strip: [
        { dx: 1, dy: 98, source: [0, 12, 14, 4] },
        { dx: 1, dy: 102, source: [0, 16, 14, 2] },
      ],
      stripBox: [1, 98, 14, 6],
    });
  });

  it("draws a pot in open water on its tile, and the strip from the water frame of the time and the rows of the tile and the tile below", () => {
    const time = 3 * strip.frameInterval;
    const look = getCrabPotLook({ x: 2, y: 2 }, sprite, water, time, strip);
    const [, , , height] = look.stripBox;

    expect(look.pot.offset.x).toBe(32);
    expect(look.stripBox.slice(0, 2)).toEqual([33, 44]);
    expect(look.pot.offset.y + 16).toBe(44 + height);
    expect(look.strip.map(({ source }) => source.slice(0, 2))).toEqual(
      height > 4
        ? [
            [3 * strip.frameWidth, 12],
            [3 * strip.frameWidth, strip.frameHeight],
          ]
        : [[3 * strip.frameWidth, 12]],
    );
  });
});

describe("getHiddenWaterColour", () => {
  it("multiplies the grey of the game with the water colour as the game does, with their alpha in them", () => {
    expect(getHiddenWaterColour(tint)).toStrictEqual({
      alpha: (215 * 127) / 255 / 255,
      colour: [75, 126, 160],
    });
  });
});
