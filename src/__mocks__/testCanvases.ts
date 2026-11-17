import { renderOnSign } from "../helpers/renderSign";

interface ICanvasRecord {
  draws: unknown[][];
  pixels: number[][];
}

// jsdom has no 2D context. A read of the pixels gives pixels, so a tinted copy
// is the tint of them.
export function recordCanvases(
  pixels: readonly number[] = [255, 255, 255, 255],
) {
  const records = new Map<HTMLCanvasElement, ICanvasRecord>();
  const of = (canvas: HTMLCanvasElement) => {
    const record = records.get(canvas) ?? { draws: [], pixels: [] };

    records.set(canvas, record);

    return record;
  };

  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    function getContext(this: HTMLCanvasElement) {
      const record = of(this);
      const context = {
        clearRect: () => {
          record.draws = [];
        },
        drawImage: (...args: unknown[]) => {
          record.draws.push(args);
        },
        fillRect: vi.fn(),
        getImageData: () => ({ data: Uint8ClampedArray.from(pixels) }),
        putImageData: ({ data }: ImageData) => {
          record.pixels.push(Array.from(data));
        },
      };

      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the icons and their copies call only these methods
      return context as unknown as CanvasRenderingContext2D;
    },
  );

  return { of };
}

// A sign draws a faint copy of the item behind it, with less alpha.
export function signFrontDraws(
  atlas: CanvasImageSource,
  held: IInstalledEquipment,
  time?: number,
) {
  const draws: unknown[][] = [];
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a sign calls only drawImage and globalAlpha
  const context = {
    drawImage: (...args: unknown[]) => {
      if (context.globalAlpha === 1) {
        draws.push(args);
      }
    },
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;

  renderOnSign(context, atlas, held, { x: 0, y: 0 }, time);

  return draws;
}
