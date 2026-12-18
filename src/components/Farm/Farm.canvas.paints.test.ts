import {
  cursorOn,
  drawPlanSprites,
  highlightOf,
  installed,
  isImageOf,
  rectKey,
} from "../../__helpers__/farmCanvas";
import { buildings as buildingData } from "../../data/game/buildings.json";
import { atlasUrls } from "../../helpers/atlas";
import type { IRegion } from "./Farm.region";

const skinRect = (building: IBuilding, skin: string) =>
  rectKey(
    building.skins?.[skin]?.sprite.seasons?.spring ??
      building.skins?.[skin]?.sprite.sprite ??
      building.sprite.seasons?.spring ??
      building.sprite.sprite,
  );

const skinPieceNames = new Map<string, string>(
  (["cabin", "pet_bowl"] as const).flatMap((buildingId) => {
    const building = buildingData[buildingId];

    return [buildingId, ...Object.keys(building.skins ?? {})].map(
      (skin): [string, string] => [skinRect(building, skin), skin],
    );
  }),
);

interface ISkinDrawOptions {
  highlightedRegion?: IRegion;
  petBowlPaints?: IPlannedPaint[];
  selectedItem?: ISelectedItem;
}

function drawSkins(
  buildings: IPlannedBuilding[],
  date: number,
  { highlightedRegion, petBowlPaints, selectedItem }: ISkinDrawOptions = {},
) {
  const sprites = drawPlanSprites({
    buildings,
    date,
    highlightedRegion,
    petBowlPaints,
    selectedItem,
    time: 0,
  });

  return {
    names: sprites.flatMap(({ args, image }) => {
      const highlight = highlightOf(image);

      if (highlight !== undefined) {
        return [`${highlight} tile`];
      }

      const name = isImageOf(image, atlasUrls.buildings)
        ? skinPieceNames.get(rectKey(args))
        : undefined;

      return name === undefined ? [] : [`${name} at ${args[4]},${args[5]}`];
    }),
    shadows: sprites.filter(
      ({ args: [, sy], image }) =>
        isImageOf(image, atlasUrls.buildings) && sy === 0,
    ),
  };
}

// The cabin covers x 1-5 and y 1-3, so its sprite is at 16, 16 - 64. The pet
// bowl of the test scene is at 14, 4.
describe("drawPlan with skins and paints", () => {
  const cabin: IPlannedBuilding = {
    buildingId: "cabin",
    datePlaced: 2,
    paints: [{ datePainted: 6, skin: "plank_cabin" }],
    skin: "log_cabin",
    x: 1,
    y: 1,
  };

  it("draws the skin of the order until the paint day, and the painted skin from that day, with the same shadow", () => {
    const beforePaint = drawSkins([cabin], 5);
    const onPaintDay = drawSkins([cabin], 6);

    expect(beforePaint.names).toContain("log_cabin at 16,-48");
    expect(onPaintDay.names).toContain("plank_cabin at 16,-48");
    expect(onPaintDay.names).not.toContain("log_cabin at 16,-48");
    expect(onPaintDay.shadows.length).toBeGreaterThan(0);
    expect(onPaintDay.shadows).toEqual(beforePaint.shadows);
  });

  it("draws the fixed pet bowl with the skin of its last paint on the date", () => {
    const petBowlPaints = [
      { datePainted: 3, skin: "hay_pet_bowl" },
      { datePainted: 9, skin: "pet_bowl" },
    ];

    expect(
      [2, 3, 8, 9].map(
        (date) =>
          drawSkins([], date, { petBowlPaints }).names.find((name) =>
            name.includes("pet_bowl"),
          ) ?? "",
      ),
    ).toEqual([
      "pet_bowl at 224,64",
      "hay_pet_bowl at 224,64",
      "hay_pet_bowl at 224,64",
      "pet_bowl at 224,64",
    ]);
  });

  // The game draws the base with the floors, under them, and the bowl with
  // the sprites (SV › GameLocation.drawFloorDecorations, Building.draw).
  it("draws the base of the pet bowl in the look of its paint under a floor on its tile, and the bowl over the floor", () => {
    const hay = buildingData.pet_bowl.skins?.hay_pet_bowl?.sprite;
    const pieceNames = new Map([
      [rectKey(hay?.backgroundLayers?.[0]?.sprite ?? []), "hay base"],
      [rectKey(hay?.sprite ?? []), "hay bowl"],
    ]);
    const names = drawPlanSprites({
      date: 3,
      equipment: { 5: { 14: [installed("flooring", "wood_floor", 14, 5)] } },
      petBowlPaints: [{ datePainted: 3, skin: "hay_pet_bowl" }],
      time: 0,
    }).flatMap(({ args, image }) => {
      if (!(image instanceof HTMLImageElement)) {
        return [];
      }

      if (image.src.includes(atlasUrls.flooring)) {
        return ["floor"];
      }

      const name = pieceNames.get(rectKey(args));

      return name === undefined ? [] : [name];
    });

    expect(names).toEqual(["hay base", "floor", "hay bowl"]);
  });

  it("previews a new building with the picked skin at the cursor", () => {
    expect(
      drawSkins([], 2, {
        highlightedRegion: cursorOn(1, 1),
        selectedItem: { id: "cabin", skin: "trailer_cabin", type: "building" },
      }).names,
    ).toContain("trailer_cabin at 16,-48");
  });

  it("previews a paint on a building of the same type with the new look and green tiles", () => {
    const { names } = drawSkins([cabin], 7, {
      highlightedRegion: cursorOn(3, 2),
      selectedItem: { id: "cabin", skin: "rustic_cabin", type: "building" },
    });

    expect(names).toContain("rustic_cabin at 16,-48");
    expect(names).not.toContain("plank_cabin at 16,-48");
    expect(names.filter((name) => name === "green tile")).toHaveLength(5 * 3);
  });

  it("previews a paint on the fixed pet bowl with the new look and green tiles", () => {
    const { names } = drawSkins([], 2, {
      highlightedRegion: cursorOn(14, 4),
      selectedItem: {
        id: "pet_bowl",
        skin: "stone_pet_bowl",
        type: "building",
      },
    });

    expect(names).toContain("stone_pet_bowl at 224,64");
    expect(names).not.toContain("pet_bowl at 224,64");
    expect(names.filter((name) => name === "green tile")).toHaveLength(2 * 2);
  });

  it("shows red tiles and keeps the look when the building has the picked look", () => {
    const { names } = drawSkins([cabin], 7, {
      highlightedRegion: cursorOn(3, 2),
      selectedItem: { id: "cabin", skin: "plank_cabin", type: "building" },
    });

    expect(names).toContain("plank_cabin at 16,-48");
    expect(names.filter((name) => name === "red tile")).toHaveLength(5 * 3);
  });
});

interface IColorDrawOptions {
  highlightedRegion?: IRegion;
  houseColorPaints?: IPlannedColorPaint[];
  houseUpgrades?: IPlannedHouseUpgrade[];
  selectedItem?: ISelectedItem;
}

// A painted sprite is the atlas sprite with a paint recolour.
function drawColors(
  buildings: IPlannedBuilding[],
  date: number,
  options: IColorDrawOptions = {},
) {
  return drawPlanSprites({
    buildings,
    date,
    time: 0,
    ...options,
  }).flatMap(({ args: [, , width, height, dx, dy], image, recolour }) => {
    if (recolour?.mode === "paint") {
      return [`painted ${width}x${height} at ${dx},${dy}`];
    }

    const highlight = highlightOf(image);

    return highlight === undefined ? [] : [`${highlight} tile`];
  });
}

// The stable covers x 1-4 and y 1-2, so its sprite is at 16, 16 - 64. The
// farmhouse of the test scene is at 0, 8.
describe("drawPlan with colour paints", () => {
  const roof = { hue: 120, lightness: -12, saturation: 60 };
  const stable: IPlannedBuilding = {
    buildingId: "stable",
    datePlaced: 2,
    x: 1,
    y: 1,
  };
  const paintItem: ISelectedItem = {
    colors: { Roof: { hue: 120, lightness: 50, saturation: 60 } },
    id: "paint",
    type: "paint",
  };
  const nursery: IPlannedHouseUpgrade[] = [
    { datePlaced: 0, level: 1 },
    { datePlaced: 0, level: 2 },
  ];
  const houseColorPaints = [{ colors: { Roof: roof }, datePainted: 4 }];

  it("draws a building with its colours from the date of the paint", () => {
    const painted = {
      ...stable,
      colorPaints: [{ colors: { Roof: roof }, datePainted: 6 }],
    };

    expect(drawColors([painted], 5)).toEqual([]);
    expect(drawColors([painted], 6)).toEqual(["painted 64x96 at 16,-48"]);
  });

  it("previews the new colours on the building under the cursor, with green tiles", () => {
    const names = drawColors([stable], 5, {
      highlightedRegion: cursorOn(2, 2),
      selectedItem: paintItem,
    });

    expect(names).toContain("painted 64x96 at 16,-48");
    expect(names.filter((name) => name === "green tile")).toHaveLength(4 * 2);
  });

  it("shows red tiles and no colours on a building that cannot take paint", () => {
    const names = drawColors([], 5, {
      highlightedRegion: cursorOn(12, 12),
      selectedItem: paintItem,
    });

    expect(names.filter((name) => name.startsWith("painted"))).toEqual([]);
    expect(names.filter((name) => name === "red tile")).toHaveLength(7 * 6);
  });

  it("draws the house with its colours only while it has the Nursery", () => {
    expect(
      drawColors([], 5, { houseColorPaints, houseUpgrades: nursery }),
    ).toEqual(["painted 160x144 at -16,66"]);
    expect(
      drawColors([], 5, {
        houseColorPaints,
        houseUpgrades: nursery.slice(0, 1),
      }),
    ).toEqual([]);
  });

  it("previews the house paint on the house", () => {
    expect(
      drawColors([], 5, {
        highlightedRegion: cursorOn(4, 10),
        houseUpgrades: nursery,
        selectedItem: paintItem,
      }),
    ).toContain("painted 160x144 at -16,66");
  });
});
