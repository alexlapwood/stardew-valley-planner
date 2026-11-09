import { testFarmMap } from "../__mocks__/testFarmMap";
import {
  drawDefaultBuildingShadows,
  type TShadowLayer,
} from "./buildingShadows";

const buildingsImage = document.createElement("canvas");

function drawShadows(layer: TShadowLayer) {
  const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
  const context = { drawImage } as unknown as CanvasRenderingContext2D;

  drawDefaultBuildingShadows(context, buildingsImage, testFarmMap, layer);

  return drawImage.mock.calls.map(([, ...args]) => args);
}

describe("drawDefaultBuildingShadows", () => {
  it("draws the shadow pieces over the floors from the top-left of each spot, in the order of the game", () => {
    const farmhouseRow = 12 * 16 + 80;
    const shippingBinRow = 14 * 16 + 16;
    const middle: TSpriteRect = [128, 0, 16, 16];

    expect(drawShadows("overFloors")).toEqual([
      [112, 0, 16, 16, 59 * 16, farmhouseRow, 16, 16],
      ...Array.from({ length: 7 }, (_, index) => [
        ...middle,
        59 * 16 + 16 * (index + 1),
        farmhouseRow,
        16,
        16,
      ]),
      [144, 0, 16, 16, 59 * 16 + 128, farmhouseRow, 16, 16],
      [112, 0, 16, 16, 71 * 16, shippingBinRow, 16, 16],
      [144, 0, 16, 16, 71 * 16 + 16, shippingBinRow, 16, 16],
    ]);
  });

  it("draws only the greenhouse shadow under the floors", () => {
    expect(drawShadows("underFloors")).toEqual([
      [224, 1504, 128, 144, 25 * 16 - 16, 10 * 16, 128, 144],
    ]);
  });
});
