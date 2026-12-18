import { sameItemImages } from "../__helpers__/itemImages";
import { byTile, thing } from "../__mocks__/testHolders";
import { drawCallsOf as spriteCallsOf } from "../__mocks__/testSprites";
import { items } from "../data/game/items.json";
import { getItemDraws } from "./renderItems";
import { sortDraws } from "./renderSorted";
import { createSpriteList, emptySprite } from "./sprites";

// Each call has the source rect, the canvas rect and the alpha.
function drawCallsOf(things: IInstalledEquipment[], date = 5, time = 0) {
  const { list, target } = createSpriteList("plan");
  const image = {} as CanvasImageSource;

  sortDraws(
    getItemDraws(
      target,
      sameItemImages(image),
      byTile(things),
      date,
      () => ({ matureDate: undefined, stageDates: [] }),
      undefined,
      { time },
    ),
  ).forEach(({ draw }) => {
    draw();
  });

  const sprites = list.sprites.filter((sprite) => sprite !== emptySprite);

  return spriteCallsOf(sprites).map(([, ...args], index) => [
    ...args,
    sprites[index]?.alpha ?? 1,
  ]);
}

const sprinklerTile = { x: 40, y: 40 };
const sprinkler = thing("sprinkler", sprinklerTile, 0);
const partOn = (equipmentId: string, date: number) =>
  thing(equipmentId, sprinklerTile, date, { slot: "held" });
const torchOn = (date: number, tile = sprinklerTile) =>
  thing("torch", tile, date, { slot: "torch" });

const parts = items.sprinkler.skins.sprinkler?.sprinkler?.parts ?? {};
const nozzleSprite = parts["(O)915"]?.sprite ?? [];
const enricherSprite = parts["(O)913"]?.sprite ?? [];
const torch = items.torch.skins.torch?.heldTorch;
const stick = torch?.stick ?? [];
const flameAt = (frame: number) => torch?.flame.frames[frame] ?? [];
const torchCalls = (calls: unknown[][]) =>
  calls.filter(([x, y]) => x === stick[0] && y === stick[1]);

// The top-left pixel of the tile at 40, 40 is 640, 640. Each call has the
// source rect, the canvas rect and the alpha.
describe("drawing the parts and the torch of a sprinkler", () => {
  it("draws the nozzle from the sprite after its icon, on the sprinkler, and the torch over it, from 0.5 left of and 5 above the tile", () => {
    expect(
      drawCallsOf([sprinkler, torchOn(2), partOn("pressure_nozzle", 3)]).slice(
        1,
      ),
    ).toEqual([
      [...nozzleSprite, 640, 640, 16, 16, 1],
      [...stick, 640, 643, 16, 8, 1],
      [...flameAt(0), 646, 637, 6, 6, 0.75],
    ]);
  });

  it("draws the Enricher 5 pixels up, and the torch 3 pixels higher and under it", () => {
    expect(
      drawCallsOf([sprinkler, partOn("enricher", 2), torchOn(3)]).slice(1),
    ).toEqual([
      [...stick, 640, 640, 16, 8, 1],
      [...flameAt(0), 646, 634, 6, 6, 0.75],
      [...enricherSprite, 640, 635, 16, 16, 1],
    ]);
  });

  it("draws the torch at its place with no part on the days with no part", () => {
    const enricher = { ...partOn("enricher", 6), dateDestroyed: 9 };

    expect(drawCallsOf([sprinkler, enricher, torchOn(3)], 5).at(-1)).toEqual([
      ...flameAt(0),
      646,
      637,
      6,
      6,
      0.75,
    ]);
    expect(drawCallsOf([sprinkler, enricher, torchOn(3)], 9)).toHaveLength(3);
  });

  it("draws the flame frame of the map clock", () => {
    expect(drawCallsOf([sprinkler, torchOn(3)], 5, 250).at(-1)).toEqual([
      ...flameAt(2),
      646,
      637,
      6,
      6,
      0.75,
    ]);
  });
});

describe("drawing a torch on a fence", () => {
  const fences = [44, 45, 46].map((x) =>
    thing("fence", { x, y: 40 }, 0, { skin: "iron_fence" }),
  );

  it("draws the torch over the fence, at the point of the game for the fence kind", () => {
    const calls = drawCallsOf([...fences, torchOn(3, { x: 45, y: 40 })]);

    expect(calls.slice(-2)).toEqual([
      [...stick, 720, 626, 16, 8, 1],
      [...flameAt(0), 726, 620, 6, 6, 0.75],
    ]);
  });

  it("moves the torch at the end of a line to the end dx of the game", () => {
    const calls = drawCallsOf([
      ...fences,
      torchOn(3, { x: 44, y: 40 }),
      torchOn(3, { x: 46, y: 40 }),
    ]);

    expect(torchCalls(calls).map(([, , , , x, y]) => [x, y])).toEqual([
      [702, 626],
      [738, 626],
    ]);
  });
});
