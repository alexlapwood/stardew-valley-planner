import { drawCallsOf } from "../__mocks__/testSprites";
import { items } from "../data/game/items.json";
import { getNextCurseStart, getUpdateTime } from "./mannequinCurse";
import { type IItemMotion, renderEquipmentToContext } from "./renderEquipment";
import { createSpriteList, emptySprite, solidPixel } from "./sprites";

const itemsImage = {} as CanvasImageSource;

// Each draw has whether it is from the items image, the source rect, the
// canvas rect and the alpha.
function drawsOf(
  installed: IInstalledEquipment,
  date = 0,
  motion: IItemMotion = {},
) {
  const { list, target } = createSpriteList("plan");

  renderEquipmentToContext(target, itemsImage, installed, {
    ...motion,
    date,
  });

  const sprites = list.sprites.filter((sprite) => sprite !== emptySprite);

  return drawCallsOf(sprites).map(([image, ...args], index) => [
    image === itemsImage,
    ...args,
    sprites[index]?.alpha ?? 1,
  ]);
}

const callsOf = (installed: IInstalledEquipment, date = 0) =>
  drawsOf(installed, date).map((draw) => draw.slice(1, -1));

function thing(
  equipmentId: string,
  skin: string,
  more: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId,
    skin,
    type: "equipment",
    x: 10,
    y: 20,
    ...more,
  };
}

// The top-left pixel of the tile at 10, 20 is 160, 320, and a sprite has its
// bottom on the bottom of the tile.
const onTile = ([sx, sy, width, height]: TSpriteRect) => [
  sx,
  sy,
  width,
  height,
  160 + (16 - width) / 2,
  336 - height,
  width,
  height,
];

describe("renderEquipmentToContext", () => {
  const mannequin = items.mannequin_f.skins.mannequin_f;

  it.each([1, 2, 3])(
    "draws a mannequin in turn %s with the look of that turn",
    (turn) => {
      const look = mannequin?.turns?.[turn]?.sprite ?? [0, 0, 0, 0];

      expect(look).not.toEqual(mannequin?.sprite);
      expect(callsOf(thing("mannequin_f", "mannequin_f", { turn }))).toEqual([
        onTile(look),
      ]);
    },
  );

  it.each([
    ["no turn", {}],
    ["a turn that it does not have", { turn: 4 }],
  ])("draws the front of a mannequin with %s", (_, more) => {
    expect(callsOf(thing("mannequin_f", "mannequin_f", more))).toEqual([
      onTile(mannequin?.sprite ?? [0, 0, 0, 0]),
    ]);
  });

  it("still draws the season look of a seasonal item and the look with text of a Text Sign", () => {
    const summer = 28;
    const plant = items.seasonal_plant.skins.seasonal_plant_184;
    const textSign = items.sign.skins.text_sign;

    expect(
      callsOf(thing("seasonal_plant", "seasonal_plant_184"), summer),
    ).toEqual([onTile(plant?.spritesBySeason?.summer ?? [0, 0, 0, 0])]);
    expect(callsOf(thing("sign", "text_sign", { text: "Melons" }))).toEqual([
      onTile(textSign?.textSprite ?? [0, 0, 0, 0]),
    ]);
  });
});

const look = (equipmentId: string) =>
  items[equipmentId].skins[equipmentId]?.sprite ?? [0, 0, 0, 0];

describe("a cursed mannequin", () => {
  const eyesTime = getUpdateTime(getNextCurseStart({ x: 10, y: 20 }, 0));

  it("draws its eyes over its look, still, while they show (SV › Objects.Mannequin.draw)", () => {
    const [ex, ey] =
      items.cursed_mannequin_m.skins.cursed_mannequin_m?.curse?.eyeFrames[
        Math.floor(eyesTime / 60) % 27
      ] ?? [];

    expect(callsOf(thing("cursed_mannequin_m", "cursed_mannequin_m"))).toEqual([
      onTile(look("cursed_mannequin_m")),
    ]);
    expect(
      drawsOf(thing("cursed_mannequin_m", "cursed_mannequin_m"), 0, {
        time: eyesTime,
      }).map((draw) => draw.slice(1, -1)),
    ).toEqual([
      onTile(look("cursed_mannequin_m")),
      [ex, ey, 5, 3, 165, 310, 5, 3],
    ]);
  });

  it("keeps a mannequin that is not cursed on its tile, with no eyes, at the time when a cursed one shows its eyes", () => {
    expect(
      drawsOf(thing("mannequin_m", "mannequin_m"), 0, { time: eyesTime }).map(
        (draw) => draw.slice(1, -1),
      ),
    ).toEqual([onTile(look("mannequin_m"))]);
  });
});

describe("a torch on the ground", () => {
  it.each(["torch", "spirit_torch"])(
    "draws the bottom half of the sprite of the %s, 8 pixels down, and a moving flame at 0.75 alpha, not its sprite (SV › Torch.draw)",
    (equipmentId) => {
      const look = items[equipmentId].skins[equipmentId]?.torch;
      const frameAt = (time: number) => look?.flame.frames[time / 100] ?? [];

      expect(look?.stick).not.toEqual(
        items[equipmentId].skins[equipmentId]?.sprite,
      );
      expect(
        drawsOf(thing(equipmentId, equipmentId), 0, { time: 200 }),
      ).toEqual([
        [true, ...(look?.stick ?? []), 160, 328, 16, 8, 1],
        [true, ...frameAt(200), 166, 322, 6, 6, 0.75],
      ]);
      expect(drawsOf(thing(equipmentId, equipmentId))[1]?.slice(1, 5)).toEqual(
        frameAt(0),
      );
    },
  );
});

const pot = (x: number) => thing("crab_pot", "crab_pot", { x });

describe("a crab pot on water", () => {
  const sprite = items.crab_pot.skins.crab_pot?.sprite ?? [0, 0, 0, 0];
  const tint: TRgba = [120, 200, 255, 127];
  const farm: IFarmWater = {
    crabPotOffsets: [{ offset: [0, -10.5], x: 0, y: 20 }],
    hidden: [{ x: 1, y: 20 }],
    tints: { fall: tint, spring: tint, summer: tint, winter: tint },
  };
  const water = { farm, image: document.createElement("canvas"), tint };

  // The pot in column 0 bobs 8 world pixels at time 0, which is 2 pixels, and
  // the pot in column 1 bobs 15.

  it("draws the pot by the shore, with the bob of the time, and the water strip over its bottom, times the tint (SV › CrabPot.draw)", () => {
    const { list, target } = createSpriteList("plan");

    renderEquipmentToContext(target, itemsImage, pot(0), {
      date: 0,
      time: 0,
      water,
    });

    expect(drawsOf(pot(0), 0, { time: 0, water })).toEqual([
      [true, ...sprite, 0, 312, 16, 16, 1],
      [false, 0, 12, 14, 4, 1, 322, 14, 4, 127 / 255],
      [false, 0, 16, 14, 2, 1, 326, 14, 2, 127 / 255],
    ]);
    expect(
      list.sprites
        .slice(1)
        .map(({ colour, image }) => [image === water.image, colour]),
    ).toEqual([
      [true, [120, 200, 255]],
      [true, [120, 200, 255]],
    ]);
  });

  it("fills the strip with the grey of the game on water that the map does not draw", () => {
    const { list, target } = createSpriteList("plan");

    renderEquipmentToContext(target, itemsImage, pot(1), {
      date: 0,
      time: 0,
      water,
    });

    const sprites = list.sprites.filter((sprite) => sprite !== emptySprite);
    const fills = sprites.filter(({ image }) => image === solidPixel);
    const { alpha, ...fill } = fills[0] ?? emptySprite;

    expect(sprites).toHaveLength(2);
    expect(fills).toHaveLength(1);
    expect(alpha).toBeCloseTo(0.42, 2);
    expect(fill).toEqual({
      colour: [75, 126, 160],
      height: 8,
      image: solidPixel,
      source: [0, 0, 1, 1],
      width: 14,
      x: 17,
      y: 332,
    });
  });

  it("draws a still pot on its tile with no farm water", () => {
    expect(callsOf(pot(10))).toEqual([onTile(sprite)]);
  });
});
