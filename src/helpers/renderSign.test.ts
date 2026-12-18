import { thing } from "../__mocks__/testHolders";
import { drawCallsOf } from "../__mocks__/testSprites";
import { items } from "../data/game/items.json";
import { renderOnSign } from "./renderSign";
import { silhouette } from "./silhouette";
import { createSpriteList, emptySprite } from "./sprites";

const signTile = { x: 10, y: 20 };
const heldOn = (equipmentId: string, more: Partial<IInstalledEquipment> = {}) =>
  thing(equipmentId, signTile, 5, { slot: "held", ...more });

// Each draw has its look ("black" for the silhouette, its colour for a tinted
// sprite), the alpha, the source rect and the canvas rect, all from the items
// image.
function drawsOf(held: IInstalledEquipment, time?: number) {
  const itemsImage = document.createElement("canvas");
  const { list, target } = createSpriteList("plan");

  renderOnSign(target, itemsImage, held, signTile, time);

  const sprites = list.sprites.filter((sprite) => sprite !== emptySprite);

  expect(sprites.every(({ image }) => image === itemsImage)).toBe(true);

  return drawCallsOf(sprites).map(([, ...args], index) => [
    sprites[index]?.recolour === silhouette
      ? "black"
      : (sprites[index]?.colour ?? "plain"),
    sprites[index]?.alpha ?? 1,
    ...args,
  ]);
}

describe("renderOnSign", () => {
  it("draws the copy behind a flavoured object faint, from the items image, not black (SV › ColoredObject.drawInMenu)", () => {
    const icon = items.wine.skins.wine?.icon ?? [];

    expect(drawsOf(heldOn("wine"))).toEqual([
      ["plain", 0.45, ...icon, 162, 313, 12, 12],
      ["plain", 1, ...icon, 162, 312, 12, 12],
    ]);
  });

  it("still draws the copy behind an object with no flavour black, as the silhouette", () => {
    expect(drawsOf(heldOn("parsnip")).map(([look]) => look)).toEqual([
      "black",
      "plain",
    ]);
  });

  it("draws a Prismatic hat and the copy behind it in the colour of the time, the copy faint, not black (SV › Hat.drawInMenu)", () => {
    const icon = items.magic_turban.skins.magic_turban?.icon ?? [];
    const colour = [135, 234, 0];

    expect(drawsOf(heldOn("magic_turban"), 3700)).toEqual([
      [colour, 0.45, ...icon, 163, 313, 11, 11],
      [colour, 1, ...icon, 163, 312, 11, 11],
    ]);
  });

  it("still draws a hat that is not Prismatic in its own colours, over its black silhouette", () => {
    const icon = items.cowboy_hat.skins.cowboy_hat?.icon ?? [];

    expect(drawsOf(heldOn("cowboy_hat"), 3700)).toEqual([
      ["black", 0.45, ...icon, 163, 313, 11, 11],
      ["plain", 1, ...icon, 163, 312, 11, 11],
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
      draws.map(([look, alpha, , , , , x, y, width]) => [
        look,
        alpha,
        x,
        y,
        width,
      ]),
    ).toEqual([
      ["plain", 0.45, 166, 319, 5],
      ["plain", 0.45, 165, 317, 5],
      ["plain", 0.45, 165, 312, 5],
      ["plain", 1, 166, 318, 5],
      ["plain", 1, 165, 316, 5],
      ["plain", 1, 165, 311, 5],
    ]);
  });
});
