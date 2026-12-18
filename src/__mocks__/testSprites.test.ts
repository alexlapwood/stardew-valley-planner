import { createSpriteList, solidPixel } from "../helpers/sprites";
import { drawCallsOf } from "./testSprites";

const image = document.createElement("canvas");

describe("drawCallsOf", () => {
  it("gives the image, the source rect and the place of each sprite, with the place size, and skips the empty sprites", () => {
    const { list, target } = createSpriteList("plan");

    target.add({
      height: 32,
      image,
      source: [16, 48, 16, 16],
      width: 32,
      x: 64,
      y: 80,
    });
    target.moving(() => undefined, 0, 2);
    target.add({
      colour: [0, 0, 0],
      height: 4,
      image: solidPixel,
      source: [0, 0, 1, 1],
      width: 8,
      x: 1,
      y: 2,
    });

    expect(drawCallsOf(list)).toEqual([
      [image, 16, 48, 16, 16, 64, 80, 32, 32],
      [solidPixel, 0, 0, 1, 1, 1, 2, 8, 4],
    ]);
    expect(drawCallsOf(list.sprites)).toEqual(drawCallsOf(list));
  });
});
