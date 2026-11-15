import { sameItemImages } from "../__helpers__/itemImages";
import { wildTree } from "../__helpers__/trees";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { getItemDraws } from "./renderItems";
import { drawTreeShadows } from "./renderTrees";
import { isTallSpriteFaded } from "./tallSprites";
import { getTreeSchedule } from "./treeGrowth";
import { isWildTreeFlipped } from "./wildTreeLook";

const image = document.createElement("img");

const spring = 0;
const winter = 84;

function makeContext() {
  return {
    drawImage: vi.fn(),
    restore: vi.fn(),
    save: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
  };
}

function asContext(context: ReturnType<typeof makeContext>) {
  return context as unknown as CanvasRenderingContext2D;
}

function findX(flipped: boolean) {
  const x = Array.from({ length: 64 }, (_, index) => index).find(
    (candidate) => isWildTreeFlipped({ x: candidate, y: 10 }) === flipped,
  );

  if (x === undefined) {
    throw new Error("No tile has this flip");
  }

  return x;
}

function spriteRect(rect: TSpriteRect | undefined) {
  if (rect === undefined) {
    throw new Error("The tree has no such sprite in the season");
  }

  return rect;
}

function planted(treeId: string, x: number, datePlanted = 0): IPlantedTree {
  return { datePlanted, treeId, type: "tree", x, y: 10 };
}

function cropsOf(plantedTrees: readonly IPlantedTree[]): IFarmCrops {
  return {
    10: Object.fromEntries(plantedTrees.map((tree) => [tree.x, [tree]])),
  };
}

function scheduleIn(plantedTrees: readonly IPlantedTree[]) {
  const plan = {
    currentCrops: cropsOf(plantedTrees),
    currentEquipment: {},
    farmMap: testFarmMap,
  };

  return (plantedTree: IPlantedTree) => getTreeSchedule(plan, plantedTree);
}

function drawsOf(plantedTrees: readonly IPlantedTree[], date: number) {
  const context = makeContext();
  const draws = getItemDraws(
    asContext(context),
    sameItemImages(image),
    cropsOf(plantedTrees),
    date,
    scheduleIn(plantedTrees),
  );

  return { context, draws };
}

const cursorOn = (x: number, y: number) => ({ x1: x, x2: x, y1: y, y2: y });

describe("the draw of a wild tree", () => {
  // SV › Tree.draw sorts the top of a tree 2 pixels of the world past the
  // bottom of its tile, less x ÷ 10^6.
  it("draws a full-grown tree flipped by its tile, at the depth of its top", () => {
    const x = findX(true);
    const { matureOffset, seasons } = wildTree("oak_tree").sprites;
    const rect = spriteRect(seasons.spring?.mature);
    const { context, draws } = drawsOf([planted("oak_tree", x)], spring);

    draws[0].draw();

    expect(draws[0].depth).toBeCloseTo(11 * 16 + 0.5 - x / 400, 9);
    expect(context.drawImage).toHaveBeenCalledExactlyOnceWith(
      image,
      ...rect,
      0,
      0,
      rect[2],
      rect[3],
    );
    expect(context.translate).toHaveBeenCalledWith(
      x * 16 + matureOffset.x + rect[2],
      10 * 16 + matureOffset.y,
    );
  });

  it("draws a tree that is not flipped with no transform", () => {
    const { context, draws } = drawsOf([planted("pine_tree", findX(false))], 0);

    draws[0].draw();

    expect(context.drawImage).toHaveBeenCalledOnce();
    expect(context.scale).not.toHaveBeenCalled();
  });

  it("fades a full-grown tree when the cursor is behind it, and not a small tree", () => {
    const { draws } = drawsOf(
      [planted("oak_tree", 10), planted("maple_tree", 11, 5)],
      spring + 5,
    );
    const [oakTall, mapleTall] = draws.map(({ tall }) => tall);

    expect(oakTall && isTallSpriteFaded(oakTall, cursorOn(10, 7))).toBe(true);
    expect(oakTall && isTallSpriteFaded(oakTall, cursorOn(11, 10))).toBe(false);
    expect(mapleTall).toBeUndefined();
  });

  // SV › Tree.draw sorts a small tree and a stump at the bottom of the tile,
  // with no step across.
  it("sorts a small tree and a stump on the bottom line of the tile", () => {
    const { draws } = drawsOf(
      [
        planted("oak_tree", 10),
        planted("maple_tree", 11, 5),
        planted("mushroom_tree", 20),
      ],
      winter,
    );

    expect(draws.map(({ depth }) => depth)).toEqual([
      expect.closeTo(11 * 16 + 0.5 - 10 / 400, 9),
      11 * 16,
      11 * 16,
    ]);
  });
});

describe("the draw of a fruit tree and a tea bush", () => {
  // SV › FruitTree.draw sorts the leaves 10 pixels of the world past the
  // bottom of the tile, and a young tree on it, less x ÷ 10^6. Bush.draw
  // sorts a tea bush 48 pixels of the world under the middle of its tile.
  it("sorts a full-grown fruit tree at its leaves, a young one at the bottom of its tile, and a tea bush as a bush", () => {
    const { draws } = drawsOf(
      [planted("apple", 4), planted("tea_bush", 10), planted("apple", 20, 27)],
      28,
    );

    expect(draws.map(({ depth }) => depth)).toEqual([
      expect.closeTo(11 * 16 + 2.5 - 4 / 400, 9),
      expect.closeTo(10 * 16 + 20 - 10 / 400, 9),
      expect.closeTo(11 * 16 - 20 / 400, 9),
    ]);
  });
});

describe("drawTreeShadows", () => {
  it("draws the shadow of each full-grown wild tree, with the flip of the tree, and none for a small tree, a stump or a fruit tree", () => {
    const x = findX(true);
    const grown = planted("oak_tree", x);
    const small = planted("maple_tree", x + 1, 5);
    const stump = planted("mushroom_tree", x + 5);
    const plantedTrees = [grown, small, stump, planted("apple", x + 10)];
    const { seasons, shadowOffset } = wildTree("oak_tree").sprites;
    const shadow = spriteRect(seasons.winter?.shadow);
    const context = makeContext();

    drawTreeShadows(
      asContext(context),
      image,
      cropsOf(plantedTrees),
      winter,
      scheduleIn(plantedTrees),
    );

    expect(context.drawImage).toHaveBeenCalledExactlyOnceWith(
      image,
      ...shadow,
      0,
      0,
      shadow[2],
      shadow[3],
    );
    expect(context.translate).toHaveBeenCalledWith(
      x * 16 + shadowOffset.x + shadow[2],
      10 * 16 + shadowOffset.y,
    );
  });

  it("draws no shadow for a tree that is not on the farm on the date", () => {
    const later = planted("oak_tree", 10, 30);
    const context = makeContext();

    drawTreeShadows(
      asContext(context),
      image,
      cropsOf([later]),
      29,
      scheduleIn([later]),
    );

    expect(context.drawImage).not.toHaveBeenCalled();
  });
});
