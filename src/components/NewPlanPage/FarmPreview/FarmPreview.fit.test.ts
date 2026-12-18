import { fitStyle, fitToBox } from "./FarmPreview.fit";

// The 160 × 112 preview box in a window that is 1280 px wide, where the
// planner scales by 1280 / 800.
const plannerScale = 1.6;
const box = { height: 112 * plannerScale, width: 160 * plannerScale };
const standard = { height: 65 * 16, width: 80 * 16 };
const beach = { height: 100 * 16, width: 110 * 16 };

const timesRatio = (ratio: number, scale = 1) => ({
  height: box.height * ratio * scale,
  width: box.width * ratio * scale,
});

describe("fitToBox", () => {
  it.each([
    [1, { height: 179, width: 221 }],
    [1.25, { height: 224, width: 276 }],
    [1.5, { height: 269, width: 331 }],
    [2, { height: 358, width: 441 }],
  ])(
    "gives the device pixels of the farm in the box at a pixel ratio of %d",
    (ratio, size) => {
      expect(fitToBox(timesRatio(ratio), standard)).toEqual(size);
    },
  );

  it("keeps the shape of the farm, as object-fit: contain does, also when the farm is wider than the box", () => {
    expect(fitToBox(timesRatio(1), beach)).toEqual({ height: 179, width: 197 });
    expect(fitToBox(timesRatio(1), { height: 800, width: 1600 })).toEqual({
      height: 128,
      width: 256,
    });
  });

  it("fits the box as it is with the transforms around it, as for the selected farm that grows by 1.1", () => {
    expect(fitToBox(timesRatio(1, 1.1), standard)).toEqual({
      height: 197,
      width: 243,
    });
    expect(fitToBox(timesRatio(2, 1.1), standard)).toEqual({
      height: 394,
      width: 485,
    });
  });

  it("gives no size when the box is too small for 1 pixel", () => {
    expect(fitToBox({ height: 0, width: 0 }, standard)).toBeUndefined();
    expect(fitToBox({ height: 0.4, width: 160 }, standard)).toBeUndefined();
  });
});

describe("fitStyle", () => {
  it.each([
    [1, 1],
    [1.25, 1],
    [1.5, 1],
    [2, 1],
    [2, 1.1],
  ])(
    "makes the canvas 1 CSS pixel for each of its pixels, and scales it to 1 device pixel for each, at a pixel ratio of %d and a farm scale of %d",
    (ratio, farmScale) => {
      const device = {
        ...timesRatio(ratio, farmScale),
        scale: plannerScale * ratio * farmScale,
      };
      const canvas = fitToBox(device, standard);

      if (canvas === undefined) {
        throw new Error("The farm did not fit.");
      }

      const style = fitStyle(canvas, device);
      const scale = /^translate\(-50%, -50%\) scale\((?<scale>[\d.]+)\)$/u.exec(
        style.transform,
      )?.groups?.scale;

      expect(style.width).toBe(`${canvas.width}px`);
      expect(style.height).toBe(`${canvas.height}px`);
      expect(Number(scale) * device.scale).toBeCloseTo(1, 9);
    },
  );
});
