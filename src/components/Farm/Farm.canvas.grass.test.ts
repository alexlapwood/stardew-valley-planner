import {
  cursorOn,
  drawPlanSprites,
  highlightOf,
  installed,
  isImageOf,
  runsOf,
} from "../../__helpers__/farmCanvas";
import { grass } from "../../data/game/grass.json";
import { atlasUrls } from "../../helpers/atlas";
import { getGrassBlades } from "../../helpers/grassLook";
import type { IRegion } from "./Farm.region";

const grassCellOn = (x: number, y: number) =>
  installed("grass_starter", "grass_starter", x, y);

interface IGrassOptions {
  date?: number;
  highlightedRegion?: IRegion;
  selectedItem?: ISelectedItem;
}

// A blade has the place of its frame in the grass atlas, and a highlight has
// its place on the farm.
function drawGrass(equipment: IFarmEquipment, options: IGrassOptions = {}) {
  return drawPlanSprites({
    date: options.date ?? 0,
    equipment,
    highlightedRegion: options.highlightedRegion,
    selectedItem: options.selectedItem,
  }).flatMap(({ args, image }) => {
    if (isImageOf(image, atlasUrls.grass)) {
      return [`blade ${args[0]},${args[1]}`];
    }

    if (isImageOf(image, atlasUrls.items)) {
      return ["item"];
    }

    const highlight = highlightOf(image);

    return highlight === undefined
      ? []
      : [`${highlight} ${args[4] / 16},${args[5] / 16}`];
  });
}

const bladesOf = (names: readonly string[]) =>
  names.filter((name) => name.startsWith("blade"));

const itemsOf = (names: readonly string[]) =>
  names.filter((name) => name === "item");

const framesOf = (season: string) =>
  (grass.types.grass.seasons[season] ?? []).map(([x, y]) => `blade ${x},${y}`);

describe("drawPlan with grass", () => {
  it("draws 4 blades for each grass of the plan, in the frames of the season, and the frost look in winter", () => {
    const equipment = {
      5: { 8: [grassCellOn(8, 5)], 9: [grassCellOn(9, 5)] },
    };
    const spring = bladesOf(drawGrass(equipment));
    const winter = bladesOf(drawGrass(equipment, { date: 84 }));

    expect([spring.length, winter.length]).toEqual([8, 8]);
    expect(spring.filter((name) => !framesOf("spring").includes(name))).toEqual(
      [],
    );
    expect(winter.filter((name) => !framesOf("winter").includes(name))).toEqual(
      [],
    );
  });

  it("draws the grass in hand over its green tile, with no item sprite", () => {
    const names = drawGrass(
      {},
      {
        highlightedRegion: cursorOn(8, 5),
        selectedItem: { id: "grass_starter", type: "equipment" },
      },
    );

    expect(bladesOf(names)).toHaveLength(4);
    expect(names.indexOf("green 8,5")).toBeGreaterThan(-1);
    expect(names.indexOf("green 8,5")).toBeLessThan(
      names.findIndex((name) => name.startsWith("blade")),
    );
    expect(names).not.toContain("item");
  });

  // SV › Grass.draw sorts each blade by its own depth: a low blade from 1
  // pixel over the bottom of its tile to 3 pixels past it, and Furniture.draw
  // a chair 2 pixels over the bottom.
  it("draws both low blades of a tile over a chair on it, and the top blades under it", () => {
    const names = drawGrass({
      5: {
        8: [grassCellOn(8, 5), installed("birch_chair", "birch_chair", 8, 5)],
      },
    });

    expect(names.map((name) => (name === "item" ? name : "blade"))).toEqual([
      "blade",
      "blade",
      "item",
      "blade",
      "blade",
    ]);
  });

  // A Keg sorts 6 pixels over the bottom of its tile, plus x ÷ 40
  // (SV › Object.draw), and a top blade with the most offset 5 pixels over it.
  it("draws a top blade with the most offset over a Keg on its tile, and the other top blade under it", () => {
    const x = Array.from({ length: 16 }, (_, index) => index + 2).find(
      (candidate) =>
        getGrassBlades({ grass: "grass", x: candidate, y: 5 }, "spring", false)
          .slice(0, 2)
          .filter(({ sortY }) => sortY === 11).length === 1,
    );

    if (x === undefined) {
      throw new Error("No tile of the row has 1 top blade of the most offset");
    }

    const names = drawGrass({
      5: { [x]: [grassCellOn(x, 5), installed("keg", "keg", x, 5)] },
    });

    expect(names.map((name) => (name === "item" ? name : "blade"))).toEqual([
      "blade",
      "item",
      "blade",
      "blade",
      "blade",
    ]);
  });

  it("draws the floors and the rugs on the ground, under all the blades and the sprites", () => {
    const kindPaths = [
      ["blade", atlasUrls.grass],
      ["floor", atlasUrls.flooring],
      ["item", atlasUrls.items],
    ];
    const kinds = drawPlanSprites({
      equipment: {
        5: {
          6: [
            installed("flooring", "wood_floor", 6, 5),
            installed("birch_chair", "birch_chair", 6, 5),
          ],
          7: [installed("wrapper", "wrapper", 7, 5)],
          8: [grassCellOn(8, 5)],
        },
      },
    }).flatMap(({ image }) => {
      const kind = kindPaths.find(([, path]) => isImageOf(image, path))?.[0];

      return kind === undefined ? [] : [kind];
    });

    expect(runsOf(kinds)).toEqual(["floor", "item", "blade", "item", "blade"]);
  });

  it("draws a starter on a table as an item on the table, and no grass", () => {
    const table = installed("oak_table", "oak_table", 8, 5);
    const held: IInstalledEquipment = { ...grassCellOn(8, 5), slot: "held" };
    const withStarter = drawGrass({ 5: { 8: [table, held] } });

    expect(bladesOf(withStarter)).toEqual([]);
    expect(itemsOf(withStarter).length).toBeGreaterThan(
      itemsOf(drawGrass({ 5: { 8: [table] } })).length,
    );
  });
});
