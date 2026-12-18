import {
  instanceCapacity,
  maxRangeGap,
  mergePartRanges,
  sameImages,
} from "./spriteUploads";

const part = (start: number, count: number) => ({ count, start });

describe("instanceCapacity", () => {
  it("gives 256 sprites at the least", () => {
    expect(instanceCapacity(0)).toBe(256);
    expect(instanceCapacity(256)).toBe(256);
  });

  it("gives the next power of 2 for a larger list", () => {
    expect(instanceCapacity(257)).toBe(512);
    expect(instanceCapacity(15_000)).toBe(16_384);
  });
});

describe("mergePartRanges", () => {
  it("gives 1 range for each part that is far from the others, in index order", () => {
    expect(mergePartRanges([part(500, 2), part(10, 3)])).toEqual([
      [10, 13],
      [500, 502],
    ]);
  });

  it("merges parts that are near, so that 1 write sends them all", () => {
    expect(
      mergePartRanges([part(10, 2), part(12 + maxRangeGap, 1), part(4, 1)]),
    ).toEqual([[4, 13 + maxRangeGap]]);
  });

  it("does not merge parts with more than the gap between them", () => {
    expect(mergePartRanges([part(0, 1), part(2 + maxRangeGap, 1)])).toEqual([
      [0, 1],
      [2 + maxRangeGap, 3 + maxRangeGap],
    ]);
  });

  it("takes a gap of its own", () => {
    expect(mergePartRanges([part(0, 1), part(1, 1), part(3, 1)], 0)).toEqual([
      [0, 2],
      [3, 4],
    ]);
  });

  it("skips the parts that have no sprites", () => {
    expect(mergePartRanges([part(0, 0), part(900, 2)])).toEqual([[900, 902]]);
  });

  it("gives no range for no parts", () => {
    expect(mergePartRanges([])).toEqual([]);
  });
});

describe("sameImages", () => {
  const sheetA = document.createElement("canvas");
  const sheetB = document.createElement("canvas");

  it("is true for 2 lists of the same images in the same order", () => {
    expect(sameImages([sheetA, sheetB], [sheetA, sheetB])).toBe(true);
    expect(sameImages([], [])).toBe(true);
  });

  it("is false for other images, another order or another count", () => {
    expect(sameImages([sheetA], [sheetB])).toBe(false);
    expect(sameImages([sheetA, sheetB], [sheetB, sheetA])).toBe(false);
    expect(sameImages([sheetA], [sheetA, sheetB])).toBe(false);
  });
});
