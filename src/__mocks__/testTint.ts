// jsdom has no 2D context, so the canvases that the tints and the silhouettes
// make get this one. Each read of the pixels gives pixels.
export function mockTintCanvas(
  pixels: readonly number[] = [255, 255, 255, 255],
) {
  const context = {
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    getImageData: vi.fn(() => ({ data: Uint8ClampedArray.from(pixels) })),
    putImageData: vi.fn(),
  };
  const getContext = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the tints and the silhouettes call only these methods
    .mockReturnValue(context as unknown as CanvasRenderingContext2D);

  return { context, getContext };
}
