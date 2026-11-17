import { atlasUrls, type TAtlas } from "../helpers/atlas";
import { type IAlphaMap, toAlphaMap } from "../helpers/atlasAlpha";
import { setAtlasAlphaReader } from "../state/atlasAlpha";

const pngFiles = import.meta.glob<string>("../../public/images/game/*.png", {
  import: "default",
  query: "?inline",
});

const bytesPerPixel = 4;

function toBytes(dataUrl: string) {
  return Uint8Array.from(
    atob(dataUrl.slice(dataUrl.indexOf(",") + 1)),
    (char) => char.codePointAt(0) ?? 0,
  );
}

async function inflate(chunks: readonly Uint8Array<ArrayBuffer>[]) {
  const stream = new ReadableStream<BufferSource>({
    start(controller) {
      chunks.forEach((chunk) => {
        controller.enqueue(chunk);
      });
      controller.close();
    },
  }).pipeThrough(new DecompressionStream("deflate"));

  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function paeth(left: number, up: number, upLeft: number) {
  const guess = left + up - upLeft;
  const toLeft = Math.abs(guess - left);
  const toUp = Math.abs(guess - up);
  const toUpLeft = Math.abs(guess - upLeft);

  if (toLeft <= toUp && toLeft <= toUpLeft) {
    return left;
  }

  return toUp <= toUpLeft ? up : upLeft;
}

function predict(filter: number, left: number, up: number, upLeft: number) {
  switch (filter) {
    case 1: {
      return left;
    }
    case 2: {
      return up;
    }
    case 3: {
      return (left + up) >> 1;
    }
    case 4: {
      return paeth(left, up, upLeft);
    }
    default: {
      return 0;
    }
  }
}

// Each row starts with the byte of its PNG filter.
function unfilter(rows: Uint8Array, width: number, height: number) {
  const stride = width * bytesPerPixel;
  const pixels = new Uint8Array(stride * height);

  for (let y = 0; y < height; y += 1) {
    const filter = rows[y * (stride + 1)];

    for (let x = 0; x < stride; x += 1) {
      const at = y * stride + x;
      const hasLeft = x >= bytesPerPixel;
      const left = hasLeft ? pixels[at - bytesPerPixel] : 0;
      const up = y > 0 ? pixels[at - stride] : 0;
      const upLeft = hasLeft && y > 0 ? pixels[at - stride - bytesPerPixel] : 0;

      pixels[at] =
        rows[y * (stride + 1) + 1 + x] + predict(filter, left, up, upLeft);
    }
  }

  return pixels;
}

// The exporter writes each atlas as an 8-bit RGBA PNG with no interlace.
export async function readTestAtlas(atlas: TAtlas): Promise<IAlphaMap> {
  const load = pngFiles[`../../public/${atlasUrls[atlas]}`];

  if (load === undefined) {
    throw new Error(`There is no PNG for the ${atlas} atlas.`);
  }

  const bytes = toBytes(await load());
  const view = new DataView(bytes.buffer);
  const chunks: Uint8Array<ArrayBuffer>[] = [];

  if (bytes[24] !== 8 || bytes[25] !== 6 || bytes[28] !== 0) {
    throw new Error(`The ${atlas} atlas is not an 8-bit RGBA PNG.`);
  }

  for (let at = 8; at < bytes.length; at += view.getUint32(at) + 12) {
    if (String.fromCodePoint(...bytes.subarray(at + 4, at + 8)) === "IDAT") {
      chunks.push(bytes.subarray(at + 8, at + 8 + view.getUint32(at)));
    }
  }

  const width = view.getUint32(16);
  const height = view.getUint32(20);

  return toAlphaMap({
    data: unfilter(await inflate(chunks), width, height),
    height,
    width,
  });
}

// The side panel in a test reads the real atlases, as it does on the page.
export function withRealAtlases(...atlases: TAtlas[]) {
  beforeAll(async () => {
    const maps = new Map(
      await Promise.all(
        atlases.map(
          async (atlas) => [atlas, await readTestAtlas(atlas)] as const,
        ),
      ),
    );

    setAtlasAlphaReader((atlas) => maps.get(atlas));
  });

  afterAll(() => {
    setAtlasAlphaReader(() => undefined);
  });
}
