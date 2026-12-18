import {
  coop,
  cursorOn,
  drawPlanSprites,
  highlightOf,
  isImageOf,
  rectKey,
} from "../../__helpers__/farmCanvas";
import { buildings as buildingData } from "../../data/game/buildings.json";
import { robin } from "../../data/game/robin.json";
import { atlasUrls } from "../../helpers/atlas";
import {
  getHouseBuild,
  getNewBuildingBuild,
  getUpgradeBuild,
  type IBuild,
  type IBuildAnimation,
} from "../../helpers/buildAnimation";
import type { IRegion } from "./Farm.region";

const upgradePieceNames = new Map<string, string>([
  [rectKey(buildingData.coop.sprite.sprite), "coop"],
  [rectKey(buildingData.big_coop.sprite.sprite), "big coop"],
  [rectKey(buildingData.deluxe_coop.sprite.sprite), "deluxe coop"],
  [rectKey(buildingData.coop.upgradeSign?.sprite ?? []), "sign"],
]);

interface IAnimationOptions {
  buildAnimations?: IBuildAnimation[];
  buildTime?: number;
}

function animate(
  build: IBuild | undefined,
  date: number,
  start = 0,
): IBuildAnimation {
  if (build === undefined) {
    throw new Error("The test builds nothing to animate");
  }

  return { ...build, date, start };
}

// A highlight has only its colour.
function drawUpgrade(
  buildings: IPlannedBuilding[],
  date: number,
  {
    buildAnimations,
    buildTime,
    highlightedRegion,
    selectedItem,
  }: IAnimationOptions & {
    highlightedRegion?: IRegion;
    selectedItem?: ISelectedItem;
  } = {},
) {
  return drawPlanSprites({
    buildAnimations,
    buildings,
    buildTime,
    date,
    highlightedRegion,
    selectedItem,
    time: 0,
  }).flatMap(({ alpha, args, image }) => {
    const highlight = highlightOf(image);
    const [, , , , dx, dy] = args;

    if (highlight !== undefined) {
      return [`${highlight} tile`];
    }

    const name = isImageOf(image, atlasUrls.buildings)
      ? upgradePieceNames.get(rectKey(args))
      : isImageOf(image, atlasUrls.robin)
        ? "robin"
        : undefined;

    return name === undefined ? [] : [`${name} at ${dx},${dy} alpha ${alpha}`];
  });
}

const upgradingCoop = coop({
  upgrades: [{ buildingId: "big_coop", datePlaced: 6 }],
});

describe("drawPlan with building upgrades", () => {
  it("draws the new tier from the date of the upgrade, with no sign", () => {
    expect([5, 6, 8].map((date) => drawUpgrade([upgradingCoop], date))).toEqual(
      [
        ["coop at 16,-48 alpha 1"],
        ["big coop at 16,-48 alpha 1"],
        ["big coop at 16,-48 alpha 1"],
      ],
    );
  });

  // The sign is at UpgradeSignTile (2, 2) of the coop, 18 px up, so at 16 +
  // 32, 16 + 32 - 18 (SV › Building.getUpgradeSignLocation).
  it("draws the old tier with the upgrade sign and no Robin while the animation of an upgrade plays", () => {
    const animation = animate(getUpgradeBuild(coop(), upgradingCoop, 6), 6);
    const options = { buildAnimations: [animation] };

    expect(
      drawUpgrade([upgradingCoop], 6, { ...options, buildTime: 749 }),
    ).toEqual(["coop at 16,-48 alpha 1", "sign at 48,30 alpha 1"]);
    expect(
      drawUpgrade([upgradingCoop], 6, { ...options, buildTime: 750 }),
    ).toEqual(["big coop at 16,-48 alpha 1"]);
  });

  it("fades the sign with the building", () => {
    const animation = animate(getUpgradeBuild(coop(), upgradingCoop, 6), 6);

    expect(
      drawUpgrade([upgradingCoop], 6, {
        buildAnimations: [animation],
        highlightedRegion: cursorOn(3, 0),
      }),
    ).toEqual(["coop at 16,-48 alpha 0.4", "sign at 48,30 alpha 0.4"]);
  });

  it("shows the new tier and green tiles on a building that can take the selected upgrade", () => {
    const draws = drawUpgrade([coop()], 6, {
      highlightedRegion: cursorOn(3, 2),
      selectedItem: { id: "big_coop", type: "building" },
    });

    expect(draws).toContain("big coop at 16,-48 alpha 1");
    expect(draws.filter((draw) => draw === "green tile")).toHaveLength(6 * 3);
    expect(draws).not.toContain("red tile");
  });

  it("shows red tiles and keeps the look on a building that has the tier already", () => {
    const draws = drawUpgrade([upgradingCoop], 7, {
      highlightedRegion: cursorOn(3, 2),
      selectedItem: { id: "big_coop", type: "building" },
    });

    expect(draws.filter((draw) => draw === "red tile")).toHaveLength(6 * 3);
    expect(draws).not.toContain("green tile");
    expect(draws).toContain("big coop at 16,-48 alpha 1");
  });

  it("previews the selected tier at the cursor on empty ground", () => {
    expect(
      drawUpgrade([], 6, {
        highlightedRegion: cursorOn(1, 1),
        selectedItem: { id: "deluxe_coop", type: "building" },
      }),
    ).toContain("deluxe coop at 16,-48 alpha 1");
  });
});

function getSitePieceNames(site: IBuildingSite | undefined) {
  if (site === undefined) {
    throw new Error("The coop in buildings.json has no building site");
  }

  return new Map<string, string>([
    ...site.frame.map(({ sprite }, index): [string, string] => [
      rectKey(sprite),
      `frame ${index}`,
    ]),
    [rectKey(site.lastDayFloor.sprite), "floor"],
    [rectKey(site.prop.sprite), "prop"],
    [rectKey(site.prop.lastDaySprite), "last-day prop"],
    ...(buildingData.coop.shadowPieces ?? []).map(
      ({ sprite }): [string, string] => [rectKey(sprite), "coop shadow"],
    ),
    [rectKey(buildingData.coop.sprite.sprite), "coop"],
  ]);
}

const sitePieceNames = getSitePieceNames(buildingData.coop.site);

const robinPieceNames = new Map<string, string>([
  [rectKey(robin.shadow.sprite), "robin shadow"],
  ...Object.entries(robin.frames).flatMap(([frame, robinFrame]) =>
    robinFrame === undefined
      ? []
      : [
          [rectKey(robinFrame.sprite), `robin ${frame} spring`] as const,
          [
            rectKey(robinFrame.seasons?.winter ?? []),
            `robin ${frame} winter`,
          ] as const,
        ],
  ),
]);

// The fixed buildings of the test map use the same shadow pieces, and they are
// all out of this area.
const coopArea = { bottom: 8 * 16, right: 8 * 16 };

function drawSite(
  buildings: IPlannedBuilding[],
  date: number,
  { buildAnimations, buildTime }: IAnimationOptions = {},
  withPositions = false,
) {
  return drawPlanSprites({
    buildAnimations,
    buildings,
    buildTime,
    date,
    time: 0,
  }).flatMap(({ args, image }) => {
    const [, , , , dx, dy] = args;

    if (dx >= coopArea.right || dy >= coopArea.bottom) {
      return [];
    }

    const name = isImageOf(image, atlasUrls.robin)
      ? robinPieceNames.get(rectKey(args))
      : isImageOf(image, atlasUrls.buildings)
        ? sitePieceNames.get(rectKey(args))
        : undefined;

    if (name === undefined) {
      return [];
    }

    return [withPositions ? `${name} at ${dx},${dy}` : name];
  });
}

describe("drawPlan with the build animation of a new building", () => {
  const newCoop = coop();
  const building = animate(getNewBuildingBuild(newCoop), 2);
  const drawAt = (buildTime: number, withPositions = false) =>
    drawSite(
      [newCoop],
      2,
      { buildAnimations: [building], buildTime },
      withPositions,
    );

  it("draws the building and its shadow, and no site, with no animation", () => {
    expect(new Set(drawSite([newCoop], 2))).toEqual(
      new Set(["coop shadow", "coop"]),
    );
  });

  it("draws the frame, the prop and Robin with her shadow in the first swing, with no building and no shadow, in the game's depth order", () => {
    expect(drawAt(0)).toEqual([
      "frame 0",
      "frame 1",
      "robin shadow",
      "robin 24 spring",
      "prop",
      "frame 2",
      "frame 3",
    ]);
  });

  it("draws the floor under all the sprites and the wider prop in the second swing", () => {
    expect(drawAt(750)).toEqual([
      "floor",
      "frame 0",
      "frame 1",
      "robin shadow",
      "robin 24 spring",
      "last-day prop",
      "frame 2",
      "frame 3",
    ]);
  });

  it("draws the building and its shadow, and no site, after the last swing", () => {
    expect(new Set(drawAt(1500))).toEqual(new Set(["coop shadow", "coop"]));
  });

  // The footprint starts at pixel 16,16. Robin stands on tile (3, 1) of the
  // coop, 4 px right and 8 px up from its middle, at 16 + 60, 16 + 16
  // (SV › NPC.updateConstructionAnimation).
  it("puts each piece at its offset from the top-left of the footprint", () => {
    expect(drawAt(750, true)).toEqual([
      "floor at 16,20",
      "frame 0 at 16,16",
      "frame 1 at 16,32",
      "robin shadow at 70,32",
      "robin 24 spring at 68,4",
      "last-day prop at 60,-4",
      "frame 2 at 16,48",
      "frame 3 at 64,48",
    ]);
  });

  it("draws Robin's winter sprite when the date on view is in winter", () => {
    const winterCoop = coop({ datePlaced: 86 });

    expect(
      drawSite([winterCoop], 86, {
        buildAnimations: [animate(getNewBuildingBuild(winterCoop), 86)],
        buildTime: 0,
      }),
    ).toContain("robin 24 winter");
  });

  it("swings Robin's hammer with the build time, from frame 24 with no long pause", () => {
    const robinFrames = [0, 74, 75, 150, 449, 450, 750].map(
      (buildTime) =>
        drawAt(buildTime).find((name) => /^robin \d/u.test(name)) ?? "",
    );

    expect(robinFrames).toEqual([
      "robin 24 spring",
      "robin 24 spring",
      "robin 25 spring",
      "robin 26 spring",
      "robin 26 spring",
      "robin 27 spring",
      "robin 24 spring",
    ]);
  });

  it("draws the building as it is when the animation is for another date or for a building that is not on the plan", () => {
    const options = { buildAnimations: [building], buildTime: 0 };

    expect(new Set(drawSite([newCoop], 3, options))).toEqual(
      new Set(["coop shadow", "coop"]),
    );
    expect(new Set(drawSite([coop()], 2, options))).toEqual(
      new Set(["coop shadow", "coop"]),
    );
  });

  it("plays the site and then each upgrade of a chain on grass", () => {
    const chain = coop({
      upgrades: [
        { buildingId: "big_coop", datePlaced: 2 },
        { buildingId: "deluxe_coop", datePlaced: 2 },
      ],
    });
    const options = {
      buildAnimations: [animate(getNewBuildingBuild(chain), 2)],
    };

    expect(
      [0, 750, 1500, 2250, 3000].map((buildTime) =>
        drawUpgrade([chain], 2, { ...options, buildTime }),
      ),
    ).toEqual([
      ["robin at 70,32 alpha 1", "robin at 68,4 alpha 1"],
      ["robin at 70,32 alpha 1", "robin at 68,4 alpha 1"],
      ["coop at 16,-48 alpha 1", "sign at 48,30 alpha 1"],
      ["big coop at 16,-48 alpha 1", "sign at 48,30 alpha 1"],
      ["deluxe coop at 16,-48 alpha 1"],
    ]);
  });
});

const lookRect = (building: IBuilding, lookKey: string) =>
  rectKey(building.looks?.[lookKey]?.sprite.sprite ?? []);

const fixedPieceNames = new Map<string, string>([
  [lookRect(buildingData.farmhouse, "upgrade_0"), "house 0"],
  [lookRect(buildingData.farmhouse, "upgrade_1"), "house 1"],
  [lookRect(buildingData.farmhouse, "upgrade_2"), "house 2"],
  [lookRect(buildingData.greenhouse, "broken"), "broken greenhouse"],
  [lookRect(buildingData.greenhouse, "repaired"), "repaired greenhouse"],
  [rectKey(buildingData.coop.upgradeSign?.sprite ?? []), "sign"],
]);

function drawFixed(
  houseUpgrades: IPlannedHouseUpgrade[],
  date: number,
  greenhouseRepair?: IPlannedRepair,
  { buildAnimations, buildTime }: IAnimationOptions = {},
) {
  return drawPlanSprites({
    buildAnimations,
    buildTime,
    date,
    greenhouseRepair,
    houseUpgrades,
    time: 0,
  }).flatMap(({ args, image }) => {
    if (!(image instanceof HTMLImageElement)) {
      return [];
    }

    const [, , , , dx, dy] = args;
    const name = isImageOf(image, atlasUrls.robin)
      ? robinPieceNames.get(rectKey(args))
      : fixedPieceNames.get(rectKey(args));

    return name === undefined ? [] : [`${name} at ${dx},${dy}`];
  });
}

const names = (draws: string[]) => draws.map((draw) => draw.split(" at ")[0]);

// The farmhouse of the test scene is at 0, 8, so its sprite is at -16, 128 -
// 62 = 66.
describe("drawPlan with house upgrades", () => {
  const kitchen = { datePlaced: 2, level: 1 };

  it("draws the new look from the date of the upgrade, with no sign and no Robin", () => {
    expect(
      [1, 2, 5].map((date) =>
        names(drawFixed([kitchen], date)).filter(
          (name) =>
            name.startsWith("house") ||
            name === "sign" ||
            name.startsWith("robin"),
        ),
      ),
    ).toEqual([["house 0"], ["house 1"], ["house 1"]]);
    expect(drawFixed([kitchen], 2)).toContain("house 1 at -16,66");
  });

  it("draws level 3 with the look of level 2", () => {
    const upgrades = [
      kitchen,
      { datePlaced: 5, level: 2 },
      { datePlaced: 9, level: 3 },
    ];

    expect(names(drawFixed(upgrades, 12))).toContain("house 2");
    expect(names(drawFixed(upgrades, 8))).toContain("house 2");
  });

  // Robin stands on house tile (9, 2), at the middle of the tile: 152, 128 +
  // 40 (SV › NPC.updateConstructionAnimation, Farm.GetMainFarmHouseEntry).
  it("draws the old house with Robin east of its wall, under the house sprite, while the animation plays", () => {
    const upgrades = [kitchen];
    const animation = animate(getHouseBuild([], upgrades, 2), 2);

    expect(
      drawFixed(upgrades, 2, undefined, {
        buildAnimations: [animation],
        buildTime: 0,
      }),
    ).toEqual([
      "robin shadow at 146,168",
      "robin 24 spring at 144,140",
      "house 0 at -16,66",
      "broken greenhouse at 160,96",
    ]);
  });

  it("draws each level of a chain with Robin for 1 swing, and then the new look", () => {
    const upgrades = [
      { datePlaced: 2, level: 1 },
      { datePlaced: 2, level: 2 },
    ];
    const options = {
      buildAnimations: [animate(getHouseBuild([], upgrades, 2), 2)],
    };

    expect(
      [0, 750, 1500].map((buildTime) =>
        names(drawFixed(upgrades, 2, undefined, { ...options, buildTime })),
      ),
    ).toEqual([
      ["robin shadow", "robin 24 spring", "house 0", "broken greenhouse"],
      ["robin shadow", "robin 24 spring", "house 1", "broken greenhouse"],
      ["house 2", "broken greenhouse"],
    ]);
  });

  it("draws Robin's winter sprite when the date on view is in winter", () => {
    const winterKitchen = [{ datePlaced: 86, level: 1 }];

    expect(
      names(
        drawFixed(winterKitchen, 86, undefined, {
          buildAnimations: [animate(getHouseBuild([], winterKitchen, 86), 86)],
          buildTime: 0,
        }),
      ),
    ).toContain("robin 24 winter");
  });

  it("draws the house as it is when the house upgrades of the animation are not on the plan", () => {
    const animation = animate(getHouseBuild([], [kitchen], 2), 2);

    expect(
      names(
        drawFixed([{ ...kitchen }], 2, undefined, {
          buildAnimations: [animation],
          buildTime: 0,
        }),
      ),
    ).toEqual(["house 1", "broken greenhouse"]);
  });
});

describe("drawPlan with the greenhouse repair", () => {
  it("draws the greenhouse repaired from the repair date, at once", () => {
    const repair = { datePlaced: 4 };

    expect(
      [3, 4, 5, 30].map((date) =>
        names(drawFixed([], date, repair)).filter((name) =>
          name.endsWith("greenhouse"),
        ),
      ),
    ).toEqual([
      ["broken greenhouse"],
      ["repaired greenhouse"],
      ["repaired greenhouse"],
      ["repaired greenhouse"],
    ]);
  });
});
