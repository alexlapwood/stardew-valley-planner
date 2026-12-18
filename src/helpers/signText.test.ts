import { sameItemImages } from "../__helpers__/itemImages";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { drawCallsOf } from "../__mocks__/testSprites";
import { items } from "../data/game/items.json";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { getItemDraws } from "./renderItems";
import {
  cleanSignText,
  findSignTextOn,
  getEquipmentSprite,
  getSignText,
  isTextSign,
  signTextLimit,
} from "./signText";
import { createSpriteList } from "./sprites";

const tile = { x: 10, y: 20 };
const cursorOn = ({ x, y }: IFarmTile) => ({ x1: x, x2: x, y1: y, y2: y });

function sign(
  skin: string,
  more: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId: "sign",
    skin,
    type: "equipment",
    ...tile,
    ...more,
  };
}

const textSignInHand = (text?: string): ISelectedItem => ({
  id: "sign",
  skin: "text_sign",
  type: "equipment",
  ...(text === undefined ? {} : { text }),
});

const onTile = (...equipment: IInstalledEquipment[]): IFarmEquipment => ({
  [tile.y]: { [tile.x]: equipment },
});

describe("the text of a Text Sign", () => {
  it("is only on the Text Sign skin of the sign", () => {
    expect(
      items.sign.skinOrder.filter((skin) =>
        isTextSign({ equipmentId: "sign", skin }),
      ),
    ).toEqual(["text_sign"]);
  });

  it.each([
    ["keeps text", "Melons", "Melons"],
    ["cuts the spaces at its ends", "  Melons  ", "Melons"],
    ["cuts it to the 60 letters of the game", "b".repeat(61), "b".repeat(60)],
    ["has no text for spaces only", "   ", undefined],
    ["has no text for a value that is not text", 12, undefined],
  ])("%s", (_, text, kept) => {
    expect(signTextLimit).toBe(60);
    expect(cleanSignText(text)).toBe(kept);
  });

  it("goes only on a Text Sign", () => {
    expect(getSignText("sign", "text_sign", " Hi ")).toBe("Hi");
    expect(getSignText("sign", "wood_sign", "Hi")).toBeUndefined();
    expect(getSignText("keg", "keg", "Hi")).toBeUndefined();
  });
});

describe("a Text Sign put down", () => {
  it("takes the clean text in hand, and no text when the text in hand is empty", () => {
    expect(
      equipmentForRegion(textSignInHand(" Melons "), cursorOn(tile), 4),
    ).toEqual([sign("text_sign", { dateInstalled: 4, text: "Melons" })]);
    expect(equipmentForRegion(textSignInHand("  "), cursorOn(tile), 4)).toEqual(
      [sign("text_sign", { dateInstalled: 4 })],
    );
    expect(
      equipmentForRegion(
        { id: "sign", skin: "wood_sign", text: "Hi", type: "equipment" },
        cursorOn(tile),
        4,
      ),
    ).toEqual([sign("wood_sign", { dateInstalled: 4 })]);
  });

  it("has no text in a holder, where it is an item", () => {
    const check = checkEquipmentDrag(
      equipmentForRegion(textSignInHand("Melons"), cursorOn(tile), 4),
      {
        currentBuildings: [],
        currentCrops: {},
        currentEquipment: onTile(sign("wood_sign")),
      },
      testFarmMap,
    );

    expect(check.installableEquipment).toEqual([
      sign("text_sign", { dateInstalled: 4, slot: "held" }),
    ]);
  });
});

describe("the look of a Text Sign", () => {
  const { sprite, textSprite } = items.sign.skins.text_sign ?? {};

  it("shows the sign with writing when it has text, and the empty sign with no text", () => {
    expect(textSprite).toBeDefined();
    expect(textSprite).not.toEqual(sprite);
    expect(
      getEquipmentSprite(sign("text_sign", { text: "Melons" }), "spring"),
    ).toEqual(textSprite);
    expect(getEquipmentSprite(sign("text_sign"), "spring")).toEqual(sprite);
    expect(getEquipmentSprite(sign("wood_sign"), "spring")).toEqual(
      items.sign.skins.wood_sign?.sprite,
    );
  });

  it("draws the look on the farm, with the bottom of the sprite on its tile", () => {
    const { list, target } = createSpriteList("plan");
    const image = {} as CanvasImageSource;

    getItemDraws(
      target,
      sameItemImages(image),
      onTile(sign("text_sign", { text: "Melons" })),
      5,
      () => ({ matureDate: undefined, stageDates: [] }),
    ).forEach(({ draw }) => {
      draw();
    });

    expect(drawCallsOf(list).map((call) => call.slice(1))).toEqual([
      [...(textSprite ?? []), 160, 304, 16, 32],
    ]);
  });
});

describe("findSignTextOn", () => {
  it("gives the text of the Text Sign on the tile on the date", () => {
    const written = sign("text_sign", { dateDestroyed: 9, text: "Melons" });

    expect(findSignTextOn(onTile(written), tile, 5)).toBe("Melons");
    expect(findSignTextOn(onTile(written), tile, 9)).toBeUndefined();
    expect(
      findSignTextOn(onTile(written), { x: 11, y: 20 }, 5),
    ).toBeUndefined();
    expect(findSignTextOn(onTile(sign("text_sign")), tile, 5)).toBeUndefined();
  });
});
