import type { IAlphaMap } from "./atlasAlpha";
import { getOpaqueBox, joinBoxes } from "./opaqueBox";

// A 4 x 3 atlas, with a part-clear pixel at (1, 1) and an opaque one at (2, 2).
const atlas: IAlphaMap = {
  alpha: Uint8Array.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 255, 0]),
  height: 3,
  width: 4,
};

describe("the opaque box of a sprite", () => {
  it("covers every pixel that is not fully clear, from the top-left of the sprite", () => {
    expect(getOpaqueBox(atlas, [1, 0, 3, 3])).toEqual({
      height: 2,
      width: 2,
      x: 0,
      y: 1,
    });
  });

  it("is not there for a sprite with no such pixel", () => {
    expect(getOpaqueBox(atlas, [0, 0, 4, 1])).toBeUndefined();
  });

  it("reads only the part of a sprite that is in the atlas", () => {
    expect(getOpaqueBox(atlas, [2, 2, 8, 8])).toEqual({
      height: 1,
      width: 1,
      x: 0,
      y: 0,
    });
  });

  it("joins boxes into the box that covers all of them", () => {
    expect(
      joinBoxes([
        { height: 2, width: 2, x: 4, y: 0 },
        { height: 1, width: 3, x: 0, y: 5 },
      ]),
    ).toEqual({ height: 6, width: 6, x: 0, y: 0 });
    expect(joinBoxes([])).toBeUndefined();
  });
});
