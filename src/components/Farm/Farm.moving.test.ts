import mockImages from "../../__helpers__/images";
import { makeTestFarmMapFile } from "../../__mocks__/testFarmMap";
import { byTile, thing } from "../../__mocks__/testHolders";
import { decodeFarmMap } from "../../helpers/farmMap";
import { getNextCurseStart, getUpdateTime } from "../../helpers/mannequinCurse";
import { getMapSlots } from "../../helpers/mapSlots";
import { createRandomPicker } from "../../helpers/randomPicker";
import {
  createSpriteList,
  type ISpriteList,
  type TSpriteImage,
  tickSprites,
} from "../../helpers/sprites";
import { drawMap, drawPlan } from "./Farm.canvas";

const width = 24;
const height = 24;
const date = 5;

const backGid = 17;
const buildingsGid = 18;
const frontGid = 19;
const aboveGid = 20;

// A pond in x 0-5 and y 17-20. The splash of a crab pot in column 0 shows
// from 2350 ms. The bank under the pot at 4, 20 is an animated Buildings
// tile, so the pot draws it again over itself.
const pondRight = 5;
const pondRows = new Set([17, 18, 19, 20]);
const cursedMannequin = { x: 15, y: 18 };

function layerOf(
  group: TFarmLayerGroup,
  gids: Partial<Record<string, number>>,
  fill = -1,
): IFarmLayerData {
  return {
    group,
    id: group,
    tiles: Array.from(
      { length: width * height },
      (_, cell) => gids[`${cell % width},${Math.floor(cell / width)}`] ?? fill,
    ),
  };
}

const ruleRow = (y: number) =>
  pondRows.has(y)
    ? "4".repeat(pondRight + 1).padEnd(width, "z")
    : "z".repeat(width);

function makeScene(): IFarmScene {
  const file = makeTestFarmMapFile(width, height);
  const { farm } = file;

  farm.tilesheets = [
    {
      columns: 4,
      firstGid: 1,
      id: "sheet",
      images: { spring: "sheet" },
      rows: 4,
      seasonal: false,
      tileHeight: 16,
      tileWidth: 16,
    },
  ];
  farm.animations = [
    { frames: [2, 3], gid: backGid, interval: 500 },
    { frames: [4, 5, 6], gid: buildingsGid, interval: 300 },
    { frames: [7, 8], gid: frontGid, interval: 100 },
    { frames: [9, 10], gid: aboveGid, interval: 250 },
  ];
  farm.layers = [
    layerOf("Back", { "3,3": backGid, "7,14": backGid }, 1),
    layerOf("Buildings", { "4,21": buildingsGid, "20,5": buildingsGid }),
    layerOf("Front", { "6,5": frontGid, "13,17": frontGid }),
    layerOf("AlwaysFront", { "8,1": aboveGid }),
  ];
  farm.greenhousePath = [{ gid: backGid, x: 2, y: 6 }];
  farm.rules.planes[0] = Array.from({ length: height }, (_, y) => ruleRow(y));
  farm.spots = {
    farmhouse: { height: 5, width: 9, x: 0, y: 8 },
    greenhouse: { height: 6, width: 7, x: 10, y: 10 },
    petBowl: { height: 2, width: 2, x: 14, y: 4 },
    shippingBin: { height: 1, width: 2, x: 10, y: 3 },
  };

  return {
    map: decodeFarmMap("moving", file),
    season: "spring",
    sheets: [document.createElement("canvas")],
  };
}

const scene = makeScene();

const equipment = byTile([
  thing("crab_pot", { x: 0, y: 18 }, 0),
  thing("crab_pot", { x: 4, y: 20 }, 0),
  thing("jungle_torch", { x: 12, y: 18 }, 0),
  thing("torch", { x: 13, y: 18 }, 0),
  thing("fence", { x: 14, y: 18 }, 0, { skin: "wood_fence" }),
  thing("torch", { x: 14, y: 18 }, 0, { slot: "torch" }),
  thing("cursed_mannequin_m", cursedMannequin, 0),
  thing("mannequin_m", { x: 12, y: 21 }, 0),
  thing("prismatic_shirt", { x: 12, y: 21 }, 0, { slot: "shirt" }),
  thing("magic_cowboy_hat", { x: 12, y: 21 }, 0, { slot: "hat" }),
  thing("mannequin_f", { x: 13, y: 21 }, 0),
  thing("magic_turban", { x: 13, y: 21 }, 0, { slot: "hat" }),
  thing("scarecrow", { x: 14, y: 21 }, 0, { skin: "rarecrow_126" }),
  thing("magic_cowboy_hat", { x: 14, y: 21 }, 0, { slot: "hat" }),
  thing("sign", { x: 15, y: 21 }, 0),
  thing("prismatic_pants", { x: 15, y: 21 }, 0, { slot: "held" }),
]);

const buildings: IPlannedBuilding[] = [
  { buildingId: "mill", datePlaced: 0, x: 18, y: 2 },
  { buildingId: "fish_pond", datePlaced: 0, x: 18, y: 17 },
];

function build(time: number) {
  const map = createSpriteList("map");
  const plan = createSpriteList("plan");

  drawMap(map.target, scene, time, getMapSlots(scene, mockImages));
  drawPlan(plan.target, {
    buildings,
    crops: {},
    date,
    equipment,
    highlightedRegion: { x1: 16, x2: 16, y1: 22, y2: 22 },
    images: mockImages,
    pickRandom: createRandomPicker().pick,
    scene,
    selectedItem: { id: "jungle_torch", type: "equipment" },
    time,
  });

  return { map: map.list, plan: plan.list };
}

const imageIds = new Map<TSpriteImage, number>();

// toEqual finds 2 blank canvases of 1 size equal, so each image gets an id.
const idOf = (image: TSpriteImage) => {
  const id = imageIds.get(image) ?? imageIds.size;

  imageIds.set(image, id);

  return id;
};

const spritesOf = ({ sprites }: ISpriteList) =>
  sprites.map((sprite) => ({ ...sprite, image: idOf(sprite.image) }));

function tick(lists: ReturnType<typeof build>, time: number) {
  return {
    map: tickSprites(lists.map, time),
    plan: tickSprites(lists.plan, time),
  };
}

const inParts = ({ moving }: ISpriteList) =>
  new Set(
    moving.flatMap(({ count, start }) =>
      Array.from({ length: count }, (_, index) => start + index),
    ),
  );

const eyesStart = getUpdateTime(getNextCurseStart(cursedMannequin, 0));

describe("the moving parts of the map and the plan", () => {
  // The map: 2 Back tiles, the water, the greenhouse path and 2 Buildings
  // tiles. The plan: the splashes, the mill, the fish pond, 2 Front tiles, 2
  // pots, the bank over a pot, the eyes, 4 flames (1 in hand), the scarecrow
  // hat, the prismatic shirt, the turban, the sign and the AlwaysFront tile.
  it("has 1 part for each moving thing, on the clock of its list", () => {
    const { map, plan } = build(0);

    expect(map.moving).toHaveLength(6);
    expect(plan.moving).toHaveLength(18);
    expect(new Set(map.moving.map(({ clock }) => clock))).toEqual(
      new Set(["map"]),
    );
    expect(new Set(plan.moving.map(({ clock }) => clock))).toEqual(
      new Set(["plan"]),
    );
  });

  it.each([90, 100, 250, 300, 1000, 2350, 2400, 6100, eyesStart])(
    "gives the same sprites after a tick from 0 to %i ms as a build at that time",
    (time) => {
      const lists = build(0);

      expect(Object.values(tick(lists, time))).not.toContain("rebuild");
      expect(spritesOf(lists.map)).toEqual(spritesOf(build(time).map));
      expect(spritesOf(lists.plan)).toEqual(spritesOf(build(time).plan));
    },
  );

  it("changes only the sprites of the parts in a tick, and gives the parts that changed", () => {
    const lists = build(0);
    const before = {
      map: [...lists.map.sprites],
      plan: [...lists.plan.sprites],
    };
    const changed = tick(lists, 2400);

    expect(changed.map).not.toEqual([]);
    expect(changed.plan).not.toEqual([]);

    (["map", "plan"] as const).forEach((name) => {
      const parts = inParts(lists[name]);

      lists[name].sprites.forEach((sprite, index) => {
        if (!parts.has(index)) {
          expect(sprite).toBe(before[name][index]);
        }
      });
    });
  });

  it("ticks for 10 s with no rebuild", () => {
    const lists = build(0);

    for (let time = 10; time <= 10_000; time += 10) {
      expect(Object.values(tick(lists, time))).not.toContain("rebuild");
    }

    expect(spritesOf(lists.plan)).toEqual(spritesOf(build(10_000).plan));
  });

  it("records no parts with no time, so a still plan does not tick", () => {
    const plan = createSpriteList("plan");

    drawPlan(plan.target, {
      buildings,
      crops: {},
      date,
      equipment,
      images: mockImages,
      pickRandom: createRandomPicker().pick,
      scene,
    });

    expect(plan.list.moving).toEqual([]);
  });
});
