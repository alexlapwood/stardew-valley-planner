import { drawCallsOf } from "../__mocks__/testSprites";
import { buildings } from "../data/game/buildings.json";
import { getBuildingLayerDraws } from "./buildingLayers";
import { createSpriteList } from "./sprites";

const buildingsImage = document.createElement("canvas");

// The farmhouse mailbox: Data/Buildings gives it a SortTileOffset of 0, so
// the game sorts it 1 pixel of the world past the bottom of the 5 rows of the
// farmhouse (SV › Building.draw).
const mailbox: IBuildingLayer = {
  offset: { x: 146, y: 48 },
  sortY: 80.25,
  sprite: [160, 1168, 16, 32],
};

const spot: IFarmSpot = { height: 5, width: 9, x: 59, y: 12 };

const tall = {
  base: spot,
  drawn: { height: 144, width: 160, x: 59 * 16 - 16, y: 12 * 16 - 62 },
};

function drawLayers(layers: IBuildingLayer[], season = "spring") {
  const { list, target } = createSpriteList("plan");
  const draws = getBuildingLayerDraws(target, buildingsImage, layers, {
    season,
    spot,
    tall,
  });

  draws.forEach(({ draw }) => {
    draw();
  });

  return { calls: drawCallsOf(list).map(([, ...args]) => args), draws };
}

describe("getBuildingLayerDraws", () => {
  it("has the mailbox of the farmhouse in buildings.json, from the game", () => {
    expect(buildings.farmhouse.sprite.layers).toEqual([mailbox]);
  });

  it("draws the layer at its offset from the top-left of the spot", () => {
    expect(drawLayers([mailbox]).calls).toEqual([
      [160, 1168, 16, 32, 59 * 16 + 146, 12 * 16 + 48, 16, 32],
    ]);
  });

  it("draws the sprite of the season, and the spring sprite in a season with none", () => {
    const winter: TSpriteRect = [176, 1168, 16, 32];
    const seasonal = { ...mailbox, seasons: { winter } };

    expect(drawLayers([seasonal], "winter").calls[0].slice(0, 4)).toEqual(
      winter,
    );
    expect(drawLayers([seasonal], "fall").calls[0].slice(0, 4)).toEqual(
      mailbox.sprite,
    );
  });

  it("sorts the layer at its own depth, just past the bottom line of row 16, and fades it with its building", () => {
    expect(
      drawLayers([mailbox]).draws.map(({ depth, layer, tall: drawTall }) => ({
        depth,
        drawTall,
        layer,
      })),
    ).toEqual([{ depth: 17 * 16 + 0.25, drawTall: tall, layer: "building" }]);
  });

  it("draws nothing with no layers", () => {
    expect(drawLayers([]).draws).toEqual([]);
  });
});
