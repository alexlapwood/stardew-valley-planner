import { readFarmData } from "../state/farmData";
import {
  getFontIndex,
  isFontCharacter,
  keepFontCharacters,
} from "./bitmapFont";
import { cleanSignText } from "./signText";

const blocked = ["é", "ñ", "Ж", "×", "→", "🌾", "⏱️", "\t"];

describe("the characters of the bitmap font", () => {
  it("has each printable ASCII character, from the space to the tilde", () => {
    const ascii = Array.from({ length: 95 }, (_, index) =>
      String.fromCodePoint(32 + index),
    );

    expect(ascii.every(isFontCharacter)).toBe(true);
    expect(ascii.map(getFontIndex)).toEqual(ascii.map((_, index) => index));
  });

  it.each(blocked)("does not have %j, which draws as ?", (character) => {
    expect(isFontCharacter(character)).toBe(false);
    expect(getFontIndex(character)).toBe(getFontIndex("?"));
  });

  it("keeps only the characters of the font in a text", () => {
    expect(keepFontCharacters(`Melons ${blocked.join("")}!`)).toBe("Melons !");
  });
});

const textSign = (text: unknown) => ({
  dateInstalled: 2,
  equipmentId: "sign",
  skin: "text_sign",
  text,
  type: "equipment",
  x: 7,
  y: 3,
});

function readSign(text: unknown) {
  return readFarmData({
    buildings: [],
    crops: {},
    cutBushes: [],
    date: 0,
    equipment: { 3: { 7: [textSign(text)] } },
    farm: "beach",
    houseUpgrades: [],
    petBowlPaints: [],
    version: 6,
  })?.data.equipment[3][7][0];
}

describe("the text of a Text Sign with characters that the font does not have", () => {
  it("drops them, and then cuts the text to 60 characters and its spaces", () => {
    const sixty = `${"a".repeat(30)}${"b".repeat(30)}`;

    expect(cleanSignText("Café 🌾 menu ")).toBe("Caf  menu");
    expect(cleanSignText(`${"a".repeat(30)}é${"b".repeat(30)}🌾!`)).toBe(sixty);
    expect(cleanSignText("🌾 ñ")).toBeUndefined();
  });

  it("drops them from the text of a file that the planner reads", () => {
    expect(readSign("Café → 2")).toStrictEqual(textSign("Caf  2"));
  });

  it("keeps a sign with no text when it has only such characters", () => {
    const { text: _text, ...withoutText } = textSign("🌾");

    expect(readSign("🌾")).toStrictEqual(withoutText);
  });
});
