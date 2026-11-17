import { thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import { getPedestalDisplay } from "./pedestalDisplay";

const pedestalTile = { x: 12, y: 20 };
const pedestal = thing("item_pedestal", pedestalTile, 0);
const heldOn = (equipmentId: string) =>
  thing(equipmentId, pedestalTile, 5, { slot: "held" });

describe("drawing a thing on an Item Pedestal", () => {
  const shadow = items.item_pedestal.skins.item_pedestal?.pedestal?.heldShadow;

  it("draws an object 1.2 tiles up, on the shadow of the game, at whole pixels", () => {
    expect(getPedestalDisplay(heldOn("parsnip_seeds"), pedestal)).toEqual({
      object: {
        offset: { x: 192, y: 301 },
        sprite: items.parsnip_seeds.skins.parsnip_seeds?.icon,
      },
      shadow: { offset: { x: 194, y: 312 }, sprite: shadow },
    });
  });

  it("draws a big craftable 1 tile higher, with no shadow", () => {
    expect(getPedestalDisplay(heldOn("keg"), pedestal)).toEqual({
      object: { offset: { x: 192, y: 285 }, sprite: items.keg.skins.keg?.icon },
    });
  });
});
