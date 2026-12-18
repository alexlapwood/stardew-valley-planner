import { imageUrls } from "../__helpers__/images";
import { solidPixel } from "../helpers/sprites";
import {
  type IPackedImage,
  type ITexturePack,
  packAtlasTexture,
  packMapTexture,
} from "./texturePack";

const pngFiles = import.meta.glob<string>("../../public/images/**/*.png", {
  import: "default",
  query: "?inline",
});

// The base64 of the 8-byte signature and the IHDR chunk up to the height.
const headerChars = 32;

function imageOfSize(width: number, height: number) {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  return canvas;
}

// A canvas of the size of a PNG in public, so the pack sees the real sizes.
async function readPngSize(url: string) {
  const load = pngFiles[`../../public/${url}`];

  if (load === undefined) {
    throw new Error(`There is no PNG at public/${url}.`);
  }

  const dataUrl = await load();
  const start = dataUrl.indexOf(",") + 1;
  const header = Uint8Array.from(
    atob(dataUrl.slice(start, start + headerChars)),
    (char) => char.codePointAt(0) ?? 0,
  );
  const view = new DataView(header.buffer);

  return imageOfSize(view.getUint32(16), view.getUint32(20));
}

const readPngSizes = (urls: readonly string[]) =>
  Promise.all(urls.map(readPngSize));

const sheetUrls = (names: readonly string[]) =>
  names.map((name) => `images/game/tilesheets/spring_${name}.png`);

const farmSheets = {
  meadowlands: sheetUrls([
    "island_tilesheet_1",
    "outdoorsTileSheet2",
    "outdoorTileSheet_extra",
    "Waterfalls",
    "outdoorsTileSheet",
  ]),
  standard: sheetUrls([
    "outdoorTileSheet_extra",
    "outdoorsTileSheet",
    "outdoorsTileSheet2",
  ]),
};

const sizeOf = ({ height, width }: ITexturePack) => ({ height, width });

const overlap = (a: IPackedImage, b: IPackedImage) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

function expectNoOverlaps(pack: ITexturePack) {
  const places = [...pack.places.values()];

  places.forEach((place, index) => {
    expect(place.x + place.width).toBeLessThanOrEqual(pack.width);
    expect(place.y + place.height).toBeLessThanOrEqual(pack.height);
    places.slice(index + 1).forEach((other) => {
      expect(overlap(place, other)).toBe(false);
    });
  });
}

describe("packAtlasTexture", () => {
  it("fits the 23 images of the plan and the white texel in 2048 × 3527, the height of the buildings atlas", async () => {
    const pack = packAtlasTexture(await readPngSizes(imageUrls));

    expect(imageUrls).toHaveLength(23);
    expect(sizeOf(pack)).toEqual({ height: 3527, width: 2048 });
    expect(pack.places.size).toBe(24);
    expectNoOverlaps(pack);
  });

  it("has a white texel of 1 × 1 for the solid fills", () => {
    expect(
      packAtlasTexture([imageOfSize(16, 16)]).places.get(solidPixel),
    ).toMatchObject({ height: 1, image: solidPixel, width: 1 });
  });

  it("puts an image that it gets 2 times in the texture 1 time", () => {
    const image = imageOfSize(16, 16);

    expect(packAtlasTexture([image, image]).places.size).toBe(2);
  });

  it("reads the size of a loaded image from its natural size", () => {
    const image = new Image();

    Object.defineProperties(image, {
      naturalHeight: { value: 40 },
      naturalWidth: { value: 30 },
    });

    expect(packAtlasTexture([image]).places.get(image)).toMatchObject({
      height: 40,
      width: 30,
    });
  });

  it("gives a clear error for an image with no pixels", () => {
    expect(() => packAtlasTexture([new Image()])).toThrow("no pixels");
  });
});

describe("packMapTexture", () => {
  it.each(Object.entries(farmSheets))(
    "fits the tilesheets of %s in 2048 × 1264",
    async (_farm, urls) => {
      const pack = packMapTexture(await readPngSizes(urls));

      expect(sizeOf(pack)).toEqual({ height: 1264, width: 2048 });
      expect(pack.places.size).toBe(urls.length);
      expectNoOverlaps(pack);
    },
  );

  it("has no white texel", () => {
    expect(packMapTexture([imageOfSize(16, 16)]).places.has(solidPixel)).toBe(
      false,
    );
  });

  it("is 1 px high with no sheets, because a texture cannot be empty", () => {
    expect(sizeOf(packMapTexture([]))).toEqual({ height: 1, width: 2048 });
  });

  it("fills the gaps beside a tall image before it goes higher", () => {
    const pack = packMapTexture([
      imageOfSize(500, 40),
      imageOfSize(1500, 100),
      imageOfSize(500, 40),
    ]);

    expect(pack.height).toBe(100);
    expectNoOverlaps(pack);
  });

  it("gives a clear error when the images need a side of more than 4096 px", () => {
    expect(() =>
      packMapTexture([imageOfSize(2048, 2100), imageOfSize(2048, 2100)]),
    ).toThrow("4200 px");
    expect(() => packMapTexture([imageOfSize(5000, 16)])).toThrow("5000 px");
  });

  it("makes the texture wider for an image wider than 2048 px", () => {
    expect(sizeOf(packMapTexture([imageOfSize(3000, 16)]))).toEqual({
      height: 16,
      width: 3000,
    });
  });
});
