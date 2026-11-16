import { planBush } from "../__helpers__/bushes";
import { fruitTree, wildTree } from "../__helpers__/trees";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { byTile, cursorOn, drag, thing } from "../__mocks__/testHolders";
import { grass } from "../data/game/grass.json";
import { trees } from "../data/game/trees.json";
import type { IPlanThings } from "./shownDays";
import { getTreeSchedule } from "./treeGrowth";
import { checkTreesToPlant } from "./treePlacement";

// The planner has these rules in its code and does not read them from the
// export, so these tests fail when a game update changes a rule.

type TSampleKind = TWildTreeTileBlocker | "rug";

type TNewThing = "grass" | "wildTree";

// Design exceptions: the planner lets these share a tile in both click orders,
// so that the player can put them down in any order, though the game refuses
// the new thing on them. A rug shares a tile with each thing, and grass with an
// object or a piece of furniture (tileSharing › canShareTile).
const takenByDesign: Record<TNewThing, readonly TSampleKind[]> = {
  grass: ["furniture", "object", "rug"],
  wildTree: ["rug"],
};

// The game counts a rug as a piece of furniture.
const exportKindOf = (kind: TSampleKind) =>
  kind === "rug" ? "furniture" : kind;

const tile = { x: 20, y: 20 };
const newDay = 1;

interface IPlanParts {
  buildings?: IPlannedBuilding[];
  crops?: TPlantedItem[];
  equipment?: IInstalledEquipment[];
}

function planWith({
  buildings = [],
  crops = [],
  equipment = [],
}: IPlanParts): IPlanThings {
  return {
    currentBuildings: buildings,
    currentCrops: byTile(crops),
    currentEquipment: byTile(equipment),
    farmMap: testFarmMap,
  };
}

function treeOn(
  treeId: string,
  { x, y }: IFarmTile,
  datePlanted = 0,
): IPlantedTree {
  return { datePlanted, treeId, type: "tree", x, y };
}

// The Cabin at 19, 18 has its porch, which the player walks over, at 20, 20.
const samples: Record<TSampleKind, IPlanParts> = {
  building: {
    buildings: [{ buildingId: "cabin", datePlaced: 0, x: 19, y: 18 }],
  },
  bush: { crops: [planBush("small", tile)] },
  crop: {
    crops: [
      {
        cropId: "parsnip",
        datePlanted: 0,
        type: "crop",
        x: tile.x,
        y: tile.y,
      },
    ],
  },
  floor: { equipment: [thing("flooring", tile, 0)] },
  fruitTree: { crops: [treeOn("apple", tile)] },
  furniture: { equipment: [thing("oak_chair", tile, 0)] },
  grass: { equipment: [thing("grass_starter", tile, 0)] },
  object: { equipment: [thing("chest", tile, 0)] },
  resourceClump: {
    crops: [
      {
        datePlanted: 0,
        giantCropId: "giant_pumpkin",
        type: "giantCrop",
        x: tile.x,
        y: tile.y,
      },
    ],
  },
  rug: { equipment: [thing("wrapper", tile, 0)] },
  teaBush: { crops: [treeOn("tea_bush", tile)] },
  wildTree: { crops: [treeOn("oak_tree", tile)] },
};

const isSampleKind = (kind: string): kind is TSampleKind =>
  Object.hasOwn(samples, kind);

const sampleKinds = Object.keys(samples).filter(isSampleKind);

interface IBlockerCheck {
  blockers: readonly string[];
  kinds: readonly TSampleKind[];
  newThing: TNewThing;
  takes: (plan: IPlanThings) => boolean;
}

function findUnknownBlockers({ blockers, kinds }: IBlockerCheck) {
  return blockers.filter(
    (blocker) => !kinds.some((kind) => exportKindOf(kind) === blocker),
  );
}

function findStaleExceptions({ blockers, newThing }: IBlockerCheck) {
  return takenByDesign[newThing].filter(
    (kind) => !blockers.includes(exportKindOf(kind)),
  );
}

function findBlockerMismatches({
  blockers,
  kinds,
  newThing,
  takes,
}: IBlockerCheck) {
  return kinds.flatMap((kind) => {
    const exportRefuses = blockers.includes(exportKindOf(kind));
    const isException = takenByDesign[newThing].includes(kind);
    const plannerRefuses = !takes(planWith(samples[kind]));
    const exportWord = exportRefuses ? "refuses" : "takes";
    const plannerWord = plannerRefuses ? "refuses" : "takes";
    const note = isException ? " (a design exception)" : "";

    return plannerRefuses === (exportRefuses && !isException)
      ? []
      : [
          `on ${kind}: the export ${exportWord} it${note}, and the planner ${plannerWord} it`,
        ];
  });
}

function expectSameBlockers(check: IBlockerCheck) {
  expect(check.takes(planWith({})), "the bare tile takes it").toBe(true);
  expect
    .soft(
      findUnknownBlockers(check),
      "the export has a new kind of blocker, which the planner does not know",
    )
    .toEqual([]);
  expect
    .soft(
      findStaleExceptions(check),
      "the export takes these now, so they are no longer design exceptions",
    )
    .toEqual([]);
  expect(
    findBlockerMismatches(check),
    "the planner and the export refuse different things (tileSharing › canShareTile, placementRules)",
  ).toEqual([]);
}

const wildTreeIds = Object.keys(trees).filter(
  (treeId) => trees[treeId].type === "wildTree",
);

const fullGrownTrees: Record<TTreeSpacingKind, IPlantedTree> = {
  fruitTree: treeOn("apple", tile),
  wildTree: treeOn("oak_tree", tile),
};

// A day after the fruit tree of fullGrownTrees is full-grown.
const laterDay = fruitTree("apple").daysToMature + 1;

function plantsWildTree(treeId: string, plan: IPlanThings) {
  const { plantableTrees } = checkTreesToPlant(
    [treeOn(treeId, tile, newDay)],
    plan,
    testFarmMap,
  );

  return plantableTrees.length === 1;
}

function paintsGrass(starter: string, plan: IPlanThings) {
  const { installableEquipment } = drag(starter, cursorOn(tile), newDay, plan);

  return installableEquipment.length === 1;
}

function grownDaysOf(newTree: IPlantedTree, beside: IPlantedTree) {
  const plan = planWith({ crops: [beside, newTree] });

  return [beside, newTree].map(
    (plantedTree) => getTreeSchedule(plan, plantedTree).matureDate,
  );
}

describe.each(wildTreeIds)("the exported rules of %s", (treeId) => {
  const { placement } = wildTree(treeId);

  it("refuse the seed on the same things as the planner, but for the design exceptions", () => {
    expectSameBlockers({
      blockers: placement.tileBlockers,
      kinds: sampleKinds,
      newThing: "wildTree",
      takes: (plan) => plantsWildTree(treeId, plan),
    });
  });

  it("keep the tree small beside a full-grown tree of the same kinds as the planner (wildTreeGrowth › isWildTreeItem)", () => {
    const newTree = treeOn(treeId, { x: tile.x + 1, y: tile.y }, laterDay);
    const keptSmallBy = Object.entries(fullGrownTrees).flatMap(
      ([kind, grownTree]) => {
        const [besideDay, newTreeDay] = grownDaysOf(newTree, grownTree);

        expect(besideDay, `the ${kind} is full-grown`).toBeLessThan(laterDay);

        return newTreeDay === undefined ? [kind] : [];
      },
    );

    expect(
      placement.matureBlockers.filter(
        (kind) => !Object.hasOwn(fullGrownTrees, kind),
      ),
      "the export has a new kind of tree that keeps a wild tree small",
    ).toEqual([]);
    expect(
      keptSmallBy,
      "the kinds of full-grown tree that keep the tree small in the planner",
    ).toEqual(placement.matureBlockers.toSorted());
  });

  it("keep the tree small in the same clearance around a full-grown wild tree as the planner (wildTreeGrowth › matureClearance)", () => {
    const { matureClearance } = placement;
    const far = matureClearance + 1;
    const grownDayAt = (dx: number, dy: number) =>
      grownDaysOf(
        treeOn(treeId, { x: tile.x + dx, y: tile.y + dy }, newDay),
        treeOn(treeId, tile),
      )[1];

    expect(
      [
        grownDayAt(matureClearance, 0),
        grownDayAt(matureClearance, matureClearance),
        grownDayAt(far, 0),
        grownDayAt(far, far),
      ],
      "the days that the planner makes a tree full-grown in the clearance of the export and 1 tile past it",
    ).toEqual([undefined, undefined, newDay, newDay]);
  });

  it("put the seed in a Garden Pot only where the planner does (holders › holderSlots)", () => {
    const plan = planWith({ equipment: [thing("garden_pot", tile, 0)] });

    expect(
      plantsWildTree(treeId, plan),
      "the planner plants the seed on a Garden Pot",
    ).toBe(placement.gardenPot);
  });

  // The plan has tilled soil only under a crop, which refuses the seed, so the
  // planner has no soil rule (placementRules › canPlantWildTreeAt).
  it("put the seed on tilled soil, which the plan has only under a crop", () => {
    expect(placement.onTilledSoil, "the export puts the seed on soil").toBe(
      true,
    );
    expect(
      plantsWildTree(treeId, planWith(samples.crop)),
      "the planner plants the seed on a crop",
    ).toBe(false);
  });
});

describe("the exported rules of grass", () => {
  const { placement } = grass;

  // The starter goes on the tiles of a building that the player walks over
  // (onPassableBuildingTiles), which the planner reads from the export.
  const grassKinds = sampleKinds.filter((kind) => kind !== "building");

  it.each(["grass_starter", "blue_grass_starter"])(
    "refuse the %s on the same things as the planner, but for the design exceptions",
    (starter) => {
      expectSameBlockers({
        blockers: placement.tileBlockers,
        kinds: grassKinds,
        newThing: "grass",
        takes: (plan) => paintsGrass(starter, plan),
      });
    },
  );

  // The plan has tilled soil only under a crop, which refuses the starter, so
  // the planner has no soil rule (placementRules › canGrowGrassAt).
  it("put no starter on tilled soil, and the plan has tilled soil only under a crop", () => {
    expect(placement.onTilledSoil, "the export puts a starter on soil").toBe(
      false,
    );
    expect(
      paintsGrass("grass_starter", planWith(samples.crop)),
      "the planner paints grass on a crop",
    ).toBe(false);
  });
});
