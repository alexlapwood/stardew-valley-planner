import { emptySprite, type ISprite, solidPixel } from "../helpers/sprites";
import { createRecolourTable } from "./recolourTable";
import {
  instanceBytes,
  instanceFlags,
  type ISpriteTextures,
  spriteInstanceLayout,
  toSpriteInstances,
} from "./spriteInstances";
import {
  type IPackedImage,
  packAtlasTexture,
  packMapTexture,
} from "./texturePack";

function imageOfSize(width: number, height: number) {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  return canvas;
}

const buildings = imageOfSize(64, 128);
const items = imageOfSize(128, 64);
const sheet = imageOfSize(64, 64);
const tallSheet = imageOfSize(32, 96);

const textures: ISpriteTextures = {
  atlas: packAtlasTexture([buildings, items]),
  map: packMapTexture([sheet, tallSheet]),
  table: createRecolourTable(),
};

function placeOf(image: ISprite["image"], inMap = false) {
  const place = (inMap ? textures.map : textures.atlas).places.get(image);

  if (place === undefined) {
    throw new Error("The test image is not in its texture.");
  }

  return place;
}

const sourceIn = (
  { x, y }: IPackedImage,
  [sourceX, sourceY, width, height]: TSpriteRect,
) => [x + sourceX, y + sourceY, width, height];

const itemAt = (fields: Partial<ISprite> = {}): ISprite => ({
  height: 16,
  image: items,
  source: [16, 32, 16, 16],
  width: 16,
  x: 100,
  y: 200,
  ...fields,
});

const offsetOf = (location: number) =>
  spriteInstanceLayout.attributes[location].offset;

const read = (count: number, get: (index: number) => number) =>
  Array.from({ length: count }, (_, index) => get(index));

// Reads each value at the offset that the pipeline reads it from, so the
// layout and the writer must agree.
function readInstances(buffer: ArrayBuffer) {
  const view = new DataView(buffer);

  return Array.from({ length: buffer.byteLength / instanceBytes }, (_, i) => {
    const at = i * instanceBytes;

    return {
      colour: read(4, (index) => view.getUint8(at + offsetOf(2) + index)),
      colour2: read(4, (index) => view.getUint8(at + offsetOf(7) + index)),
      flags: view.getUint32(at + offsetOf(3), true),
      mask: read(2, (index) =>
        view.getUint16(at + offsetOf(6) + index * 2, true),
      ),
      place: read(4, (index) =>
        view.getFloat32(at + offsetOf(0) + index * 4, true),
      ),
      rotation: view.getFloat32(at + offsetOf(4), true),
      source: read(4, (index) =>
        view.getUint16(at + offsetOf(1) + index * 2, true),
      ),
      timeOffset: view.getFloat32(at + offsetOf(5), true),
    };
  });
}

const instancesOf = (sprites: readonly ISprite[]) =>
  readInstances(toSpriteInstances(sprites, textures));

describe("toSpriteInstances", () => {
  it("gives 48 bytes for each sprite, in the order of the list", () => {
    const sprites = [itemAt({ x: 0 }), itemAt({ x: 16 }), itemAt({ x: 32 })];

    expect(toSpriteInstances(sprites, textures).byteLength).toBe(144);
    expect(instancesOf(sprites).map(({ place }) => place[0])).toEqual([
      0, 16, 32,
    ]);
  });

  it("gives a plain sprite its place, its source in the packed texture and a white colour", () => {
    expect(instancesOf([itemAt()])).toEqual([
      {
        colour: [255, 255, 255, 255],
        colour2: [0, 0, 0, 0],
        flags: 0,
        mask: [0, 0],
        place: [100, 200, 16, 16],
        rotation: 0,
        source: sourceIn(placeOf(items), [16, 32, 16, 16]),
        timeOffset: 0,
      },
    ]);
  });

  it("keeps the box of a scaled sprite apart from its source", () => {
    const [instance] = instancesOf([itemAt({ height: 8, width: 32 })]);

    expect(instance.place).toEqual([100, 200, 32, 8]);
    expect(instance.source.slice(2)).toEqual([16, 16]);
  });

  it("sets the flip flag for a flipped sprite", () => {
    expect(instancesOf([itemAt({ flipX: true })])[0].flags).toBe(
      instanceFlags.flipX,
    );
  });

  it("sets the map texture flag, with the place in the map texture, for a tilesheet sprite", () => {
    const [instance] = instancesOf([
      itemAt({ image: sheet, source: [16, 0, 16, 16] }),
    ]);

    expect(instance.flags).toBe(instanceFlags.mapTexture);
    expect(instance.source).toEqual(
      sourceIn(placeOf(sheet, true), [16, 0, 16, 16]),
    );
  });

  it("premultiplies the colour by the alpha, as a game colour times an alpha is", () => {
    expect(
      instancesOf([
        itemAt({ alpha: 0.45 }),
        itemAt({ alpha: 0.5, colour: [200, 100, 0] }),
      ]).map(({ colour }) => colour),
    ).toEqual([
      [115, 115, 115, 115],
      [100, 50, 0, 128],
    ]);
  });

  it("draws a solid fill from the white texel, in its colour", () => {
    const [instance] = instancesOf([
      {
        alpha: 0.35,
        colour: [0, 0, 0],
        height: 16,
        image: solidPixel,
        source: [0, 0, 1, 1],
        width: 32,
        x: 48,
        y: 64,
      },
    ]);
    const white = placeOf(solidPixel);

    expect(instance).toMatchObject({
      colour: [0, 0, 0, 89],
      flags: 0,
      place: [48, 64, 32, 16],
      source: [white.x, white.y, 1, 1],
    });
  });

  it("keeps the rotation and the time offset of a sprite", () => {
    const [instance] = instancesOf([
      itemAt({ rotation: Math.PI / 2, timeOffset: 375 }),
    ]);

    expect(instance.rotation).toBeCloseTo(Math.PI / 2, 6);
    expect(instance.timeOffset).toBe(375);
  });

  it("gives an empty sprite a quad of size 0", () => {
    const bytes = new Uint8Array(toSpriteInstances([emptySprite], textures));

    expect(bytes.every((byte) => byte === 0)).toBe(true);
  });

  it("skips the sprites of an image in no texture with 1 warning, and keeps the index of the sprites after them", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const unknown = imageOfSize(16, 16);
    const instances = instancesOf([
      itemAt({ image: unknown }),
      itemAt({ image: unknown }),
      itemAt({ x: 32 }),
    ]);

    expect(instances.slice(0, 2).map(({ place }) => place)).toEqual([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(instances[2].place).toEqual([32, 200, 16, 16]);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      "The farm renderer has no texture with this image, so it skips its sprites.",
      unknown,
    );

    warn.mockRestore();
  });

  it("gives only the sprites from the first index up to the last, for the sprites of a moving part", () => {
    const sprites = [itemAt({ x: 0 }), itemAt({ x: 16 }), itemAt({ x: 32 })];
    const instances = readInstances(toSpriteInstances(sprites, textures, 1, 2));

    expect(instances.map(({ place }) => place[0])).toEqual([16]);
  });

  it("throws when the atlas texture has no white texel", () => {
    expect(() =>
      toSpriteInstances([{ ...emptySprite, height: 1, width: 1 }], {
        ...textures,
        atlas: packMapTexture([items]),
      }),
    ).toThrow("white texel");
  });
});
