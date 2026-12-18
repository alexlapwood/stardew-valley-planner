import type { ISprite, TRecolour } from "../helpers/sprites";
import {
  createRecolourTable,
  type IRecolourTable,
  tableWidth,
} from "./recolourTable";
import {
  instanceBytes,
  modeShift,
  recolourModes,
  rowShift,
  spriteInstanceLayout,
  toSpriteInstances,
} from "./spriteInstances";
import { packAtlasTexture, packMapTexture } from "./texturePack";

function imageOfSize(width: number, height: number) {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  return canvas;
}

const items = imageOfSize(128, 64);
const keyMask = imageOfSize(32, 32);
const atlas = packAtlasTexture([items, keyMask]);
const map = packMapTexture([imageOfSize(16, 16)]);

const placeOf = (image: CanvasImageSource) => {
  const place = atlas.places.get(image);

  if (place === undefined) {
    throw new Error("The test image is not in the atlas.");
  }

  return place;
};

const itemWith = (recolour: TRecolour): ISprite => ({
  height: 32,
  image: items,
  recolour,
  source: [16, 0, 16, 32],
  width: 16,
  x: 0,
  y: 0,
});

const offsetOf = (location: number) =>
  spriteInstanceLayout.attributes[location].offset;

function instanceOf(sprite: ISprite, table: IRecolourTable) {
  const view = new DataView(toSpriteInstances([sprite], { atlas, map, table }));
  const flags = view.getUint32(offsetOf(3), true);

  return {
    colour2: [0, 1, 2, 3].map((at) => view.getUint8(offsetOf(7) + at)),
    mask: [
      view.getUint16(offsetOf(6), true),
      view.getUint16(offsetOf(6) + 2, true),
    ],
    mode: (flags >> modeShift) & 3,
    row: flags >>> rowShift,
  };
}

// The table has 32-bit floats, so the test rounds them to 6 places.
const round = (value: number) => Math.round(value * 1e6) / 1e6;

const rowOf = (table: IRecolourTable, row: number, texels = 3) =>
  Array.from({ length: texels }, (_, texel) =>
    Array.from(
      table.data.slice(
        (row * tableWidth + texel) * 4,
        (row * tableWidth + texel + 1) * 4,
      ),
      round,
    ),
  );

const keysOf = (red: number): TRecolour => ({
  colours: [[red, 0, 0, 255]],
  mask: { image: keyMask, x: 0, y: 0 },
  mode: "keys",
});

describe("the recolour of a sprite instance", () => {
  it("gives a solid recolour its mode, with its colour as the 2nd colour", () => {
    expect(
      instanceOf(
        itemWith({ colour: [233, 57, 37, 153], mode: "solid" }),
        createRecolourTable(),
      ),
    ).toEqual({
      colour2: [233, 57, 37, 153],
      mask: [0, 0],
      mode: recolourModes.solid,
      row: 0,
    });
  });

  it("gives a key recolour the place of its mask in the atlas, and its colours in a row of the table", () => {
    const table = createRecolourTable();
    const instance = instanceOf(
      itemWith({
        colours: [
          [255, 0, 0, 255],
          [0, 0, 255, 51],
        ],
        mask: { image: keyMask, x: 16, y: 0 },
        mode: "keys",
      }),
      table,
    );

    expect(instance).toEqual({
      colour2: [0, 0, 0, 0],
      mask: [placeOf(keyMask).x + 16, placeOf(keyMask).y],
      mode: recolourModes.keys,
      row: 0,
    });
    expect(rowOf(table, 0, 2)).toEqual([
      [1, 0, 0, 1],
      [0, 0, 1, 0.2],
    ]);
    expect(table.dirty).toEqual([0, 1]);
  });

  it("gives a paint recolour its hue, saturation and lightness shift for each mask channel, with no paint where a region has no colour", () => {
    const table = createRecolourTable();
    const { mode } = instanceOf(
      itemWith({
        mask: { image: items, x: 0, y: 32 },
        mode: "paint",
        paints: [
          { hue: 270, lightness: -30, saturation: 50 },
          undefined,
          { hue: 400, lightness: 5, saturation: 75 },
        ],
      }),
      table,
    );

    expect(mode).toBe(recolourModes.paint);
    expect(rowOf(table, 0)).toEqual([
      [0.75, 0.5, -0.3, 1],
      [0, 0, 0, 0],
      [round(40 / 360), 0.75, 0.05, 1],
    ]);
  });

  it("shares 1 row between sprites with the same colours, and gives new colours a new row", () => {
    const table = createRecolourTable();

    expect(
      [keysOf(10), keysOf(10), keysOf(20)].map(
        (recolour) => instanceOf(itemWith(recolour), table).row,
      ),
    ).toEqual([0, 0, 1]);
  });

  it("leaves the sprite plain and marks the table to start again when it has no free row", () => {
    const table = createRecolourTable(1);

    instanceOf(itemWith(keysOf(10)), table);

    expect(instanceOf(itemWith(keysOf(20)), table).mode).toBe(
      recolourModes.multiply,
    );
    expect(table.overflow).toBe(true);
  });

  it("leaves the sprite plain when its mask is in no texture", () => {
    expect(
      instanceOf(
        itemWith({
          colours: [[255, 0, 0, 255]],
          mask: { image: imageOfSize(8, 8), x: 0, y: 0 },
          mode: "keys",
        }),
        createRecolourTable(),
      ).mode,
    ).toBe(recolourModes.multiply);
  });

  it("has room for the mask and the 2nd colour after the time offset", () => {
    expect(offsetOf(6)).toBe(40);
    expect(offsetOf(7)).toBe(44);
    expect(instanceBytes).toBe(48);
  });
});
