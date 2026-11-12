import {
  cursorOn,
  drag,
  eraseOn,
  planOf,
  thing,
} from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import { describeEarlyEnds } from "./earlyEndReasons";
import { getFenceTorchPoint, getHeldTorchPieces } from "./heldTorch";
import { canHold, getHolderKind, getSlotFor } from "./holders";
import { findEarlyEnd } from "./shownDays";

const look = items.torch.skins.torch?.heldTorch;
const fenceSkins = [
  "wood_fence",
  "stone_fence",
  "iron_fence",
  "hardwood_fence",
];
const fenceTile = { x: 44, y: 40 };
const fenceOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("fence", fenceTile, date, { skin: "iron_fence", ...more });
const torchOn = (date: number, tile = fenceTile) =>
  thing("torch", tile, date, { slot: "torch" });

describe("the torch of the game data", () => {
  it("draws the bottom half of the torch 8 pixels below its point, and the 7 flame frames of the game at 0.75 size and opacity", () => {
    expect(look?.stick.slice(2)).toEqual([16, 8]);
    expect(look?.stickOffset).toEqual([0, 8]);
    expect(look?.flame.frames.map((frame) => frame.slice(2))).toEqual(
      Array.from({ length: 7 }, () => [8, 8]),
    );
    expect(look).toMatchObject({
      flame: { frameMs: 100, offset: [6, 2] },
      flameAlpha: 0.75,
      flameScale: 0.75,
    });
  });
});

describe("getHeldTorchPieces", () => {
  const frames = [0, 1, 2].map((frame): TSpriteRect => [frame * 8, 0, 8, 8]);
  const sample: IHeldTorch = {
    flame: { frameMs: 100, frames, offset: [6, 2] },
    flameAlpha: 0.75,
    flameScale: 0.75,
    stick: [0, 8, 16, 8],
    stickOffset: [0, 8],
  };

  it("puts the stick and a 6 by 6 flame of the frame of the time on whole pixels", () => {
    expect(getHeldTorchPieces(sample, [639.5, 635], 250)).toEqual({
      flame: {
        box: { height: 6, width: 6, x: 646, y: 637 },
        sprite: frames[2],
      },
      stick: { offset: { x: 640, y: 643 }, sprite: sample.stick },
    });
  });

  it("loops the frames on the map clock", () => {
    expect(
      [0, 99, 100, 300, 399].map(
        (time) => getHeldTorchPieces(sample, [0, 0], time).flame.sprite,
      ),
    ).toEqual([frames[0], frames[0], frames[1], frames[0], frames[0]]);
  });
});

describe("a torch on a fence", () => {
  it.each(fenceSkins)("goes in the torch slot of a %s", (skin) => {
    expect(getSlotFor(fenceOn(0, { skin }), thing("torch", fenceTile, 0))).toBe(
      "torch",
    );
  });

  it("does not go on a gate, or on a fence that it is not the torch for", () => {
    const gate = fenceOn(0, { skin: "gate" });

    expect(getHolderKind(gate)).toBeUndefined();
    expect(canHold(gate, thing("torch", fenceTile, 0))).toBe(false);
    expect(
      ["plain_torch", "pressure_nozzle", "wine"].map((equipmentId) =>
        getSlotFor(fenceOn(0), thing(equipmentId, fenceTile, 0)),
      ),
    ).toEqual([undefined, undefined, undefined]);
  });

  it("fills each fence of a drag with a torch, and refuses the gate between them", () => {
    const tiles = [44, 45, 46, 47].map((x) => ({ x, y: 40 }));
    const plan = planOf(
      ...tiles.map((tile) =>
        thing("fence", tile, 0, {
          skin: tile.x === 46 ? "gate" : "iron_fence",
        }),
      ),
    );
    const check = drag("torch", { x1: 47, x2: 44, y1: 40, y2: 40 }, 5, plan);

    expect(check.installableEquipment).toEqual(
      [44, 45, 47].map((x) => torchOn(5, { x, y: 40 })),
    );
    expect(check.blockedTiles).toEqual([{ x: 46, y: 40 }]);
  });

  it("refuses a torch on a fence with a torch on the day of the click (🚫)", () => {
    expect(
      drag("torch", cursorOn(fenceTile), 5, planOf(fenceOn(0), torchOn(2)))
        .installableEquipment,
    ).toEqual([]);
  });

  it("ends with its fence, with a ⏳ line that its fence goes", () => {
    const plan = planOf(fenceOn(0, { dateDestroyed: 10 }));
    const torch = torchOn(5);
    const earlyEnd = findEarlyEnd(plan, torch);

    expect(describeEarlyEnds([torch], earlyEnd ? [earlyEnd] : [], 5)).toEqual([
      { icon: "📦", text: "Ends on Sp 11" },
      { icon: "🪵", text: "Its fence goes" },
    ]);
  });

  it("goes with the first erase, and the fence with the next", () => {
    const first = eraseOn(planOf(fenceOn(0), torchOn(3)), fenceTile, 6);

    expect(first.taken).toEqual([torchOn(3)]);
    expect(eraseOn(first.plan, fenceTile, 6).taken).toEqual([fenceOn(0)]);
  });
});

const placeOf = (skin: string): IFenceTorch =>
  items.fence.skins[skin]?.fence?.torch ?? { offset: [0, 0], xBySum: {} };

describe("getFenceTorchPoint", () => {
  it.each([
    ["wood_fence", [0, -20], 0, -1],
    ["stone_fence", [0, -16], -1, 0],
    ["iron_fence", [-0.5, -22], 1.5, -2.5],
    ["hardwood_fence", [0, -20], 0, -1],
  ] as const)(
    "puts the torch of a %s at the point of the game, with its own dx at each end of a line",
    (skin, [dx, dy], rightEndX, leftEndX) => {
      const point = (sum: string) =>
        getFenceTorchPoint(placeOf(skin), fenceTile, sum);

      expect([point("110"), point("10"), point("100")]).toEqual([
        [704 + dx, 640 + dy],
        [704 + rightEndX, 640 + dy],
        [704 + leftEndX, 640 + dy],
      ]);
    },
  );
});
