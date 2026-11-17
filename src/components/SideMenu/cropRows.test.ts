import { crops } from "../../data/game/crops.json";
import { giantCrops } from "../../data/game/giantCrops.json";
import {
  getCropIdsInSeason,
  getCropRows,
  getGiantCropIdsInSeason,
  isInSeasonInHand,
  searchCropIds,
  searchGiantCropIds,
} from "./cropRows";

const spring = 0;
const summer = 28;
const winter = 28 * 3;

function cropNames(date: number) {
  return getCropIdsInSeason(date).map((cropId) => crops[cropId].name);
}

describe("getCropIdsInSeason", () => {
  it("has only the crops that grow in the season of the date", () => {
    expect(
      getCropIdsInSeason(summer).every((cropId) =>
        crops[cropId].seasons.includes("summer"),
      ),
    ).toBe(true);
    expect(getCropIdsInSeason(summer)).not.toContain("parsnip");
    expect(getCropIdsInSeason(spring)).toContain("parsnip");
  });

  it("sorts the crops A-Z by the name the user sees", () => {
    expect(cropNames(summer)).toEqual(
      cropNames(summer).toSorted((a, b) => a.localeCompare(b)),
    );
  });

  it("does not list indoor-only crops", () => {
    expect(getCropIdsInSeason(winter)).not.toContain("cactus_fruit");
  });

  it("lists the crops for the season of a later year", () => {
    expect(getCropIdsInSeason(28 * 4 + summer)).toEqual(
      getCropIdsInSeason(summer),
    );
  });
});

describe("searchCropIds", () => {
  it("finds only the given crops, in their order", () => {
    expect(
      searchCropIds(["strawberry", "melon", "blueberry", "parsnip"], "berr"),
    ).toEqual(["strawberry", "blueberry"]);
  });

  it("finds only the crops in season when it gets the crops in season", () => {
    expect(searchCropIds(getCropIdsInSeason(summer), "melon")).toEqual([
      "melon",
    ]);
    expect(searchCropIds(getCropIdsInSeason(spring), "melon")).toEqual([]);
  });
});

describe("the giant crops of the Crops tab", () => {
  const fall = 28 * 2;
  const inHandOn = (item: ISelectedItem) =>
    [spring, fall, winter].map((date) => isInSeasonInHand(item, date));

  it.each([
    [spring, ["giant_cauliflower", "giant_qi_fruit"]],
    [summer, ["giant_melon", "giant_qi_fruit"]],
    [fall, ["giant_pumpkin", "giant_qi_fruit"]],
    [winter, ["giant_powdermelon", "giant_qi_fruit"]],
    [28 * 4 + fall, ["giant_pumpkin", "giant_qi_fruit"]],
  ])(
    "lists the giant crops of the seasons of their crops on day %i, and the Giant Qi Fruit in all seasons",
    (date, giantCropIds) => {
      expect(getGiantCropIdsInSeason(date).toSorted()).toEqual(giantCropIds);
    },
  );

  it("puts the giant crops A-Z with the seeds, by their names", () => {
    const rows = getCropRows(
      getCropIdsInSeason(fall),
      getGiantCropIdsInSeason(fall),
    );
    const giantRows = rows.filter(({ type }) => type === "giantCrop");
    const names = rows.map(({ id, type }) =>
      type === "crop" ? crops[id].name : giantCrops[id].name,
    );

    expect(giantRows.map(({ id }) => id)).toEqual([
      "giant_pumpkin",
      "giant_qi_fruit",
    ]);
    expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b)));
    expect(names.indexOf("Giant Pumpkin")).toBeGreaterThan(0);
    expect(names.indexOf("Giant Pumpkin")).toBeLessThan(names.length - 2);
  });

  it("keeps 1 row object for each thing, so the list draws no row again", () => {
    const first = getCropRows(["parsnip"], ["giant_cauliflower"]);

    expect(getCropRows(["parsnip"], ["giant_cauliflower"])).toEqual(first);
    expect(getCropRows(["parsnip"], ["giant_cauliflower"])[0]).toBe(first[0]);
  });

  it("finds a giant crop by its name", () => {
    const inFall = getGiantCropIdsInSeason(fall);
    const inSpring = getGiantCropIdsInSeason(spring);

    expect(searchGiantCropIds(inFall, "pump")).toEqual(["giant_pumpkin"]);
    expect(searchGiantCropIds(inSpring, "pump")).toEqual([]);
  });

  it("keeps a seed or a giant crop in hand only in the seasons that the tab shows it", () => {
    const pumpkin: ISelectedItem = { id: "giant_pumpkin", type: "giantCrop" };
    const qiFruit: ISelectedItem = { id: "giant_qi_fruit", type: "giantCrop" };
    const parsnip: ISelectedItem = { id: "parsnip", type: "crop" };
    const apple: ISelectedItem = { id: "apple", type: "tree" };

    expect(inHandOn(pumpkin)).toEqual([false, true, false]);
    expect(inHandOn(qiFruit)).toEqual([true, true, true]);
    expect(inHandOn(parsnip)).toEqual([true, false, false]);
    expect(inHandOn(apple)).toEqual([true, true, true]);
  });
});
