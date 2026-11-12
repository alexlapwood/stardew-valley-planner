import { thing } from "../__mocks__/testHolders";
import { mockTintCanvas } from "../__mocks__/testTint";
import { items } from "../data/game/items.json";
import { renderOnSign } from "./renderSign";

const signTile = { x: 10, y: 20 };
const heldOn = (equipmentId: string, more: Partial<IInstalledEquipment> = {}) =>
  thing(equipmentId, signTile, 5, { slot: "held", ...more });

afterEach(() => {
  vi.restoreAllMocks();
});

// Each draw has whether it is from the items image, the alpha, the source rect
// and the canvas rect.
function drawsOf(held: IInstalledEquipment, time?: number) {
  mockTintCanvas();
  const itemsImage = document.createElement("canvas");
  const context = { globalAlpha: 1 } as CanvasRenderingContext2D;
  const draws: unknown[][] = [];

  context.drawImage = vi.fn((...args: unknown[]) => {
    draws.push([args[0] === itemsImage, context.globalAlpha, ...args.slice(1)]);
  });
  renderOnSign(context, itemsImage, held, signTile, time);

  return draws;
}

describe("renderOnSign", () => {
  it("draws the copy behind a flavoured object faint, from the items image, not black (SV › ColoredObject.drawInMenu)", () => {
    const icon = items.wine.skins.wine?.icon ?? [];

    expect(drawsOf(heldOn("wine"))).toEqual([
      [true, 0.45, ...icon, 162, 313, 12, 12],
      [true, 1, ...icon, 162, 312, 12, 12],
    ]);
  });

  it("still draws the copy behind an object with no flavour black, from the silhouette", () => {
    expect(drawsOf(heldOn("parsnip")).map(([fromItems]) => fromItems)).toEqual([
      false,
      true,
    ]);
  });

  it("draws a Prismatic hat and the copy behind it from the tinted copy of its front, the copy faint, not black (SV › Hat.drawInMenu)", () => {
    expect(drawsOf(heldOn("magic_turban"), 3700)).toEqual([
      [false, 0.45, 0, 0, 20, 20, 163, 313, 11, 11],
      [false, 1, 0, 0, 20, 20, 163, 312, 11, 11],
    ]);
  });

  it("still draws a hat that is not Prismatic from the items image, over its black silhouette", () => {
    const icon = items.cowboy_hat.skins.cowboy_hat?.icon ?? [];

    expect(drawsOf(heldOn("cowboy_hat"), 3700)).toEqual([
      [false, 0.45, ...icon, 163, 313, 11, 11],
      [true, 1, ...icon, 163, 312, 11, 11],
    ]);
  });

  it("draws a chest in a colour as the plain chest, with no colour (SV › Item.getOne)", () => {
    const plain = items.chest.skins.chest?.icon ?? [];
    const blue = items.chest.skins.blue_chest?.icon ?? [];

    expect(plain).not.toEqual(blue);
    expect(
      drawsOf(heldOn("chest", { skin: "blue_chest" })).map((draw) =>
        draw.slice(2, 6),
      ),
    ).toEqual([plain]);
  });

  it("draws the parts of the Free Cactus at its own scale, all of its faint copy under all of it", () => {
    const parts = { bottom: 2, middle: 5, top: 7 };
    const draws = drawsOf(heldOn("cactus", { parts }));

    expect(
      draws.map(([fromItems, alpha, , , , , x, y, width]) => [
        fromItems,
        alpha,
        x,
        y,
        width,
      ]),
    ).toEqual([
      [true, 0.45, 166, 319, 5],
      [true, 0.45, 165, 317, 5],
      [true, 0.45, 165, 312, 5],
      [true, 1, 166, 318, 5],
      [true, 1, 165, 316, 5],
      [true, 1, 165, 311, 5],
    ]);
  });
});
