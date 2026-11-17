import { planOf, thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import {
  getPrismaticNextChange,
  hasShownPrismatic,
  isPrismatic,
  isPrismaticInHand,
} from "./prismaticHats";

const tile = { x: 10, y: 20 };
const rarecrow = thing("scarecrow", tile, 0, { skin: "rarecrow_126" });
const hatOn = (equipmentId: string, more: Partial<IInstalledEquipment> = {}) =>
  thing(equipmentId, tile, 3, { slot: "hat", ...more });
const shownOn = (hat: IInstalledEquipment, date = 5) =>
  hasShownPrismatic(planOf(rarecrow, hat), date);

describe("the Prismatic hats of the game data", () => {
  it("marks only the Magic Cowboy Hat and the Magic Turban, the hats with the Prismatic tag (SV › Objects.Hat.load), and the 4 prismatic shirts and the 2 prismatic pants (Objects.Clothing.LoadData)", () => {
    const prismatic = Object.entries(items).flatMap(([itemId, item]) =>
      item.skinOrder
        .filter((skin) => item.skins[skin]?.prismatic === true)
        .map((skin) => [itemId, item.skins[skin]?.itemId]),
    );

    expect(
      prismatic.toSorted((a, b) => a.join().localeCompare(b.join())),
    ).toEqual([
      ["magic_cowboy_hat", "(H)73"],
      ["magic_sprinkle_shirt", "(S)1997"],
      ["magic_turban", "(H)74"],
      ["prismatic_genie_pants", "(P)999"],
      ["prismatic_pants", "(P)998"],
      ["prismatic_shirt", "(S)1223"],
      ["prismatic_shirt", "(S)1998"],
      ["prismatic_shirt", "(S)1999"],
    ]);
  });

  it("tells a Prismatic hat from a hat that keeps its colours", () => {
    expect(isPrismatic(hatOn("magic_turban"))).toBe(true);
    expect(isPrismatic(hatOn("cowboy_hat"))).toBe(false);
    expect(isPrismatic(hatOn("party_hat", { skin: "party_hat_58" }))).toBe(
      false,
    );
  });
});

describe("isPrismaticInHand", () => {
  it("is true for a Prismatic hat in hand, also with no skin in hand", () => {
    expect(
      isPrismaticInHand({ id: "magic_cowboy_hat", type: "equipment" }),
    ).toBe(true);
    expect(
      isPrismaticInHand({
        id: "magic_turban",
        skin: "magic_turban",
        type: "equipment",
      }),
    ).toBe(true);
  });

  it("is false for another hat, a crop, or an empty hand", () => {
    expect(isPrismaticInHand({ id: "cowboy_hat", type: "equipment" })).toBe(
      false,
    );
    expect(isPrismaticInHand({ id: "parsnip", type: "crop" })).toBe(false);
    expect(isPrismaticInHand(undefined)).toBe(false);
  });
});

describe("hasShownPrismatic", () => {
  it("is true while a Prismatic hat shows in its holder on the date", () => {
    expect(shownOn(hatOn("magic_turban"))).toBe(true);
  });

  it("is false before the hat goes on, after it goes, with no holder, and for a hat that keeps its colours", () => {
    expect(shownOn(hatOn("magic_turban"), 2)).toBe(false);
    expect(shownOn(hatOn("magic_turban", { dateDestroyed: 5 }))).toBe(false);
    expect(hasShownPrismatic(planOf(hatOn("magic_turban")), 5)).toBe(false);
    expect(shownOn(hatOn("cowboy_hat"))).toBe(false);
  });

  it("is true while a prismatic shirt or pants show on a mannequin, so that the map changes their colour too", () => {
    const mannequin = thing("mannequin_f", tile, 0);
    const wornOn = (equipmentId: string, slot: THeldSlot) =>
      hasShownPrismatic(
        planOf(mannequin, thing(equipmentId, tile, 3, { slot })),
        5,
      );

    expect(wornOn("magic_sprinkle_shirt", "shirt")).toBe(true);
    expect(wornOn("prismatic_pants", "pants")).toBe(true);
    expect(wornOn("baggy_pants", "pants")).toBe(false);
    expect(
      isPrismaticInHand({ id: "prismatic_shirt", type: "equipment" }),
    ).toBe(true);
  });
});

describe("getPrismaticNextChange", () => {
  it("changes at each frame of 100 ms while a Prismatic hat shows", () => {
    expect([0, 50, 100, 8999].map(getPrismaticNextChange(true))).toEqual([
      100, 100, 200, 9000,
    ]);
  });

  it("sets no timer when no Prismatic hat shows", () => {
    expect(getPrismaticNextChange(false)(0)).toBe(Infinity);
  });
});
