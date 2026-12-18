import { canvasPrototype } from "../__mocks__/testCanvases";
import { atlasUrls } from "./atlas";
import { createAlphaReader, toAlphaMap } from "./atlasAlpha";

function atlasImage(url: string) {
  const image = new Image();

  image.src = url;

  return image;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the alpha of an atlas", () => {
  it("keeps the alpha byte of each pixel", () => {
    expect(
      toAlphaMap({
        data: [1, 2, 3, 0, 4, 5, 6, 128, 7, 8, 9, 255],
        height: 1,
        width: 3,
      }),
    ).toEqual({ alpha: Uint8Array.from([0, 128, 255]), height: 1, width: 3 });
  });

  it("reads an atlas from its image the first time that an icon needs it, and only then", () => {
    const getImageData = vi.fn(() => ({
      data: [0, 0, 0, 255],
      height: 1,
      width: 1,
    }));

    vi.spyOn(canvasPrototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
      getImageData,
    } as unknown as CanvasRenderingContext2D);

    const read = createAlphaReader([
      atlasImage(atlasUrls.items),
      atlasImage(atlasUrls.crops),
    ]);

    expect(getImageData).not.toHaveBeenCalled();
    expect(read("items")?.alpha).toEqual(Uint8Array.from([255]));
    expect(read("items")).toBe(read("items"));
    expect(getImageData).toHaveBeenCalledOnce();
  });

  it("has no alpha with no 2D context", () => {
    vi.spyOn(canvasPrototype, "getContext").mockReturnValue(null);

    expect(createAlphaReader([atlasImage(atlasUrls.items)])("items")).toBe(
      undefined,
    );
  });
});
