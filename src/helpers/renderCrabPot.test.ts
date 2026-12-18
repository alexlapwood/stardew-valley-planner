import { items } from "../data/game/items.json";
import { renderCrabPotSplashes } from "./renderCrabPot";
import { createSpriteList, emptySprite } from "./sprites";

const itemsImage = {} as CanvasImageSource;
const frames = items.crab_pot.skins.crab_pot?.splash?.frames ?? [];

const water = {
  farm: { tints: {} },
  image: {} as CanvasImageSource,
};

function pot(x: number, more: Partial<IInstalledEquipment> = {}) {
  const installed: IInstalledEquipment = {
    dateInstalled: 0,
    equipmentId: "crab_pot",
    skin: "crab_pot",
    type: "equipment",
    x,
    y: 20,
    ...more,
  };

  return { 20: { [x]: [installed] } };
}

// alphaAfter is the alpha of a sprite added after the splashes, so it shows
// the alpha that they leave.
function spritesOf(equipment: IFarmEquipment, time?: number, date = 0) {
  const { list, target } = createSpriteList("plan");

  renderCrabPotSplashes(target, itemsImage, equipment, { date, time, water });

  const sprites = list.sprites.filter((sprite) => sprite !== emptySprite);

  target.add(emptySprite);

  return { alphaAfter: list.sprites.at(-1)?.alpha ?? 1, sprites };
}

// In column 0, the splash starts at 2350 ms, and 40 updates later it shows
// frame 4 at alpha 0.6, 14 pixels wide. In column 10, it starts at 2800 ms.
describe("renderCrabPotSplashes", () => {
  it("draws the splash of a crab pot in its box at its alpha, from its top-left or flipped in place (SV › CrabPot.draw)", () => {
    const { alphaAfter, sprites } = spritesOf(
      pot(0),
      Math.ceil((181 * 1000) / 60),
    );
    const { alpha, flipX, ...placed } = sprites[0] ?? emptySprite;

    expect(sprites).toHaveLength(1);
    expect(alpha).toBeCloseTo(0.6);
    expect([true, undefined]).toContain(flipX);
    expect(placed).toEqual({
      height: 14,
      image: itemsImage,
      source: frames[4],
      width: 14,
      x: 1,
      y: 328,
    });
    expect(alphaAfter).toBe(1);
  });

  it("draws a splash for each crab pot on the ground that shows its splash", () => {
    const equipment = { 20: { ...pot(0)[20], ...pot(10)[20] } };

    expect(spritesOf(equipment, 2350).sprites).toHaveLength(1);
    expect(spritesOf(equipment, 2800).sprites).toHaveLength(2);
  });

  it.each([
    ["with no time", pot(0), undefined, 0],
    ["for a crab pot in a holder", pot(0, { slot: "held" }), 2350, 0],
    ["before the crab pot goes down", pot(0, { dateInstalled: 3 }), 2350, 2],
    ["between 2 splashes", pot(0), 2349, 0],
  ])("draws no splash %s", (_, equipment, time, date) => {
    expect(spritesOf(equipment, time, date).sprites).toEqual([]);
  });
});
