import mockImages from "../../__helpers__/images";
import { makeTestFarmMapFile } from "../../__mocks__/testFarmMap";
import { buildings } from "../../data/game/buildings.json";
import { crops } from "../../data/game/crops.json";
import { items } from "../../data/game/items.json";
import { atlasUrls } from "../../helpers/atlas";
import { getCropSprites } from "../../helpers/crop";
import { decodeFarmMap } from "../../helpers/farmMap";
import { isFlippedOnPedestal } from "../../helpers/pedestalFlip";
import { checkTreesToPlant, treesForRegion } from "../../helpers/treePlacement";
import { drawPlan } from "./Farm.canvas";
import { pickAxe } from "./Farm.drag";

type TDrawImage = CanvasRenderingContext2D["drawImage"];

const drawImage = vi.fn<TDrawImage>();

const mockContext = {
  clearRect: vi.fn(),
  drawImage,
  fillRect: vi.fn(),
  fillStyle: "#000000",
  getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  globalAlpha: 1,
  globalCompositeOperation: "source-over",
  imageSmoothingEnabled: true,
  putImageData: vi.fn(),
  restore: vi.fn(),
  save: vi.fn(),
  scale: vi.fn<CanvasRenderingContext2D["scale"]>(),
  translate: vi.fn<CanvasRenderingContext2D["translate"]>(),
};

// The farmhouse at 30, 10 has its deck at x 31-33 and y 13, and its sprite
// is 1 tile wider than its footprint on the left, at x 29. The pet bowl is
// at 12, 2. The other tiles are open ground.
function makeScene(): IFarmScene {
  const file = makeTestFarmMapFile(40, 40);
  file.farm.spots = {
    farmhouse: { height: 5, width: 9, x: 30, y: 10 },
    greenhouse: { height: 6, width: 7, x: 2, y: 30 },
    petBowl: { height: 2, width: 2, x: 12, y: 2 },
    shippingBin: { height: 1, width: 2, x: 16, y: 2 },
  };

  return {
    map: decodeFarmMap("hand", file),
    season: "spring",
    sheets: [document.createElement("canvas")],
  };
}

const rectKey = (rect: readonly number[]) => rect.slice(0, 4).join(",");

const petBowlBase = buildings.pet_bowl.sprite.backgroundLayers?.[0];

const mailbox = buildings.farmhouse.sprite.layers?.[0];

const buildingNames = new Map<string, string>([
  [rectKey(buildings.farmhouse.sprite.sprite), "farmhouse"],
  [rectKey(mailbox?.sprite ?? []), "mailbox"],
  [rectKey(buildings.coop.sprite.sprite), "coop"],
  [rectKey(buildings.big_coop.sprite.sprite), "big coop"],
  [rectKey(buildings.pet_bowl.sprite.seasons?.spring ?? []), "pet bowl"],
  [rectKey(petBowlBase?.seasons?.spring ?? []), "pet bowl base"],
  [rectKey(buildings.shipping_bin.sprite.sprite), "shipping bin"],
]);

// A highlight tile has only its place. A sprite has its tile: the left
// column and the bottom row that it covers. A faded sprite says so.
function nameOf(image: CanvasImageSource, args: number[], alpha: number) {
  if (!(image instanceof HTMLImageElement)) {
    return undefined;
  }

  const colour = /highlight-(\w+)\.png/u.exec(image.src)?.[1];

  if (colour !== undefined) {
    return args.length === 2
      ? `${colour} ${args[0] / 16},${args[1] / 16}`
      : undefined;
  }

  const [, , , height, dx, dy] = args;
  const tile = `${Math.floor(dx / 16)},${(dy + height) / 16 - 1}`;
  const fade = alpha === 1 ? "" : " faded";

  if (image.src.includes(atlasUrls.buildings)) {
    const name = buildingNames.get(rectKey(args));

    return name === undefined ? undefined : `${name}${fade}`;
  }

  return [
    ["item", atlasUrls.items],
    ["floor", atlasUrls.flooring],
    ["tree", atlasUrls.trees],
    ["crop", atlasUrls.crops],
  ]
    .filter(([, url]) => image.src.includes(url))
    .map(([name]) => `${name} ${tile}${fade}`)[0];
}

interface IDrawOptions {
  buildings?: IPlannedBuilding[];
  crops?: IFarmCrops;
  date?: number;
  equipment?: IFarmEquipment;
  region?: { x1: number; x2: number; y1: number; y2: number };
  selectedItem?: ISelectedItem;
}

interface IDrawCall {
  alpha: number;
  args: number[];
  image: CanvasImageSource;
}

function draw({ date = 0, region, ...plan }: IDrawOptions) {
  const calls: IDrawCall[] = [];
  const savedAlphas: number[] = [];

  mockContext.globalAlpha = 1;
  mockContext.save.mockImplementation(() => {
    savedAlphas.push(mockContext.globalAlpha);
  });
  mockContext.restore.mockImplementation(() => {
    mockContext.globalAlpha = savedAlphas.pop() ?? 1;
  });
  drawImage.mockReset();
  drawImage.mockImplementation((image, ...args) => {
    calls.push({
      alpha: mockContext.globalAlpha,
      args: args.map(Number),
      image,
    });
  });
  drawPlan(document.createElement("canvas"), {
    buildings: plan.buildings ?? [],
    crops: plan.crops ?? {},
    date,
    equipment: plan.equipment ?? {},
    highlightedRegion: region,
    images: mockImages,
    pickRandom: () => 0,
    scene: makeScene(),
    selectedItem: plan.selectedItem,
  });

  return calls;
}

function namesOf(calls: readonly IDrawCall[]) {
  return calls.flatMap(({ alpha, args, image }) => {
    const name = nameOf(image, args, alpha);

    return name === undefined ? [] : [name];
  });
}

const drawHand = (options: IDrawOptions) => namesOf(draw(options));

const isDrawOf =
  (url: string) =>
  ({ image }: IDrawCall) =>
    image instanceof HTMLImageElement && image.src.includes(url);

const treeDrawsOf = (options: IDrawOptions) =>
  draw(options)
    .filter(isDrawOf(atlasUrls.trees))
    .map(({ args }) => args);

const ordered = (mock: { invocationCallOrder: number[] }, steps: unknown[][]) =>
  steps.map((step, index) => ({
    order: mock.invocationCallOrder[index],
    step,
  }));

// The transforms and the draws from the items image, in the order of the
// calls, so a flip shows as the transforms around its draw.
function itemStepsOf(options: IDrawOptions) {
  mockContext.scale.mockClear();
  mockContext.translate.mockClear();

  const calls = draw(options);

  return [
    ...ordered(
      drawImage.mock,
      calls.map((call) =>
        isDrawOf(atlasUrls.items)(call) ? ["item", ...call.args] : [],
      ),
    ),
    ...ordered(
      mockContext.translate.mock,
      mockContext.translate.mock.calls.map((args) => ["translate", ...args]),
    ),
    ...ordered(
      mockContext.scale.mock,
      mockContext.scale.mock.calls.map((args) => ["scale", ...args]),
    ),
  ]
    .filter(({ step }) => step.length > 0)
    .toSorted((first, second) => first.order - second.order)
    .map(({ step }) => step);
}

const isGreen = (name: string) => name.startsWith("green");

const cursorOn = (x: number, y: number) => ({ x1: x, x2: x, y1: y, y2: y });

const onTiles =
  (...tiles: string[]) =>
  (name: string) =>
    tiles.some(
      (tile) => name.endsWith(` ${tile}`) || name.includes(` ${tile} `),
    );

function installed(
  equipmentId: string,
  x: number,
  y: number,
  dateInstalled = 0,
): IInstalledEquipment {
  return {
    dateInstalled,
    equipmentId,
    skin: equipmentId,
    type: "equipment",
    x,
    y,
  };
}

const at = (...things: IInstalledEquipment[]): IFarmEquipment => {
  const equipment: IFarmEquipment = {};

  things.forEach((thing) => {
    equipment[thing.y] = {
      ...equipment[thing.y],
      [thing.x]: [...(equipment[thing.y]?.[thing.x] ?? []), thing],
    };
  });

  return equipment;
};

// A parsnip that is planted on day 10 ends a thing that goes down on day 0
// on its tile (⏳).
const laterParsnipOn = (x: number, y: number): IFarmCrops => ({
  [y]: { [x]: [{ cropId: "parsnip", datePlanted: 10, type: "crop", x, y }] },
});

const sprinkler: ISelectedItem = { id: "sprinkler", type: "equipment" };

// A Keg has no range, so a drag puts one on each tile.
const keg: ISelectedItem = { id: "keg", type: "equipment" };

const woodFloor: ISelectedItem = {
  id: "flooring",
  skin: "wood_floor",
  type: "equipment",
};

const wrapper: ISelectedItem = { id: "wrapper", type: "equipment" };

// The Oak Bench is 1 by 2 in its side turns, and its last look is flipped.
const sideBench = (turn: number): ISelectedItem => ({
  id: "oak_bench",
  turn,
  type: "equipment",
});

// The apple at 5, 6 is mature on day 28, and its crown covers 4-6, 2-5.
const apple: IPlantedTree = {
  datePlanted: 0,
  treeId: "apple",
  type: "tree",
  x: 5,
  y: 6,
};

const oakAt = (x: number, y: number): IPlantedTree => ({
  datePlanted: 0,
  treeId: "oak_tree",
  type: "tree",
  x,
  y,
});

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => mockContext as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("drawPlan with a thing in hand", () => {
  it("draws an item in hand at its own depth: over its green tile, and under the things in front of it", () => {
    const names = drawHand({
      equipment: at(installed("scarecrow", 5, 6)),
      region: cursorOn(5, 5),
      selectedItem: sprinkler,
    });

    expect(names.filter(onTiles("5,5", "5,6"))).toEqual([
      "green 5,5",
      "item 5,5",
      "item 5,6",
    ]);
  });

  it("draws each item of a drag that goes down, and only a red tile where 1 does not, over the thing that refuses it", () => {
    const names = drawHand({
      equipment: at(installed("scarecrow", 6, 5)),
      region: { x1: 4, x2: 7, y1: 5, y2: 5 },
      selectedItem: keg,
    });

    expect(names.filter(onTiles("4,5", "5,5", "6,5", "7,5"))).toEqual([
      "green 7,5",
      "green 5,5",
      "green 4,5",
      "item 4,5",
      "item 5,5",
      "item 6,5",
      "item 7,5",
      "red 6,5",
    ]);
  });

  it("draws the grey tile of an empty erase tile under the things of its row on each tile of a drag that the gap skips, and no red tile there", () => {
    const names = drawHand({
      equipment: at(installed("scarecrow", 6, 5)),
      region: { x1: 9, x2: 4, y1: 5, y2: 5 },
      selectedItem: sprinkler,
    });

    expect(names.filter(onTiles("4,5", "5,5", "6,5", "9,5"))).toEqual([
      "grey 5,5",
      "grey 6,5",
      "green 4,5",
      "green 9,5",
      "item 4,5",
      "item 9,5",
      "item 6,5",
    ]);
  });

  it("draws a click and a drag the same way on each tile", () => {
    const plan = { equipment: at(installed("scarecrow", 6, 5)) };
    const onTile = (x: number) =>
      drawHand({ ...plan, region: cursorOn(x, 5), selectedItem: keg })
        .filter(onTiles(`${x},5`))
        .filter((name) => !name.startsWith("item 6,5"));
    const dragged = drawHand({
      ...plan,
      region: { x1: 4, x2: 7, y1: 5, y2: 5 },
      selectedItem: keg,
    });

    [4, 5, 6, 7].forEach((x) => {
      expect(
        dragged
          .filter(onTiles(`${x},5`))
          .filter((name) => !name.startsWith("item 6,5")),
      ).toEqual(onTile(x));
    });
  });

  it("draws an item in hand under its amber tile, and draws the item because the tile is not red", () => {
    const names = drawHand({
      equipment: at(installed("chest", 5, 5, 10)),
      region: cursorOn(5, 5),
      selectedItem: sprinkler,
    });

    expect(names.filter(onTiles("5,5"))).toEqual(["item 5,5", "amber 5,5"]);
  });

  it("draws a building in hand under its amber tiles, and over its green tiles", () => {
    const names = drawHand({
      crops: laterParsnipOn(2, 2),
      region: cursorOn(1, 1),
      selectedItem: { id: "coop", type: "building" },
    });

    expect(names.indexOf("coop")).toBe(names.findLastIndex(isGreen) + 1);
    expect(names.indexOf("amber 2,2")).toBeGreaterThan(names.indexOf("coop"));
  });

  it("draws the amber tiles of a building in hand after all the sprites, also the things in front of it, and does not fade it", () => {
    const names = drawHand({
      crops: laterParsnipOn(2, 2),
      equipment: at(installed("scarecrow", 9, 4)),
      region: cursorOn(1, 1),
      selectedItem: { id: "coop", type: "building" },
    });

    expect(names.at(-1)).toBe("amber 2,2");
    expect(names.indexOf("amber 2,2")).toBeGreaterThan(
      names.indexOf("item 9,4"),
    );
    expect(names).toContain("coop");
    expect(names).not.toContain("coop faded");
  });

  it("draws a floor in hand under its amber tile", () => {
    const names = drawHand({
      crops: laterParsnipOn(5, 5),
      region: cursorOn(5, 5),
      selectedItem: woodFloor,
    });

    expect(names.filter(onTiles("5,5"))).toEqual(["floor 5,5", "amber 5,5"]);
  });

  it("draws no piece of furniture in hand when 1 tile of its box is red, and all its tiles at the bottom row of the box", () => {
    const names = drawHand({
      equipment: at(installed("scarecrow", 6, 6)),
      region: cursorOn(5, 5),
      selectedItem: { id: "birch_table", type: "equipment" },
    });

    expect(names.filter(onTiles("5,5", "6,5", "5,6", "6,6"))).toEqual([
      "green 5,5",
      "green 6,5",
      "green 5,6",
      "item 6,6",
      "red 6,6",
    ]);
  });

  it("draws a turned piece in hand on the green tiles of its turned box, at the bottom row of that box", () => {
    const names = drawHand({
      region: cursorOn(5, 5),
      selectedItem: sideBench(1),
    });

    expect(names.filter(onTiles("5,5", "6,5", "5,6"))).toEqual([
      "green 5,5",
      "green 5,6",
      "item 5,6",
    ]);
  });

  it("draws no turned piece in hand when a tile of its turned box is red", () => {
    const names = drawHand({
      equipment: at(installed("scarecrow", 5, 6)),
      region: cursorOn(5, 5),
      selectedItem: sideBench(1),
    });

    expect(names.filter(onTiles("5,5", "5,6"))).toEqual([
      "green 5,5",
      "item 5,6",
      "red 5,6",
    ]);
  });

  it("draws a flipped look in hand mirrored, with its bottom on the bottom of its box", () => {
    const [x, y, width, height] = items.oak_bench.skins.oak_bench?.turns?.[3]
      ?.sprite ?? [0, 0, 0, 0];

    expect(height).toBe(48);

    mockContext.scale.mockClear();
    mockContext.translate.mockClear();

    const calls = draw({ region: cursorOn(5, 5), selectedItem: sideBench(3) });

    expect(mockContext.scale.mock.calls).toEqual([[-1, 1]]);
    expect(mockContext.translate.mock.calls).toEqual([
      [5 * 16 + width, 7 * 16 - height],
    ]);
    expect(
      calls
        .filter(isDrawOf(atlasUrls.items))
        .map(({ args }) => args.slice(0, 8)),
    ).toEqual([[x, y, width, height, 0, 0, width, height]]);
  });

  it("draws a piece of furniture in hand over the farmhouse deck, at the row of the deck", () => {
    const names = drawHand({
      region: cursorOn(31, 13),
      selectedItem: { id: "oak_chair", type: "equipment" },
    });

    expect(
      names.filter((name) => name === "farmhouse" || onTiles("31,13")(name)),
    ).toEqual(["farmhouse", "green 31,13", "item 31,13"]);
  });

  it("draws a floor in hand with the floors: over its tile, and under a chair on it", () => {
    const names = drawHand({
      equipment: at(
        { ...installed("flooring", 4, 5), skin: "wood_floor" },
        installed("oak_chair", 5, 5),
      ),
      region: cursorOn(5, 5),
      selectedItem: woodFloor,
    });

    expect(names.filter(onTiles("4,5", "5,5"))).toEqual([
      "green 5,5",
      "floor 4,5",
      "floor 5,5",
      "item 5,5",
    ]);
  });

  it("draws a rug in hand with the rugs: over the floors and its green tile, and under the soil and the sprites", () => {
    const parsnip: IPlantedCrop = {
      cropId: "parsnip",
      datePlanted: 0,
      type: "crop",
      x: 6,
      y: 5,
    };
    const calls = draw({
      crops: { 5: { 6: [parsnip] } },
      equipment: at({ ...installed("flooring", 4, 5), skin: "wood_floor" }),
      region: cursorOn(5, 5),
      selectedItem: wrapper,
    });
    const names = calls.flatMap((call) =>
      isDrawOf("/images/hoeDirt.png")(call) ? ["soil"] : namesOf([call]),
    );

    expect(
      names.filter(
        (name) => name === "soil" || onTiles("4,5", "5,5", "6,5")(name),
      ),
    ).toEqual(["floor 4,5", "green 5,5", "item 5,5", "soil", "crop 6,5"]);
  });

  it("draws no rug in hand on a red tile", () => {
    const names = drawHand({ region: cursorOn(34, 11), selectedItem: wrapper });

    expect(names.filter(onTiles("34,11"))).toEqual(["red 34,11"]);
  });

  it("draws a held-only object in hand on the table under the cursor: over the table and its green tile, on the shadow of the table", () => {
    const shadow = items.oak_end_table.skins.oak_end_table?.table?.heldShadow;
    const wineSprite = items.wine.skins.wine?.sprite;
    const calls = draw({
      equipment: at(installed("oak_end_table", 5, 5)),
      region: cursorOn(5, 5),
      selectedItem: { id: "wine", type: "equipment" },
    });

    // The 1 by 1 table at 5, 5 has the centre of its box at 88, 88, and the
    // game draws the object at 21.25 pixels up from 8 to the left of it.
    expect(
      calls
        .filter(
          (call) =>
            isDrawOf(atlasUrls.items)(call) || isDrawOf("highlight")(call),
        )
        .map((call) =>
          isDrawOf(atlasUrls.items)(call) ? call.args : namesOf([call]).join(),
        ),
    ).toEqual([
      [
        ...(items.oak_end_table.skins.oak_end_table?.sprite ?? []),
        80,
        64,
        16,
        32,
      ],
      "green 5,5",
      [...(shadow ?? []), 82, 77, 12, 7],
      [...(wineSprite ?? []), 80, 67, 16, 16],
    ]);
  });

  it.each([
    ["flipped", true],
    ["not flipped", false],
  ])(
    "draws an object in hand over an Item Pedestal %s, as the click puts it down",
    (_, flipped) => {
      const pedestal = installed("item_pedestal", 5, 5);
      const heldOn = (day: number): IInstalledEquipment => ({
        ...installed("parsnip_seeds", 5, 5, day),
        slot: "held",
      });
      const day = Array.from({ length: 50 }, (__, candidate) => candidate).find(
        (candidate) => isFlippedOnPedestal(heldOn(candidate)) === flipped,
      );

      expect(day).toBeDefined();

      const date = day ?? 0;
      const inHand = itemStepsOf({
        date,
        equipment: at(pedestal),
        region: cursorOn(5, 5),
        selectedItem: { id: "parsnip_seeds", type: "equipment" },
      });
      const placed = itemStepsOf({
        date,
        equipment: at(pedestal, heldOn(date)),
      });

      expect(inHand).toEqual(placed);
      expect(
        inHand
          .filter(([step]) => step === "item")
          .map((step) => step.slice(1, 5)),
      ).toContainEqual(items.parsnip_seeds.skins.parsnip_seeds?.icon);
      expect(inHand.some(([step]) => step === "scale")).toBe(flipped);
    },
  );

  describe("a piece of clothes in hand on a mannequin", () => {
    const mannequin = installed("mannequin_m", 5, 5);
    const wornOn = (
      equipmentId: string,
      slot: THeldSlot,
      day: number,
    ): IInstalledEquipment => ({
      ...installed(equipmentId, 5, 5, day),
      slot,
    });
    const day = 3;
    const [plainX, plainY] =
      items.backpack_shirt.skins.backpack_shirt?.shirt?.plain ?? [];
    const shirtFront = [plainX, plainY, 8, 8].join();

    it.each<[string, IInstalledEquipment[], string, THeldSlot]>([
      [
        "a shirt on a mannequin that wears nothing",
        [],
        "backpack_shirt",
        "shirt",
      ],
      [
        "a shirt on a mannequin that wears a hat",
        [wornOn("cowboy_hat", "hat", 0)],
        "backpack_shirt",
        "shirt",
      ],
      [
        "a hat on a mannequin that wears a shirt and boots",
        [
          wornOn("backpack_shirt", "shirt", 0),
          wornOn("work_boots", "boots", 0),
        ],
        "cowboy_hat",
        "hat",
      ],
    ])(
      "draws %s as the click puts it down, so each layer of the outfit draws once",
      (_, worn, equipmentId, slot) => {
        const inHand = itemStepsOf({
          date: day,
          equipment: at(mannequin, ...worn),
          region: cursorOn(5, 5),
          selectedItem: { id: equipmentId, type: "equipment" },
        });
        const placed = itemStepsOf({
          date: day,
          equipment: at(mannequin, ...worn, wornOn(equipmentId, slot, day)),
        });

        expect(inHand).toEqual(placed);
        expect(
          inHand.filter((step) => step.slice(1, 5).join() === shirtFront),
        ).toHaveLength(1);
      },
    );
  });

  it("draws only a red tile for a held-only object in hand over the ground", () => {
    const names = drawHand({
      region: cursorOn(20, 20),
      selectedItem: { id: "wine", type: "equipment" },
    });

    expect(names.filter(onTiles("20,20"))).toEqual(["red 20,20"]);
  });

  it("draws a floor in hand over the base of the pet bowl, and under the bowl, which does not fade for a tile of its footprint", () => {
    const names = drawHand({
      region: cursorOn(12, 3),
      selectedItem: woodFloor,
    });

    expect(
      names.filter(
        (name) => name.startsWith("pet bowl") || onTiles("12,3")(name),
      ),
    ).toEqual(["pet bowl base", "green 12,3", "floor 12,3", "pet bowl"]);
  });

  it.each([
    ["pet bowl", "13,2", cursorOn(13, 2)],
    ["shipping bin", "16,2", cursorOn(16, 2)],
    ["farmhouse", "34,11", cursorOn(34, 11)],
  ])(
    "does not fade the %s for a red tile on its footprint, and draws the red tile over it",
    (name, tile, region) => {
      const names = drawHand({ region, selectedItem: sprinkler });

      expect(names.at(-1)).toBe(`red ${tile}`);
      expect(names).toContain(name);
      expect(names.filter((drawn) => drawn.endsWith("faded"))).toEqual([]);
    },
  );

  it("does not fade the farmhouse mailbox for a red tile on the farmhouse footprint", () => {
    const names = drawHand({
      region: cursorOn(34, 11),
      selectedItem: sprinkler,
    });

    expect(names).toContain("mailbox");
    expect(names.indexOf("red 34,11")).toBeGreaterThan(
      names.indexOf("mailbox"),
    );
  });

  it("draws the tile under the top of a tree in front of it, and fades the tree", () => {
    const names = drawHand({
      crops: { 6: { 5: [apple] } },
      date: 28,
      region: cursorOn(5, 4),
      selectedItem: sprinkler,
    });
    const trees = names.filter((name) => name.startsWith("tree"));

    expect(names.indexOf("item 5,4")).toBe(names.indexOf("green 5,4") + 1);
    expect(names.indexOf("green 5,4")).toBeLessThan(
      names.findIndex((name) => name.startsWith("tree")),
    );
    expect(trees.length).toBeGreaterThan(0);
    expect(trees.every((name) => name.endsWith("faded"))).toBe(true);
  });

  it("does not fade the tree for a tile on its trunk row", () => {
    const names = drawHand({
      crops: { 6: { 5: [apple] } },
      date: 28,
      region: cursorOn(4, 6),
      selectedItem: sprinkler,
    });

    expect(
      names.filter((name) => name.startsWith("tree") && name.endsWith("faded")),
    ).toEqual([]);
  });

  it("fades the tree for a tile of a furniture box under its top, out of the cursor tile", () => {
    const names = drawHand({
      crops: { 6: { 5: [apple] } },
      date: 28,
      region: cursorOn(3, 4),
      selectedItem: { id: "birch_table", type: "equipment" },
    });

    expect(names.filter(onTiles("4,4", "4,5"))).toEqual([
      "green 4,4",
      "green 4,5",
    ]);
    expect(
      names
        .filter((name) => name.startsWith("tree"))
        .every((name) => name.endsWith("faded")),
    ).toBe(true);
  });

  it("fades the tree for a tile of a building footprint under its top, out of the cursor tile", () => {
    const names = drawHand({
      crops: { 6: { 5: [apple] } },
      date: 28,
      region: cursorOn(6, 1),
      selectedItem: { id: "coop", type: "building" },
    });
    const trees = names.filter((name) => name.startsWith("tree"));

    expect(trees.length).toBeGreaterThan(0);
    expect(trees.every((name) => name.endsWith("faded"))).toBe(true);
    expect(
      drawHand({
        crops: { 6: { 5: [apple] } },
        date: 28,
        region: cursorOn(6, 1),
      }).filter((name) => name.endsWith("faded")),
    ).toEqual([]);
  });

  it("draws the erase tiles over the top of a tree in front of them, and fades the tree", () => {
    const names = drawHand({
      crops: { 6: { 5: [apple] } },
      date: 28,
      region: cursorOn(5, 4),
      selectedItem: pickAxe,
    });
    const firstTree = names.findIndex((name) => name.startsWith("tree"));

    expect(names.at(-1)).toBe("grey 5,4");
    expect(names.indexOf("grey 5,4")).toBeGreaterThan(
      names.findLastIndex((name) => name.startsWith("tree")),
    );
    expect(names[firstTree]).toMatch(/faded$/u);
  });

  it.each([
    ["top", 1],
    ["bottom", 3],
  ])(
    "does not fade a planned building for a red tile on the %s row of its footprint, and draws the red tile over it",
    (_, y) => {
      const names = drawHand({
        buildings: [{ buildingId: "coop", datePlaced: 0, x: 1, y: 1 }],
        region: cursorOn(3, y),
        selectedItem: sprinkler,
      });

      expect(names.at(-1)).toBe(`red 3,${y}`);
      expect(names).toContain("coop");
      expect(names).not.toContain("coop faded");
    },
  );

  it.each([
    ["green", {}],
    ["red", { equipment: at(installed("scarecrow", 3, 0)) }],
  ])(
    "fades a planned building for a %s tile behind its roof",
    (colour, plan) => {
      const names = drawHand({
        ...plan,
        buildings: [{ buildingId: "coop", datePlaced: 0, x: 1, y: 1 }],
        region: cursorOn(3, 0),
        selectedItem: sprinkler,
      });

      expect(names).toContain(`${colour} 3,0`);
      expect(names).toContain("coop faded");
      expect(names).not.toContain("coop");
    },
  );

  it("does not fade a planned building for a tile in front of its footprint", () => {
    const names = drawHand({
      buildings: [{ buildingId: "coop", datePlaced: 0, x: 1, y: 1 }],
      region: cursorOn(3, 4),
      selectedItem: sprinkler,
    });

    expect(names).toContain("green 3,4");
    expect(names).toContain("coop");
  });

  it("does not fade the building that an upgrade changes, for its own tiles", () => {
    const names = drawHand({
      buildings: [{ buildingId: "coop", datePlaced: 0, x: 1, y: 1 }],
      region: cursorOn(3, 2),
      selectedItem: { id: "big_coop", type: "building" },
    });

    expect(names.filter(isGreen)).toHaveLength(6 * 3);
    expect(names).toContain("big coop");
    expect(names).not.toContain("big coop faded");
  });

  it("does not fade the farmhouse for a tile 1 column left of its footprint, under the side of its sprite", () => {
    const names = drawHand({
      region: cursorOn(29, 9),
      selectedItem: sprinkler,
    });

    expect(names).toContain("farmhouse");
    expect(names).not.toContain("farmhouse faded");
    expect(
      drawHand({ region: cursorOn(30, 9), selectedItem: sprinkler }),
    ).toContain("farmhouse faded");
  });

  it("draws a seed in hand as the first stage of the crop, on soil, over its tile", () => {
    const calls = draw({
      region: cursorOn(5, 5),
      selectedItem: { id: "parsnip", type: "crop" },
    });
    const soil = calls.findIndex(isDrawOf("/images/hoeDirt.png"));

    expect(namesOf(calls).filter(onTiles("5,5"))).toEqual([
      "green 5,5",
      "crop 5,5",
    ]);
    expect(calls.find(isDrawOf(atlasUrls.crops))?.args.slice(0, 4)).toEqual(
      getCropSprites(crops.parsnip, 0, 5, 5, "spring")[0],
    );
    expect(calls[soil]?.args.slice(4, 6)).toEqual([5 * 16, 5 * 16]);
    expect(soil).toBeLessThan(
      calls.findIndex(isDrawOf("/images/highlight-green.png")),
    );
  });

  it("draws a sapling in hand as the sapling that the plan draws once it is planted", () => {
    const planted = treeDrawsOf({ crops: { 5: { 5: [{ ...apple, y: 5 }] } } });

    expect(planted).toHaveLength(1);
    expect(
      treeDrawsOf({
        region: cursorOn(5, 5),
        selectedItem: { id: "apple", type: "tree" },
      }),
    ).toEqual(planted);
  });

  it("draws wild trees in hand as the plan draws them once they are planted, also a tree beside a full-grown tree of the plan that stays small", () => {
    const planOak = oakAt(6, 6);
    const handDrawsOf = (region: IDrawOptions["region"]) =>
      treeDrawsOf({
        crops: { 6: { 6: [planOak] } },
        region,
        selectedItem: { id: "oak_tree", type: "tree" },
      });
    const placedDrag = treeDrawsOf({
      crops: {
        4: { 2: [oakAt(2, 4)], 4: [oakAt(4, 4)], 6: [oakAt(6, 4)] },
        6: { 6: [planOak] },
      },
    });
    const placedClick = treeDrawsOf({
      crops: { 6: { 6: [planOak] }, 7: { 7: [oakAt(7, 7)] } },
    });

    expect([placedDrag.length, placedClick.length]).toEqual([2 * 4, 2 + 1]);
    expect(handDrawsOf({ x1: 2, x2: 6, y1: 4, y2: 4 })).toEqual(placedDrag);
    expect(handDrawsOf(cursorOn(7, 7))).toEqual(placedClick);
  });

  it("draws the wild trees of a drag from a tile beside a full-grown tree as the plan draws them once they are planted, in the order of the drag", () => {
    const planOak: IPlantedTree = {
      datePlanted: 0,
      treeId: "oak_tree",
      type: "tree",
      x: 13,
      y: 6,
    };
    const crops: IFarmCrops = { 6: { 13: [planOak] } };
    const region = { x1: 8, x2: 12, y1: 6, y2: 6 };
    const selectedItem: ISelectedItem = { id: "oak_tree", type: "tree" };
    const { plantableTrees } = checkTreesToPlant(
      treesForRegion(selectedItem.id, region, 0),
      { currentCrops: crops, currentEquipment: {} },
      makeScene().map,
    );
    const cropsWith = (plantedTrees: readonly IPlantedTree[]): IFarmCrops => ({
      6: Object.fromEntries([
        [13, [planOak]],
        ...plantedTrees.map((plantedTree): [number, IPlantedTree[]] => [
          plantedTree.x,
          [plantedTree],
        ]),
      ]),
    });
    const placedDraws = treeDrawsOf({ crops: cropsWith(plantableTrees) });
    const rowOrderDraws = treeDrawsOf({
      crops: cropsWith(
        plantableTrees.map((plantedTree) => ({
          ...plantedTree,
          plantOrder: undefined,
        })),
      ),
    });

    expect(plantableTrees.map(({ x, y }) => [x, y])).toEqual(
      [12, 11, 10, 9, 8].map((x) => [x, 6]),
    );
    expect(treeDrawsOf({ crops, region, selectedItem })).toEqual(placedDraws);
    expect(rowOrderDraws).not.toEqual(placedDraws);
  });

  it("draws a building in hand over its green tiles, at its own depth", () => {
    const names = drawHand({
      equipment: at(installed("scarecrow", 9, 4)),
      region: cursorOn(1, 1),
      selectedItem: { id: "coop", type: "building" },
    });

    expect(names.filter(isGreen)).toHaveLength(6 * 3);
    expect(names.indexOf("coop")).toBe(names.findLastIndex(isGreen) + 1);
    expect(names.indexOf("item 9,4")).toBeGreaterThan(names.indexOf("coop"));
  });

  it("draws the red tiles of a building that does not go down after all the sprites, also the things in front of it", () => {
    const names = drawHand({
      equipment: at(installed("scarecrow", 2, 2), installed("scarecrow", 9, 4)),
      region: cursorOn(1, 1),
      selectedItem: { id: "coop", type: "building" },
    });

    expect(names).not.toContain("coop");
    expect(names.at(-1)).toBe("red 2,2");
    expect(names.indexOf("red 2,2")).toBeGreaterThan(names.indexOf("item 2,2"));
    expect(names.indexOf("red 2,2")).toBeGreaterThan(names.indexOf("item 9,4"));
  });

  it("draws the base of a pet bowl in hand under the floors, as a placed one, and the bowl over its tiles", () => {
    const names = drawHand({
      region: cursorOn(20, 20),
      selectedItem: { id: "pet_bowl", type: "building" },
    });

    expect(names.filter((name) => /^(pet bowl|green)/u.test(name))).toEqual([
      "pet bowl base",
      "pet bowl base",
      "pet bowl",
      "green 20,20",
      "green 21,20",
      "green 20,21",
      "green 21,21",
      "pet bowl",
    ]);
  });
});
