import { byTile, planBush } from "../../__helpers__/bushes";
import mockImages from "../../__helpers__/images";
import { makeTestFarmMapFile } from "../../__mocks__/testFarmMap";
import { bushes as bushKinds } from "../../data/game/bushes.json";
import { atlasUrls, findAtlas } from "../../helpers/atlas";
import { decodeFarmMap } from "../../helpers/farmMap";
import { ghostAlpha, redGhostAlpha } from "../../helpers/renderBushGhosts";
import { eraseRed } from "../../helpers/silhouette";
import {
  createSpriteList,
  type ISprite,
  type TSpriteImage,
} from "../../helpers/sprites";
import { drawPlan } from "./Farm.canvas";
import { pickAxe } from "./Farm.drag";

// The medium bush covers 10, 20 and 11, 20.
const medium = planBush("medium", { x: 10, y: 20 });
const fixedSmall = planBush("small", { x: 15, y: 20 }, { destroyable: false });

const mapSize = 40;

// The AlwaysFront tile at 0, 0 shows in the draws where the AlwaysFront
// tiles draw.
function makeScene(mapBushes: IFarmBush[] = []): IFarmScene {
  const file = makeTestFarmMapFile(mapSize, mapSize);
  file.farm.bushes = mapBushes;
  file.farm.tilesheets = [
    {
      columns: 1,
      firstGid: 1,
      id: "sheet",
      images: { spring: "sheet" },
      rows: 1,
      seasonal: false,
      tileHeight: 16,
      tileWidth: 16,
    },
  ];
  file.farm.layers = [
    {
      group: "AlwaysFront",
      id: "AlwaysFront",
      tiles: [1, -(mapSize * mapSize - 1)],
    },
  ];
  file.farm.spots = {
    farmhouse: { height: 5, width: 9, x: 30, y: 33 },
    greenhouse: { height: 6, width: 7, x: 30, y: 20 },
    petBowl: { height: 2, width: 2, x: 36, y: 2 },
    shippingBin: { height: 1, width: 2, x: 36, y: 10 },
  };

  return {
    map: decodeFarmMap("bushes", file),
    season: "spring",
    sheets: [document.createElement("canvas")],
  };
}

function chest(x: number, y: number): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId: "chest",
    skin: "chest",
    type: "equipment",
    x,
    y,
  };
}

interface IDrawOptions {
  bushes?: IPlantedBush[];
  date?: number;
  equipment?: IInstalledEquipment[];
  highlightedRegion?: { x1: number; x2: number; y1: number; y2: number };
  mapBushes?: IFarmBush[];
  selectedItem?: ISelectedItem;
  trees?: IPlantedTree[];
}

const shadowRects = new Set(
  Object.values(bushKinds).map(({ shadow }) => shadow.sprite.join(",")),
);

function nameOf({ height, image, source, x, y }: ISprite, above: TSpriteImage) {
  if (image === above) {
    return "above";
  }

  if (!(image instanceof HTMLImageElement)) {
    return undefined;
  }

  if (image.src.includes(atlasUrls.bushes)) {
    return shadowRects.has(source.join(",")) ? "shadow" : "bush";
  }

  if (image.src.includes(atlasUrls.items)) {
    return `item ${(y + height) / 16 - 1}`;
  }

  const colour = /highlight-(\w+)\.png/u.exec(image.src)?.[1];

  return colour === undefined ? undefined : `${colour} ${x / 16},${y / 16}`;
}

function drawSprites({
  bushes = [medium, fixedSmall],
  date = 0,
  equipment = [],
  highlightedRegion,
  mapBushes,
  selectedItem,
  trees = [],
}: IDrawOptions = {}) {
  const equipmentByTile: IFarmEquipment = {};
  const scene = makeScene(mapBushes);
  const { list, target } = createSpriteList("plan");

  equipment.forEach((installed) => {
    equipmentByTile[installed.y] = {
      ...equipmentByTile[installed.y],
      [installed.x]: [installed],
    };
  });
  drawPlan(target, {
    buildings: [],
    crops: byTile<TPlantedItem>([...bushes, ...trees]),
    date,
    equipment: equipmentByTile,
    highlightedRegion,
    images: mockImages,
    pickRandom: () => 0,
    scene,
    selectedItem,
  });

  return list.sprites.map((sprite) => ({
    name: nameOf(sprite, scene.sheets[0]),
    sprite,
  }));
}

const namesOf = (drawn: ReturnType<typeof drawSprites>) =>
  drawn.flatMap(({ name }) => (name === undefined ? [] : [name]));

const draw = (options: IDrawOptions = {}) => namesOf(drawSprites(options));

function drawWithBushAlphas(options: IDrawOptions) {
  const drawn = drawSprites(options);

  return {
    bushAlphas: drawn
      .filter(
        ({ name, sprite }) => name === "bush" && sprite.recolour === undefined,
      )
      .map(({ sprite }) => sprite.alpha ?? 1),
    names: namesOf(drawn),
  };
}

const isBush = ({ image }: ISprite) =>
  image instanceof HTMLImageElement && image.src.includes(atlasUrls.bushes);

const isRedBush = (sprite: ISprite) =>
  isBush(sprite) && sprite.recolour === eraseRed;

describe("drawPlan with the bushes of the farm map", () => {
  it("draws the shadow and the sprite of each bush, the shadows first", () => {
    const names = draw();

    expect(names.filter((name) => name === "shadow")).toHaveLength(2);
    expect(names.filter((name) => name === "bush")).toHaveLength(2);
    expect(names.lastIndexOf("shadow")).toBeLessThan(names.indexOf("bush"));
  });

  it("draws a bush over the items of its row and under the items of the next row", () => {
    const names = draw({ equipment: [chest(12, 20), chest(12, 21)] });

    expect(names.indexOf("item 20")).toBeLessThan(names.indexOf("bush"));
    expect(names.lastIndexOf("bush")).toBeLessThan(names.indexOf("item 21"));
  });

  it("does not draw an erased bush or its shadow on and after the day of its end", () => {
    const bushes = [{ ...medium, dateDestroyed: 5 }, fixedSmall];

    expect(
      draw({ bushes, date: 4 }).filter((name) => name === "bush"),
    ).toHaveLength(2);
    expect(
      draw({ bushes, date: 5 }).filter((name) => name === "bush"),
    ).toHaveLength(1);
    expect(
      draw({ bushes, date: 5 }).filter((name) => name === "shadow"),
    ).toHaveLength(1);
  });

  it("draws no bush of the farm map that is not in the plan", () => {
    const names = draw({ bushes: [] });

    expect(names.filter((name) => name === "bush")).toEqual([]);
    expect(names.filter((name) => name === "shadow")).toEqual([]);
  });

  it("shows the whole bush red when an erase cuts it, after all the sprites, also the things of the next row", () => {
    const names = draw({
      equipment: [chest(12, 21)],
      highlightedRegion: { x1: 11, x2: 11, y1: 20, y2: 20 },
      selectedItem: pickAxe,
    });

    expect(names.slice(-2)).toEqual(["red 10,20", "red 11,20"]);
    expect(names.indexOf("red 10,20")).toBeGreaterThan(
      names.lastIndexOf("bush"),
    );
    expect(names.indexOf("red 10,20")).toBeGreaterThan(
      names.indexOf("item 21"),
    );
    expect(names).not.toContain("grey 11,20");
  });

  it("draws a red copy of the bush that goes over its own sprite, as for a tree", () => {
    const drawn = drawSprites({
      highlightedRegion: { x1: 11, x2: 11, y1: 20, y2: 20 },
      selectedItem: pickAxe,
    }).map(({ sprite }) => sprite);
    const lastBush = drawn.findLastIndex(
      (sprite) => isBush(sprite) && !isRedBush(sprite),
    );

    expect(drawn.filter(isRedBush)).toHaveLength(1);
    expect(drawn.findIndex(isRedBush)).toBeGreaterThan(lastBush);
  });

  it("draws the tiles of an erase at the top, after the AlwaysFront tiles, in the order grey, red, with no green for an erased bush", () => {
    const names = draw({
      bushes: [{ ...medium, dateDestroyed: 5 }, fixedSmall],
      date: 5,
      equipment: [chest(12, 20)],
      highlightedRegion: { x1: 9, x2: 12, y1: 20, y2: 20 },
      selectedItem: pickAxe,
    });

    expect(names.slice(-5)).toEqual([
      "above",
      "grey 9,20",
      "grey 10,20",
      "grey 11,20",
      "red 12,20",
    ]);
    expect(names.filter((name) => name.startsWith("green"))).toEqual([]);
  });

  it("does not fade a bush for a red tile on its own tiles, and draws the red tile over the things in front of it", () => {
    const { bushAlphas, names } = drawWithBushAlphas({
      equipment: [chest(12, 21)],
      highlightedRegion: { x1: 11, x2: 11, y1: 20, y2: 20 },
      selectedItem: { id: "sprinkler", type: "equipment" },
    });

    expect(names.at(-1)).toBe("red 11,20");
    expect(names.indexOf("red 11,20")).toBeGreaterThan(
      names.indexOf("item 21"),
    );
    expect(bushAlphas).toEqual([1, 1]);
  });

  // SV › Bush.draw takes x ÷ 10^6 off the depth, so the medium bush on the
  // left draws after the small bush on the right.
  it("fades a bush for a tile behind its top", () => {
    const { bushAlphas, names } = drawWithBushAlphas({
      highlightedRegion: { x1: 11, x2: 11, y1: 19, y2: 19 },
      selectedItem: { id: "sprinkler", type: "equipment" },
    });

    expect(names).toContain("green 11,19");
    expect(bushAlphas).toEqual([1, 0.4]);
  });

  it("shows a bush that the game cannot cut as ground that the erase does not change", () => {
    const names = draw({
      highlightedRegion: { x1: 15, x2: 15, y1: 20, y2: 20 },
      selectedItem: pickAxe,
    });

    expect(names).toContain("grey 15,20");
    expect(names.filter((name) => name.startsWith("red"))).toEqual([]);
  });
});

const cursorOn = (x: number) => ({ x1: x, x2: x, y1: 20, y2: 20 });

const markNames = (names: readonly string[]) =>
  names.filter((name) => /^(red|green|grey|amber)/u.test(name));

describe("drawPlan with the Bush row in hand", () => {
  const bushInHand: ISelectedItem = { id: "bush", type: "bush" };
  const mapBushes: IFarmBush[] = [
    { destroyable: true, size: "medium", x: 10, y: 20 },
    { destroyable: false, size: "small", x: 15, y: 20 },
  ];
  const onMediumBush = { x1: 11, x2: 11, y1: 20, y2: 20 };

  // An erase on day 0 took the medium bush out of the plan.
  const ghostOptions: IDrawOptions = {
    bushes: [fixedSmall],
    mapBushes,
    selectedItem: bushInHand,
  };

  // A chest on day 0 is on a tile of the medium bush.
  const redGhostOptions: IDrawOptions = {
    ...ghostOptions,
    equipment: [chest(11, 20)],
  };

  it("draws the missing bush that the game can cut as a faint ghost, with no shadow", () => {
    const { bushAlphas, names } = drawWithBushAlphas(ghostOptions);

    expect(bushAlphas.toSorted((a, b) => a - b)).toEqual([ghostAlpha, 1]);
    expect(names.filter((name) => name === "shadow")).toHaveLength(1);
  });

  it("draws no ghost when the Bush row is not in hand", () => {
    const { bushAlphas } = drawWithBushAlphas({
      ...ghostOptions,
      selectedItem: { id: "sprinkler", type: "equipment" },
    });

    expect(bushAlphas).toEqual([1]);
  });

  it("draws the ghost under the cursor as the bush that the click puts back: its full sprite and its shadow, over green tiles", () => {
    const { bushAlphas, names } = drawWithBushAlphas({
      ...ghostOptions,
      highlightedRegion: onMediumBush,
    });

    expect(bushAlphas).toEqual([1, 1]);
    expect(names.filter((name) => name === "shadow")).toHaveLength(2);
    expect(names.filter((name) => name.startsWith("green"))).toEqual([
      "green 10,20",
      "green 11,20",
    ]);
    expect(names.indexOf("green 11,20")).toBeLessThan(names.indexOf("bush"));
  });

  it.each([
    ["a tile with no bush", 5],
    ["a bush that is still on the farm", 15],
  ])(
    "refuses the cursor on %s as other things in hand: the red box of a medium bush over all the map, and no bush in hand",
    (_, x) => {
      const { bushAlphas, names } = drawWithBushAlphas({
        ...ghostOptions,
        highlightedRegion: cursorOn(x),
      });

      expect(markNames(names)).toEqual([`red ${x},20`, `red ${x + 1},20`]);
      expect(names.indexOf(`red ${x},20`)).toBeGreaterThan(
        names.indexOf("above"),
      );
      expect(bushAlphas.toSorted((a, b) => a - b)).toEqual([ghostAlpha, 1]);
      expect(names.filter((name) => name === "shadow")).toHaveLength(1);
    },
  );

  // The apple at 12, 21 is beside 11, 20 of the medium bush.
  it.each([
    ["the cursor on", onMediumBush],
    ["a drag over", { x1: 13, x2: 8, y1: 20, y2: 20 }],
  ])(
    "draws %s the ghost beside a fruit tree with amber blocker tiles over all the map: the tile of the bush beside the tree, and the tree",
    (_, highlightedRegion) => {
      const apple: IPlantedTree = {
        datePlanted: 0,
        treeId: "apple",
        type: "tree",
        x: 12,
        y: 21,
      };
      const names = draw({
        ...ghostOptions,
        highlightedRegion,
        trees: [apple],
      });
      const amber = names.filter((name) => name.startsWith("amber"));

      expect(amber.toSorted()).toEqual(["amber 11,20", "amber 12,21"]);
      expect(names.indexOf("amber 11,20")).toBeGreaterThan(
        names.indexOf("above"),
      );
    },
  );

  it("keeps the ghost beside the cursor out of the red box", () => {
    expect(
      markNames(draw({ ...ghostOptions, highlightedRegion: cursorOn(9) })),
    ).toEqual(["red 9,20"]);
  });

  it("draws a drag as a tree drag: green under the bush that comes back, red on a refused start, and grey on the other tiles", () => {
    const { bushAlphas, names } = drawWithBushAlphas({
      ...ghostOptions,
      highlightedRegion: { x1: 13, x2: 8, y1: 20, y2: 20 },
    });

    expect(markNames(names).toSorted()).toEqual(
      [
        "green 10,20",
        "green 11,20",
        "grey 12,20",
        "grey 13,20",
        "red 8,20",
        "red 9,20",
      ].toSorted(),
    );
    expect(bushAlphas).toEqual([1, 1]);
  });

  it("draws the red tiles of a red ghost over all the map, also out of the box, and no bush in hand or green tile on it", () => {
    const names = draw(redGhostOptions);
    const hovered = draw({
      ...redGhostOptions,
      highlightedRegion: onMediumBush,
    });

    expect(names.slice(-2)).toEqual(["red 10,20", "red 11,20"]);
    expect(names.indexOf("red 10,20")).toBeGreaterThan(names.indexOf("above"));
    expect(hovered.filter((name) => /^(red|green)/u.test(name))).toEqual([
      "red 10,20",
      "red 11,20",
    ]);
    expect(hovered.filter((name) => name === "shadow")).toHaveLength(1);
  });

  it("draws a red ghost as the faint bush in the red of the erase", () => {
    const bushesImage = findAtlas(mockImages, "bushes");
    const { bushAlphas } = drawWithBushAlphas(redGhostOptions);
    const redAlphas = drawSprites(redGhostOptions)
      .filter(
        ({ sprite }) =>
          sprite.image === bushesImage && sprite.recolour === eraseRed,
      )
      .map(({ sprite }) => sprite.alpha ?? 1);

    expect(redAlphas).toEqual([redGhostAlpha]);
    expect(bushAlphas).toEqual([1]);
  });
});
