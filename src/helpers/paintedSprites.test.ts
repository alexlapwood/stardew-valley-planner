import { drawPaintedSprite, hslToRgb, type IPaintJob } from "./paintedSprites";
import { createSpriteList } from "./sprites";

type TRgb = [number, number, number];

const color = (
  hue: number,
  saturation: number,
  lightness: number,
): IPaintColor => ({ hue, lightness, saturation });

const red: TRgb = [255, 0, 0];
const blue: TRgb = [0, 0, 255];

describe("hslToRgb", () => {
  it("gives the values of the game, with its rounding down", () => {
    expect(hslToRgb(0, 1, 0.5)).toEqual([255, 0, 0]);
    expect(hslToRgb(90, 0.5, 0.25)).toEqual([63, 95, 31]);
    expect(hslToRgb(200, 0.75, 0.4375)).toEqual([27, 139, 195]);
    expect(hslToRgb(359, 0.2, 0.8)).toEqual([214, 193, 194]);
  });
});

describe("drawPaintedSprite", () => {
  const job: IPaintJob = {
    mask: { offset: { x: -2, y: 4 }, sprite: [40, 50, 8, 6] },
    offset: { x: 0, y: 0 },
    regions: [
      { color: color(210, 60, -12), maskColor: red },
      { color: color(0, 75, -30), maskColor: blue },
    ],
  };

  it("draws the frame as it is with no job", () => {
    const image = document.createElement("canvas");
    const { list, target } = createSpriteList("plan");

    drawPaintedSprite(target, image, [0, 0, 8, 10], 100, 200);

    expect(list.sprites).toEqual([
      { height: 10, image, source: [0, 0, 8, 10], width: 8, x: 100, y: 200 },
    ]);
  });

  it("draws the frame with the paint of each mask channel, and the mask of the same image in line with the frame", () => {
    const image = document.createElement("canvas");
    const { list, target } = createSpriteList("plan");

    drawPaintedSprite(target, image, [0, 0, 8, 10], 100, 200, job);

    expect(list.sprites[0]).toMatchObject({
      image,
      recolour: {
        mask: { image, x: 42, y: 46 },
        mode: "paint",
        paints: [color(210, 60, -12), undefined, color(0, 75, -30)],
      },
      source: [0, 0, 8, 10],
      x: 100,
      y: 200,
    });
  });
});
