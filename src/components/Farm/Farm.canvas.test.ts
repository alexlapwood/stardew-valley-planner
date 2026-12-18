import {
  cursorOn,
  drawPlanSprites,
  gidOf,
  installed,
  type IPlanSprite,
  isImageOf,
  makeScene,
  mapTileOf,
  runsOf,
  scarecrow,
  tileAt,
  toPlanSprite,
} from "../../__helpers__/farmCanvas";
import { buildings as buildingData } from "../../data/game/buildings.json";
import { items } from "../../data/game/items.json";
import { atlasUrls, drawSprite } from "../../helpers/atlas";
import {
  createSpriteList,
  type ISpriteTarget,
  type TSpriteImage,
} from "../../helpers/sprites";
import { drawMap } from "./Farm.canvas";

const buildingNamesByRectTop: Record<number, string> = {
  1168: "farmhouse",
  1504: "greenhouse",
  1984: "pet bowl",
  2144: "shipping bin",
};

const mailboxRect = buildingData.farmhouse.sprite.layers?.[0]?.sprite;

const petBowlBaseRects = Object.values(
  buildingData.pet_bowl.sprite.backgroundLayers?.[0]?.seasons ?? {},
);

const isPetBowlBase = (sx: number, sy: number) =>
  petBowlBaseRects.some((rect) => rect?.[0] === sx && rect[1] === sy);

function buildingNameOf(sx: number, sy: number) {
  if (isPetBowlBase(sx, sy)) {
    return "pet bowl base";
  }

  return sx === mailboxRect?.[0] && sy === mailboxRect[1]
    ? "mailbox"
    : buildingNamesByRectTop[sy];
}

function drawKindOf(image: TSpriteImage, sx: number, sy: number) {
  if (!(image instanceof HTMLImageElement)) {
    return undefined;
  }

  if (image.src.includes(atlasUrls.buildings)) {
    if (isPetBowlBase(sx, sy)) {
      return "base";
    }

    return sy === 0 ? "shadow" : "building";
  }

  return [
    ["floor", atlasUrls.flooring],
    ["soil", "/images/hoeDirt.png"],
    ["highlight", "/images/highlight-green.png"],
    ["crop", atlasUrls.crops],
    ["item", atlasUrls.items],
  ].find(([, path]) => image.src.includes(path))?.[0];
}

const kindRunsOf = (sprites: readonly IPlanSprite[]) =>
  runsOf(
    sprites
      .map(({ args: [sx, sy], image }) => drawKindOf(image, sx, sy))
      .filter((kind) => kind !== undefined),
  );

const spriteOf = (equipmentId: string) =>
  items[equipmentId].skins[equipmentId]?.sprite?.slice(0, 2).join(",");

const itemRowOf = ([, , , height, , dy]: readonly number[]) =>
  `item row ${(dy + height) / 16 - 1}`;

// A flipped tree sprite says so.
function treeAndItemNamesOf(sprites: readonly IPlanSprite[]) {
  return sprites.flatMap(({ args, flipX, image }) => {
    if (isImageOf(image, atlasUrls.trees)) {
      return [`tree ${args.join(",")}${flipX ? " flipped" : ""}`];
    }

    if (isImageOf(image, atlasUrls.items)) {
      return [itemRowOf(args)];
    }

    return isImageOf(image, "/images/hoeDirt.png") ? ["soil"] : [];
  });
}

function alphasOf(sprites: readonly IPlanSprite[]) {
  return sprites.flatMap(({ alpha, args: [sx, sy], image }) => {
    if (isImageOf(image, atlasUrls.trees)) {
      return [[`tree ${sx},${sy}`, alpha] as const];
    }

    return isImageOf(image, atlasUrls.buildings) && sy !== 0
      ? [[buildingNameOf(sx, sy), alpha] as const]
      : [];
  });
}

const treeAlphas = (sprites: readonly IPlanSprite[]) =>
  alphasOf(sprites).filter(([name]) => name?.startsWith("tree"));

function appleFromDay0(x: number, y: number): IPlantedTree {
  return { datePlanted: 0, treeId: "apple", type: "tree", x, y };
}

const fall = 56;

function drawWithTree(
  plantedTree: IPlantedTree,
  date: number,
  highlightedRegion?: { x1: number; x2: number; y1: number; y2: number },
  equipment: IFarmEquipment = {},
) {
  return drawPlanSprites({
    crops: { [plantedTree.y]: { [plantedTree.x]: [plantedTree] } },
    date,
    equipment,
    highlightedRegion,
  });
}

describe("drawMap", () => {
  it("draws the Back layers, the water, the things under the buildings and then the Buildings layers, all at the same time", () => {
    const scene = makeScene((farm) => {
      farm.layers.push(
        { group: "Back", id: "Back", tiles: tileAt(2, 2, gidOf("back")) },
        {
          group: "Buildings",
          id: "Buildings",
          tiles: tileAt(3, 7, gidOf("buildings")),
        },
      );
    });
    const { list, target } = createSpriteList("map");
    const slotNames = new Map<TSpriteImage, string>();
    const times: (number | undefined)[] = [];
    const slot = (name: string) => {
      const image = document.createElement("canvas");

      slotNames.set(image, name);

      return {
        draw: (slotTarget: ISpriteTarget, time: number | undefined) => {
          expect(slotTarget).toBe(target);
          times.push(time);
          drawSprite(slotTarget, image, [0, 0, 16, 16], 0, 0);
        },
      };
    };

    drawMap(target, scene, 700, {
      underBuildings: slot("under buildings"),
      water: slot("water"),
    });

    expect(
      list.sprites
        .map(toPlanSprite)
        .map(
          (sprite) => slotNames.get(sprite.image) ?? mapTileOf(scene, sprite),
        ),
    ).toEqual(["back 2,2", "water", "under buildings", "buildings 3,7"]);
    expect(times).toEqual([700, 700]);
  });
});

describe("drawPlan", () => {
  it("sorts the Front rows with the items and buildings, and draws AlwaysFront over everything", () => {
    const scene = makeScene();
    const names = drawPlanSprites({
      equipment: {
        3: { 2: [scarecrow(2, 3)] },
        4: { 2: [scarecrow(2, 4)] },
      },
      scene,
    }).map((sprite) => {
      const { args, image } = sprite;

      if (isImageOf(image, atlasUrls.items)) {
        return itemRowOf(args);
      }

      return isImageOf(image, atlasUrls.buildings)
        ? buildingNameOf(args[0], args[1])
        : mapTileOf(scene, sprite);
    });

    expect(names.filter((name) => name !== undefined)).toEqual([
      "pet bowl base",
      "item row 3",
      "shipping bin",
      "front 5,3",
      "item row 4",
      "pet bowl",
      "farmhouse",
      "mailbox",
      "greenhouse",
      "above 0,0",
    ]);
  });

  it("draws a tree at its trunk row with the mature offset, over the rows above it, and with no soil under it", () => {
    const sprites = drawWithTree(appleFromDay0(2, 4), 28, undefined, {
      3: { 4: [scarecrow(4, 3)] },
      5: { 4: [scarecrow(4, 5)] },
    });

    expect(treeAndItemNamesOf(sprites)).toEqual([
      "item row 3",
      "tree 272,0,48,80,16,0,48,80",
      "item row 5",
    ]);
  });

  it("draws a young tree while a scarecrow beside it stops its growth", () => {
    const sprites = drawWithTree(appleFromDay0(2, 4), 28, undefined, {
      5: { 3: [{ ...scarecrow(3, 5), dateDestroyed: 7 }] },
    });

    expect(treeAndItemNamesOf(sprites)).toEqual([
      "tree 176,0,48,80,16,-4,48,80",
    ]);
  });

  it("draws an item until the day that a later item on its tile starts, with no end in the plan", () => {
    const chest: IInstalledEquipment = {
      ...installed("chest", "chest", 4, 3),
      dateInstalled: 10,
    };
    const itemRectsOn = (date: number) =>
      drawPlanSprites({
        date,
        equipment: { 3: { 4: [scarecrow(4, 3), chest] } },
      })
        .filter(({ image }) => isImageOf(image, atlasUrls.items))
        .map(({ args }) => args.slice(0, 4));

    expect(itemRectsOn(9)).toEqual([items.scarecrow.skins.scarecrow?.sprite]);
    expect(itemRectsOn(10)).toEqual([items.chest.skins.chest?.sprite]);
  });

  it("draws 3 fruit just after the crown of a mature fruit tree in its season, at the shifted spots, the third one flipped", () => {
    const sprites = drawWithTree(appleFromDay0(2, 4), fall, undefined, {
      3: { 4: [scarecrow(4, 3)] },
      5: { 4: [scarecrow(4, 5)] },
    });

    // Tile x 2: 2 × 200 mod 64 = 16 and 2 × 232 mod 64 = 16, so the spots are
    // (32 − 16 + 16 / 8, 64 − 48 − 2 / 12), (32 + 8, 64 − 64 + 16 / 12) and
    // (32 + 16 / 12, 64 − 40 + 16 / 12), rounded to whole pixels.
    expect(treeAndItemNamesOf(sprites)).toEqual([
      "item row 3",
      "tree 320,0,48,80,16,0,48,80",
      "tree 16,0,16,16,18,16,16,16",
      "tree 16,0,16,16,40,1,16,16",
      "tree 16,0,16,16,33,25,16,16 flipped",
      "item row 5",
    ]);
  });

  it("draws no fruit on a mature fruit tree out of its season or in winter", () => {
    const summerDraws = treeAndItemNamesOf(
      drawWithTree(appleFromDay0(2, 4), fall - 1),
    );
    const winterDraws = treeAndItemNamesOf(
      drawWithTree(appleFromDay0(2, 4), fall + 28),
    );

    expect(summerDraws).toEqual(["tree 272,0,48,80,16,0,48,80"]);
    expect(winterDraws).toEqual(["tree 368,0,48,80,16,0,48,80"]);
  });

  it("draws a mature tree and its fruit faded while the cursor is on its leaves, and not while it is on the trunk row", () => {
    const onLeaves = drawWithTree(appleFromDay0(2, 4), fall, cursorOn(2, 2));
    const onTrunk = drawWithTree(appleFromDay0(2, 4), fall, cursorOn(2, 4));
    const besideTrunk = drawWithTree(appleFromDay0(2, 4), fall, cursorOn(3, 4));
    const lastTree = onLeaves.findLastIndex(({ image }) =>
      isImageOf(image, atlasUrls.trees),
    );

    expect(treeAlphas(onLeaves)).toEqual([
      ["tree 320,0", 0.4],
      ["tree 16,0", 0.4],
      ["tree 16,0", 0.4],
      ["tree 16,0", 0.4],
    ]);
    expect(onLeaves.length).toBeGreaterThan(lastTree + 1);
    expect(onLeaves.slice(lastTree + 1).every(({ alpha }) => alpha === 1)).toBe(
      true,
    );
    expect(
      [onTrunk, besideTrunk].map((sprites) =>
        treeAlphas(sprites).map(([, alpha]) => alpha),
      ),
    ).toEqual([
      [1, 1, 1, 1],
      [1, 1, 1, 1],
    ]);
  });

  it("does not fade a young tree, whose frame is mostly empty", () => {
    const sprites = drawWithTree(appleFromDay0(2, 4), 22, cursorOn(2, 2));

    expect(treeAlphas(sprites)).toEqual([["tree 176,0", 1]]);
  });

  it("fades the farmhouse and its mailbox while the cursor is on its roof, and no other building", () => {
    const sprites = drawWithTree(appleFromDay0(2, 4), fall, cursorOn(4, 6));

    expect(
      alphasOf(sprites).filter(([name]) => !name?.startsWith("tree")),
    ).toEqual([
      ["pet bowl base", 1],
      ["shipping bin", 1],
      ["pet bowl", 1],
      ["farmhouse", 0.4],
      ["mailbox", 0.4],
      ["greenhouse", 1],
    ]);
  });

  it("draws no hoe dirt and no watered soil on a tree tile in a sprinkler range", () => {
    const sprites = drawWithTree(appleFromDay0(2, 4), fall, undefined, {
      4: { 3: [installed("sprinkler", "quality_sprinkler", 3, 4)] },
    });
    const soilTiles = (watered: boolean) =>
      sprites
        .filter(
          ({ args: [sx], image }) =>
            isImageOf(image, "/images/hoeDirt.png") && sx >= 64 === watered,
        )
        .map(({ args: [, , , , dx, dy] }) => `${dx / 16},${dy / 16}`);
    const rangeWithNoTree = ["2,3", "2,5", "3,3", "3,5", "4,3", "4,4", "4,5"];

    expect(soilTiles(false).toSorted()).toEqual(rangeWithNoTree);
    expect(soilTiles(true).toSorted()).toEqual(rangeWithNoTree);
  });

  it("draws the building shadows over the floors and the soil and under all sprites, and the tile of a seed in hand under its crop, in its row", () => {
    const parsnip: IPlantedCrop = {
      cropId: "parsnip",
      datePlanted: 0,
      type: "crop",
      x: 4,
      y: 4,
    };
    const sprites = drawPlanSprites({
      crops: { 4: { 4: [parsnip] } },
      equipment: { 6: { 6: [installed("flooring", "wood_floor", 6, 6)] } },
      highlightedRegion: cursorOn(5, 5),
      selectedItem: { id: "parsnip", type: "crop" },
    });

    expect(kindRunsOf(sprites)).toEqual([
      "base",
      "floor",
      "soil",
      "shadow",
      "building",
      "crop",
      "building",
      "highlight",
      "crop",
      "building",
    ]);
  });

  it("draws a placed rug on the ground: over the floors, and under the soil of a crop on it, the shadows and all sprites", () => {
    const parsnip: IPlantedCrop = {
      cropId: "parsnip",
      datePlanted: 0,
      type: "crop",
      x: 4,
      y: 4,
    };
    const sprites = drawPlanSprites({
      crops: { 4: { 4: [parsnip] } },
      equipment: {
        4: { 4: [installed("wrapper", "wrapper", 4, 4)] },
        6: { 6: [installed("flooring", "wood_floor", 6, 6)] },
      },
    });

    expect(kindRunsOf(sprites)).toEqual([
      "base",
      "floor",
      "item",
      "soil",
      "shadow",
      "building",
      "crop",
      "building",
    ]);
  });

  // In column 3, the splash starts at 600 ms.
  it("draws the splash of a crab pot over the ground and under all the sprites, also its own pot (SV › CrabPot.draw)", () => {
    const splashFrame = items.crab_pot.skins.crab_pot?.splash?.frames[0];
    const sprites = drawPlanSprites({
      equipment: {
        6: {
          3: [installed("crab_pot", "crab_pot", 3, 6)],
          6: [installed("flooring", "wood_floor", 6, 6)],
        },
      },
      time: 600,
    });
    const kinds = sprites
      .map(({ args: [sx, sy], image }) =>
        sx === splashFrame?.[0] && sy === splashFrame[1]
          ? "splash"
          : drawKindOf(image, sx, sy),
      )
      .filter((kind) => kind !== undefined);

    expect(runsOf(kinds)).toEqual([
      "base",
      "floor",
      "shadow",
      "splash",
      "building",
      "item",
      "building",
    ]);
  });

  // The bank at 3, 7 is a tile of the Buildings layer, with land below it.
  it("draws the Buildings tile of the bank below a crab pot again, over the pot and under a thing of the bank row (SV › CrabPot.getOverlayTiles, Game1.DrawWorld)", () => {
    const scene = makeScene((farm) => {
      farm.layers.push({
        group: "Buildings",
        id: "Buildings",
        tiles: tileAt(3, 7, gidOf("buildings")),
      });
      farm.water.crabPotOffsets = [{ offset: [0, -10.5], x: 3, y: 6 }];
    });
    const names = new Map([
      [spriteOf("crab_pot"), "pot"],
      [spriteOf("keg"), "keg"],
      ["buildings 3,7", "bank 3,7"],
    ]);
    const sprites = drawPlanSprites({
      equipment: {
        6: { 3: [installed("crab_pot", "crab_pot", 3, 6)] },
        7: { 4: [installed("keg", "keg", 4, 7)] },
      },
      scene,
      time: 0,
    });
    const draws = sprites.flatMap((sprite) => {
      const { args, image } = sprite;
      const name = isImageOf(image, atlasUrls.items)
        ? names.get(args.slice(0, 2).join(","))
        : names.get(mapTileOf(scene, sprite) ?? "");

      return name === undefined ? [] : [name];
    });

    expect(draws).toEqual(["pot", "bank 3,7", "keg"]);
  });
});
