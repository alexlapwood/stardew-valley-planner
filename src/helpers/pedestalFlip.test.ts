import { byTile, thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import { readFarmData, toSavedFarmData } from "../state/farmData";
import { newFarmData } from "../state/plan";
import { isFlippedOnPedestal } from "./pedestalFlip";
import { renderHeldToContext } from "./renderHeld";

// The Item Pedestal is 1 by 1 at 12, 20. A held thing is on the tile of its
// holder.
const pedestalTile = { x: 12, y: 20 };
const pedestal = thing("item_pedestal", pedestalTile, 0);
const heldOn = (
  equipmentId: string,
  dateInstalled: number,
  more: Partial<IInstalledEquipment> = {},
) => thing(equipmentId, pedestalTile, dateInstalled, { slot: "held", ...more });

const days = Array.from({ length: 200 }, (_, day) => day);

const flipsOf = (equipmentId: string, skin?: string) =>
  days.map((day) =>
    isFlippedOnPedestal(
      heldOn(equipmentId, day, skin === undefined ? {} : { skin }),
    ),
  );

function dayWhen(flipped: boolean) {
  const day = days.find(
    (candidate) =>
      isFlippedOnPedestal(heldOn("parsnip_seeds", candidate)) === flipped,
  );

  if (day === undefined) {
    throw new Error(`No day with flipped ${flipped}`);
  }

  return day;
}

function drawStepsOf(held: IInstalledEquipment) {
  const steps: unknown[][] = [];
  const step =
    (name: string) =>
    (...args: unknown[]) => {
      steps.push([name, ...args]);
    };
  const context = {
    drawImage: (_image: unknown, ...args: unknown[]) => {
      steps.push(["draw", ...args]);
    },
    restore: step("restore"),
    save: step("save"),
    scale: step("scale"),
    translate: step("translate"),
  } as unknown as CanvasRenderingContext2D;

  renderHeldToContext(context, {} as CanvasImageSource, held, pedestal, {
    date: held.dateInstalled,
  });

  return steps;
}

describe("the flip of a thing on an Item Pedestal (SV › Object)", () => {
  it.each([
    ["seeds, id 472", "parsnip_seeds", undefined],
    ["an Emerald, id 60", "emerald", undefined],
    ["Coal, id 382, just under the ores", "coal", undefined],
    [
      "a Nautilus Shell, id 392, just over the Stone",
      "nautilus_shell",
      undefined,
    ],
    ["a fence, an object in the hand", "fence", "wood_fence"],
    ["a floor, an object in the hand", "flooring", "wood_floor"],
    ["a sprinkler", "sprinkler", "sprinkler"],
  ])("can flip %s", (_, equipmentId, skin) => {
    const flips = flipsOf(equipmentId, skin);

    expect(flips).toContain(true);
    expect(flips).toContain(false);
  });

  it.each([
    ["a big craftable", "keg"],
    ["a big craftable with a number id above 52", "chest"],
    ["a Parsnip, id 24, not above 52", "parsnip"],
    ["Lumber, id 30, not above 52", "lumber"],
    ["Gold Ore, id 384", "gold_ore"],
    ["Iridium Ore, id 386", "iridium_ore"],
    ["Wood, id 388", "wood"],
    ["Stone, id 390", "stone"],
    ["an object with a name id", "moss"],
    ["a crop of 1.6 with a name id", "carrot"],
  ])("never flips %s", (_, equipmentId) => {
    expect(flipsOf(equipmentId)).not.toContain(true);
  });

  it("flips about half of the objects that it can flip, as Game1.random.NextBool does", () => {
    const flips = ["parsnip_seeds", "emerald", "sprinkler"].flatMap(
      (equipmentId) =>
        Array.from({ length: 20 * 10 * 10 }, (_, index) =>
          isFlippedOnPedestal(
            thing(
              equipmentId,
              { x: index % 20, y: Math.floor(index / 20) % 10 },
              Math.floor(index / 200),
              { slot: "held" },
            ),
          ),
        ),
    );
    const share = flips.filter(Boolean).length / flips.length;

    expect(share).toBeGreaterThan(0.47);
    expect(share).toBeLessThan(0.53);
  });

  it("takes a new roll for another tile, another start day or another item", () => {
    const base = heldOn("parsnip_seeds", 0);
    const flipsWhen = (
      change: (index: number) => Partial<IInstalledEquipment>,
    ) =>
      new Set(
        Array.from({ length: 40 }, (_, index) =>
          isFlippedOnPedestal({ ...base, ...change(index) }),
        ),
      );

    expect(flipsWhen((index) => ({ x: index }))).toEqual(
      new Set([true, false]),
    );
    expect(flipsWhen((index) => ({ y: index }))).toEqual(
      new Set([true, false]),
    );
    expect(flipsWhen((index) => ({ dateInstalled: index }))).toEqual(
      new Set([true, false]),
    );
    expect(
      new Set(
        [
          "parsnip_seeds",
          "emerald",
          "coal",
          "nautilus_shell",
          "albacore",
          "amethyst",
          "anchor",
          "anchovy",
        ].map((equipmentId) => isFlippedOnPedestal(heldOn(equipmentId, 0))),
      ),
    ).toEqual(new Set([true, false]));
  });

  it("gives the same flip each time for the same thing", () => {
    expect(flipsOf("parsnip_seeds")).toEqual(flipsOf("parsnip_seeds"));
  });

  it("keeps the flip of each held thing after a save and a reload of the plan", () => {
    const held = days
      .slice(0, 40)
      .map((day) =>
        thing("parsnip_seeds", { x: day, y: 20 }, day, { slot: "held" }),
      );
    const pedestals = held.map((thingOn) => thing("item_pedestal", thingOn, 0));
    const saved = toSavedFarmData({
      ...newFarmData("standard"),
      equipment: byTile([...pedestals, ...held]),
    });
    const reloaded = readFarmData(JSON.parse(saved))?.data.equipment;
    const reloadedHeld = held.map(({ x, y }) =>
      reloaded?.[y]?.[x]?.find(({ slot }) => slot === "held"),
    );

    expect(held.map(isFlippedOnPedestal)).toContain(true);
    expect(
      reloadedHeld.map((thingOn) => thingOn && isFlippedOnPedestal(thingOn)),
    ).toEqual(held.map(isFlippedOnPedestal));
  });
});

describe("drawing a flipped thing on an Item Pedestal", () => {
  const shadow =
    items.item_pedestal.skins.item_pedestal?.pedestal?.heldShadow ?? [];
  const [sx, sy, width, height] = items.parsnip_seeds.skins.parsnip_seeds
    ?.icon ?? [0, 0, 0, 0];

  it("draws a flipped object mirrored in its own place, over its shadow, which is not mirrored", () => {
    expect(drawStepsOf(heldOn("parsnip_seeds", dayWhen(true)))).toEqual([
      ["draw", ...shadow, 194, 312, 12, 7],
      ["save"],
      ["translate", 192 + width, 301],
      ["scale", -1, 1],
      ["draw", sx, sy, width, height, 0, 0, width, height],
      ["restore"],
    ]);
  });

  it("draws an object that is not flipped with no mirror", () => {
    expect(drawStepsOf(heldOn("parsnip_seeds", dayWhen(false)))).toEqual([
      ["draw", ...shadow, 194, 312, 12, 7],
      ["draw", sx, sy, width, height, 192, 301, width, height],
    ]);
  });
});
