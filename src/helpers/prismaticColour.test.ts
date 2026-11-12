import {
  getFrameColour,
  getPrismaticColour,
  getPrismaticFrame,
  type TRgb,
} from "./prismaticColour";

describe("getPrismaticColour", () => {
  // From a .NET 6 copy of SV › Utility.GetPrismaticColor, with its 32-bit
  // floats and byte casts.
  it.each<[number, TRgb]>([
    [0, [255, 0, 0]],
    [100, [255, 8, 0]],
    [750, [255, 60, 0]],
    [1500, [255, 120, 0]],
    [2250, [255, 168, 0]],
    [2300, [255, 171, 0]],
    [3700, [135, 234, 0]],
    [4500, [0, 255, 0]],
    [5250, [0, 255, 127]],
    [6000, [0, 255, 255]],
    [6100, [15, 246, 253]],
    [7500, [238, 130, 238]],
    [8200, [245, 69, 126]],
    [8999, [254, 0, 0]],
    [9000, [255, 0, 0]],
    [123_456, [72, 216, 249]],
    [7_777_777, [255, 137, 0]],
  ])("gives the colour of the game at %s ms", (time, colour) => {
    expect(getPrismaticColour(time)).toEqual(colour);
  });
});

describe("getPrismaticFrame", () => {
  it("steps each 100 ms, in a loop of 90 frames for the 6 colours of 1.5 s", () => {
    expect([0, 99, 100, 250, 8999, 9000, 9100].map(getPrismaticFrame)).toEqual([
      0, 0, 1, 2, 89, 0, 1,
    ]);
  });

  it("gives each frame the colour of the game at the start of the frame", () => {
    expect(getFrameColour(0)).toEqual(getPrismaticColour(0));
    expect(getFrameColour(37)).toEqual(getPrismaticColour(3700));
    expect(getFrameColour(89)).toEqual(getPrismaticColour(8900));
  });
});
