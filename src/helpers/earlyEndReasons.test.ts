import { planBush } from "../__helpers__/bushes";
import { describeEarlyEnds, describeEraseEnds } from "./earlyEndReasons";
import type { IEndCause } from "./endCauses";
import type { IEraseEnd } from "./eraseEnds";
import type { TPlanThing } from "./planThings";
import type { IEarlyEnd } from "./shownDays";
import { getTooltipText } from "./tooltip";

const viewDate = 2;
const nextYear = 112;

function crop(
  x: number,
  y: number,
  datePlanted = viewDate,
  cropId = "parsnip",
): IPlantedCrop {
  return { cropId, datePlanted, type: "crop", x, y };
}

function tree(
  treeId: string,
  x: number,
  y: number,
  datePlanted = viewDate,
): IPlantedTree {
  return { datePlanted, treeId, type: "tree", x, y };
}

function equipment(
  equipmentId: string,
  skin: string,
  x: number,
  y: number,
  dateInstalled = viewDate,
): IInstalledEquipment {
  return { dateInstalled, equipmentId, skin, type: "equipment", x, y };
}

function building(
  buildingId: string,
  x: number,
  y: number,
  datePlaced = viewDate,
): IPlannedBuilding {
  return { buildingId, datePlaced, x, y };
}

const woodFence = (x: number, y: number, date?: number) =>
  equipment("fence", "wood_fence", x, y, date);

function endAt(
  newThing: TPlanThing,
  later: TPlanThing,
  day: number,
  reason: IEndCause["reason"] = "tile",
): IEarlyEnd {
  const tile = { x: newThing.x, y: newThing.y };

  return { cause: { day, reason, thing: later, tile }, tiles: [tile] };
}

const linesOf = (
  newThings: readonly TPlanThing[],
  earlyEnds: readonly IEarlyEnd[],
) =>
  describeEarlyEnds(newThings, earlyEnds, viewDate).map((line) =>
    getTooltipText([line]),
  );

const crops = (count: number) =>
  Array.from({ length: count }, (_, index) => crop(index, 0));

describe("describeEarlyEnds for 1 thing", () => {
  it("gives no lines when the thing does not end early", () => {
    expect(linesOf([crop(0, 0)], [])).toEqual([]);
  });

  it("gives the end of the thing and its first cause", () => {
    const coop = building("coop", 10, 30);

    expect(linesOf([coop], [endAt(coop, crop(11, 31, 19), 19)])).toEqual([
      "🏚️ Ends on Sp 20",
      "🌱 A Parsnip is here",
    ]);
  });

  it("gives the year of an end that is not in the year on view", () => {
    const fence = woodFence(0, 0);

    expect(
      linesOf(
        [fence],
        [endAt(fence, crop(0, 0, nextYear + 19), nextYear + 19)],
      ),
    ).toEqual(["🪵 Ends on Sp 20, Y2", "🌱 A Parsnip is here"]);
  });

  it.each<[string, TPlanThing]>([
    ["🌱", crop(0, 0)],
    ["🌳", tree("apple", 0, 0)],
    ["🌿", tree("tea_bush", 0, 0)],
    ["🌿", planBush("medium", { x: 0, y: 0 })],
    ["🪵", woodFence(0, 0)],
    ["🧱", equipment("flooring", "wood_floor", 0, 0)],
    ["🪑", equipment("oak_chair", "oak_chair", 0, 0)],
    ["🪑", equipment("wrapper", "wrapper", 0, 0)],
    ["📦", equipment("scarecrow", "scarecrow", 0, 0)],
    ["🌾", equipment("grass_starter", "grass_starter", 0, 0)],
    ["🏚️", building("well", 0, 0)],
  ])("gives the end with the icon %s of the new thing", (icon, newThing) => {
    const [endLine] = linesOf(
      [newThing],
      [endAt(newThing, building("barn", 0, 0, 10), 10)],
    );

    expect(endLine).toBe(`${icon} Ends on Sp 11`);
  });

  it.each<[string, TPlanThing, IEndCause["reason"]]>([
    ["🏡 A Coop is here", building("coop", 0, 0, 10), "tile"],
    ["🌱 A Cauliflower is here", crop(0, 0, 10, "cauliflower"), "tile"],
    ["🌳 An Apple Tree is here", tree("apple", 0, 0, 10), "tile"],
    ["🌿 A Tea Bush is here", tree("tea_bush", 0, 0, 10), "tile"],
    ["🪵 A Wood Fence is here", woodFence(0, 0, 10), "tile"],
    [
      "🧱 A Stone Floor is here",
      equipment("flooring", "stone_floor", 0, 0, 10),
      "tile",
    ],
    [
      "🪑 An Oak Chair is here",
      equipment("oak_chair", "oak_chair", 0, 0, 10),
      "tile",
    ],
    ["🪑 A Wrapper is here", equipment("wrapper", "wrapper", 0, 0, 10), "tile"],
    [
      "📦 An Iridium Sprinkler is here",
      equipment("sprinkler", "iridium_sprinkler", 0, 0, 10),
      "tile",
    ],
    [
      "🚪 A Barn needs the tile below its door",
      building("barn", 0, -4, 10),
      "door",
    ],
    [
      "🌳 A Cherry Tree is planted too close",
      tree("cherry", 2, 2, 10),
      "spacing",
    ],
  ])("names the cause: %s", (line, later, reason) => {
    const newThing = crop(0, 0);

    expect(linesOf([newThing], [endAt(newThing, later, 10, reason)])).toEqual([
      "🌱 Ends on Sp 11",
      line,
    ]);
  });

  it("says that a later building cuts new grass, and names grass that is here", () => {
    const grass = equipment("grass_starter", "grass_starter", 0, 0);
    const blueGrass = equipment(
      "blue_grass_starter",
      "blue_grass_starter",
      0,
      0,
      10,
    );
    const newCrop = crop(0, 0);

    expect(
      linesOf([grass], [endAt(grass, building("barn", 0, 0, 10), 10, "cut")]),
    ).toEqual(["🌾 Ends on Sp 11", "🏡 A Barn cuts the grass"]);
    expect(linesOf([newCrop], [endAt(newCrop, blueGrass, 10)])).toEqual([
      "🌱 Ends on Sp 11",
      "🌾 A Blue Grass Starter is here",
    ]);
  });
});

describe("describeEarlyEnds for a drag", () => {
  it("gives the count, and 1 line for a cause and day", () => {
    const newCrops = crops(4);
    const barn = building("barn", 0, 0, 10);

    expect(
      linesOf(newCrops, [
        endAt(newCrops[0], barn, 10),
        endAt(newCrops[1], barn, 10),
      ]),
    ).toEqual(["⏳ 2 of 4 crops end early", "🏡 Barn · Sp 11 · 2 Parsnip"]);
  });

  it("gives the count of 1 thing that ends early", () => {
    const newCrops = crops(2);

    expect(linesOf(newCrops, [endAt(newCrops[1], crop(1, 0, 19), 19)])).toEqual(
      ["⏳ 1 of 2 crops ends early", "🌱 Parsnip · Sp 20 · 1 Parsnip"],
    );
  });

  it("gives 3 causes and days earliest first, with 1 line for each day of the same cause", () => {
    const newCrops = crops(5);
    const barn = building("barn", 0, 0, 5);

    expect(
      linesOf(newCrops, [
        endAt(newCrops[0], crop(0, 0, 19), 19),
        endAt(newCrops[1], barn, 5),
        endAt(newCrops[2], crop(2, 0, 4), 4),
        endAt(newCrops[3], barn, 5),
      ]),
    ).toEqual([
      "⏳ 4 of 5 crops end early",
      "🌱 Parsnip · Sp 5 · 1 Parsnip",
      "🏡 Barn · Sp 6 · 2 Parsnip",
      "🌱 Parsnip · Sp 20 · 1 Parsnip",
    ]);
  });

  it("gives the first 3 of 5 causes and days, and the count of the others", () => {
    const newCrops = crops(6);

    expect(
      linesOf(newCrops, [
        endAt(newCrops[0], woodFence(0, 0, nextYear + 3), nextYear + 3),
        endAt(newCrops[1], building("barn", 0, -4, 8), 8, "door"),
        endAt(newCrops[2], tree("apple", 2, 0, 6), 6),
        endAt(newCrops[3], crop(3, 0, 4), 4),
        endAt(newCrops[4], building("coop", 4, 0, 30), 30),
      ]),
    ).toEqual([
      "⏳ 5 of 6 crops end early",
      "🌱 Parsnip · Sp 5 · 1 Parsnip",
      "🌳 Apple Tree · Sp 7 · 1 Parsnip",
      "🚪 Barn door · Sp 9 · 1 Parsnip",
      "+ 2 more",
    ]);
  });

  it.each<[string, (x: number) => TPlanThing]>([
    ["crops", (x) => crop(x, 0)],
    ["trees", (x) => tree("apple", x, 0)],
    ["tea bushes", (x) => tree("tea_bush", x, 0)],
    ["bushes", (x) => planBush("medium", { x: x * 2, y: 0 })],
    ["fences", (x) => equipment("fence", "gate", x, 0)],
    ["floors", (x) => equipment("flooring", "wood_floor", x, 0)],
    ["pieces of furniture", (x) => equipment("oak_chair", "oak_chair", x, 0)],
    ["items", (x) => equipment("scarecrow", "scarecrow", x, 0)],
    ["tappers", (x) => equipment("heavy_tapper", "heavy_tapper", x, 0)],
    ["grass tiles", (x) => equipment("grass_starter", "grass_starter", x, 0)],
  ])("names the new things %s", (plural, thingAt) => {
    const newThings = [thingAt(0), thingAt(1), thingAt(2)];
    const coop = building("coop", 0, 0, 10);

    expect(
      linesOf(newThings, [
        endAt(newThings[0], coop, 10),
        endAt(newThings[2], coop, 10),
      ])[0],
    ).toBe(`⏳ 2 of 3 ${plural} end early`);
  });
});

const bushAt = (size: TBushSize, x: number) => planBush(size, { x, y: 0 });

describe("describeEarlyEnds for a drag of map bushes", () => {
  const barn = building("barn", 0, 0, 10);
  const parsnipOn19 = crop(0, 0, 19);

  it("counts the bushes of a group with the plural of their size name when all are 1 size", () => {
    const bushes = [
      bushAt("medium", 0),
      bushAt("medium", 2),
      bushAt("medium", 4),
    ];

    expect(
      linesOf(bushes, [
        endAt(bushes[0], barn, 10),
        endAt(bushes[1], barn, 10),
        endAt(bushes[2], parsnipOn19, 19),
      ]).slice(1),
    ).toEqual([
      "🏡 Barn · Sp 11 · 2 Medium Bushes",
      "🌱 Parsnip · Sp 20 · 1 Medium Bush",
    ]);
  });

  it('counts the bushes of a group as "bushes" when the drag has more than 1 size', () => {
    const bushes = [
      bushAt("medium", 0),
      bushAt("small", 2),
      bushAt("large", 3),
    ];

    expect(
      linesOf(bushes, [
        endAt(bushes[0], barn, 10),
        endAt(bushes[1], barn, 10),
        endAt(bushes[2], parsnipOn19, 19),
      ]),
    ).toEqual([
      "⏳ 3 of 3 bushes end early",
      "🏡 Barn · Sp 11 · 2 bushes",
      "🌱 Parsnip · Sp 20 · 1 bush",
    ]);
  });
});

const tapperOn = (x: number, dateInstalled: number, equipmentId = "tapper") =>
  equipment(equipmentId, equipmentId, x, 0, dateInstalled);

function endOf(
  thing: IInstalledEquipment,
  reason: IEraseEnd["reason"] = "smallTree",
  holder: IEraseEnd["holder"] = tree("oak_tree", thing.x, thing.y, 0),
): IEraseEnd {
  return { holder, reason, thing };
}

const eraseLinesOf = (ends: readonly IEraseEnd[]) =>
  describeEraseEnds(ends).map((line) => getTooltipText([line]));

const tableOn = (x: number) => equipment("oak_table", "oak_table", x, 0, 0);

describe("describeEraseEnds for the things that an erase removes but does not take", () => {
  it("gives no lines when the erase removes no thing", () => {
    expect(eraseLinesOf([])).toEqual([]);
  });

  it("names 1 tapper that is removed, and says that its tree stays small", () => {
    expect(eraseLinesOf([endOf(tapperOn(0, 12))])).toEqual([
      "🗑️ A Tapper is removed",
      "🌳 Its tree stays small",
    ]);
  });

  it("names 1 tapper that is removed, and says that its tree goes", () => {
    expect(eraseLinesOf([endOf(tapperOn(0, 12), "holder")])).toEqual([
      "🗑️ A Tapper is removed",
      "🌳 Its tree goes",
    ]);
  });

  it("names the holder that goes of a held thing that is not a tapper", () => {
    expect(
      eraseLinesOf([
        endOf(equipment("wine", "wine", 0, 0, 12), "holder", tableOn(0)),
      ]),
    ).toEqual(["🗑️ A Wine is removed", "🪑 Its table goes"]);
  });

  it("names the holders that go of more held things in the plural, because each has its own holder", () => {
    expect(
      eraseLinesOf(
        [0, 1].map((x) =>
          endOf(equipment("wine", "wine", x, 0, 12), "holder", tableOn(x)),
        ),
      ),
    ).toEqual(["🗑️ 2 items are removed", "🪑 Their tables go · 2 Wine"]);
  });

  it("gives no start day, also for a start day that is not in the year on view", () => {
    expect(eraseLinesOf([endOf(tapperOn(0, nextYear + 12))])[0]).toBe(
      "🗑️ A Tapper is removed",
    );
  });

  it("gives the count of more tappers, and 1 line for all the start days of a cause", () => {
    expect(
      eraseLinesOf(
        [tapperOn(0, 14), tapperOn(1, 12), tapperOn(2, nextYear + 12)].map(
          (tapper) => endOf(tapper),
        ),
      ),
    ).toEqual([
      "🗑️ 3 tappers are removed",
      "🌳 Their trees stay small · 3 Tapper",
    ]);
  });

  it('counts a Tapper and a Heavy Tapper as "tappers"', () => {
    expect(
      eraseLinesOf([
        endOf(tapperOn(0, 12)),
        endOf(tapperOn(1, 12, "heavy_tapper")),
      ]),
    ).toEqual([
      "🗑️ 2 tappers are removed",
      "🌳 Their trees stay small · 2 tappers",
    ]);
  });

  it("gives 1 line for each cause, in the order of the first end of each, and the singular for a cause of 1 thing", () => {
    expect(
      eraseLinesOf([
        endOf(tapperOn(0, 14), "holder"),
        endOf(tapperOn(1, 12)),
        endOf(tapperOn(2, 12), "holder"),
      ]),
    ).toEqual([
      "🗑️ 3 tappers are removed",
      "🌳 Their trees go · 2 Tapper",
      "🌳 Its tree stays small · 1 Tapper",
    ]);
  });

  it('counts a tapper and a thing of another kind as "items"', () => {
    expect(
      eraseLinesOf([
        endOf(tapperOn(0, 12), "holder"),
        endOf(equipment("wine", "wine", 5, 0, 12), "holder", tableOn(5)),
      ]),
    ).toEqual([
      "🗑️ 2 items are removed",
      "🌳 Its tree goes · 1 item",
      "🪑 Its table goes · 1 item",
    ]);
  });

  it("gives the first 3 causes, and the count of the others", () => {
    const sign = equipment("sign", "wood_sign", 6, 0, 0);
    const pedestal = equipment("item_pedestal", "item_pedestal", 7, 0, 0);
    const wineIn = ({ x }: IInstalledEquipment) =>
      equipment("wine", "wine", x, 0, 12);

    expect(
      eraseLinesOf([
        endOf(tapperOn(0, 12)),
        endOf(tapperOn(1, 12), "holder"),
        ...[tableOn(5), sign, pedestal].map((holder) =>
          endOf(wineIn(holder), "holder", holder),
        ),
      ]),
    ).toEqual([
      "🗑️ 5 items are removed",
      "🌳 Its tree stays small · 1 item",
      "🌳 Its tree goes · 1 item",
      "🪑 Its table goes · 1 item",
      "+ 2 more",
    ]);
  });
});
