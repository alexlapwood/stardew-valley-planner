import { drawCallsOf } from "../__mocks__/testSprites";
import { eraseRed } from "./silhouette";
import {
  createSpriteList,
  emptySprite,
  type ISprite,
  type ISpriteTarget,
  solidPixel,
  type TSpriteClock,
  tickSprites,
  withRecolour,
} from "./sprites";

const image = document.createElement("canvas");
const frameMs = 100;

const spriteAt = (x: number, fields: Partial<ISprite> = {}): ISprite => ({
  height: 16,
  image,
  source: [0, 0, 16, 16],
  width: 16,
  x,
  y: 0,
  ...fields,
});

const frameOf = (time: number | undefined, interval = frameMs) =>
  Math.floor((time ?? 0) / interval) % 4;

// 1 sprite, with the frame of the time.
const flame =
  (target: ISpriteTarget, x: number, interval = frameMs) =>
  (time: number | undefined) => {
    target.add(
      spriteAt(x, { source: [frameOf(time, interval) * 16, 0, 16, 16] }),
    );
  };

// The eyes show only from 100 ms to 200 ms.
const eyes = (target: ISpriteTarget) => (time: number | undefined) => {
  if (time !== undefined && time >= 100 && time < 200) {
    target.add(spriteAt(48));
  }
};

const framesOf = (sprites: readonly ISprite[]) =>
  sprites.map((sprite) =>
    sprite === emptySprite ? "empty" : sprite.source[0] / 16,
  );

// A still sprite, a flame, a still sprite and a slower flame.
function buildScene(time: number | undefined, clock: TSpriteClock = "plan") {
  const { list, target } = createSpriteList(clock);

  target.add(spriteAt(0));
  target.moving(flame(target, 16), time);
  target.add(spriteAt(32));
  target.moving(flame(target, 48, 3 * frameMs), time);

  return list;
}

describe("createSpriteList", () => {
  it("keeps the sprites in the order of the draws", () => {
    const { list, target } = createSpriteList("plan");
    const sprites = [spriteAt(32), spriteAt(0), spriteAt(16)];

    sprites.forEach((sprite) => {
      target.add(sprite);
    });

    expect(list.sprites).toEqual(sprites);
    expect(list.moving).toEqual([]);
  });

  it("multiplies the alpha of each withAlpha into the sprites, also inside another withAlpha, and gives it back after", () => {
    const { list, target } = createSpriteList("plan");

    target.withAlpha(0.5, () => {
      target.add(spriteAt(0));
      target.withAlpha(0.5, () => {
        target.add(spriteAt(16, { alpha: 0.8 }));
      });
      target.add(spriteAt(32));
    });
    target.add(spriteAt(48));

    expect(list.sprites.map(({ alpha }) => alpha)).toEqual([
      0.5,
      0.2,
      0.5,
      undefined,
    ]);
  });

  it("gives the alpha back also when a draw throws", () => {
    const { list, target } = createSpriteList("plan");

    expect(() => {
      target.withAlpha(0.5, () => {
        throw new Error("draw");
      });
    }).toThrow("draw");

    target.add(spriteAt(0));

    expect(list.sprites[0]?.alpha).toBeUndefined();
  });

  it("draws a moving thing with no time 1 time, as a still frame, and records no part", () => {
    const list = buildScene(undefined);

    expect(framesOf(list.sprites)).toEqual([0, 0, 0, 0]);
    expect(list.moving).toEqual([]);
  });

  it("records a part at the place of the sprites that it adds, on the clock of the list", () => {
    const list = buildScene(0, "map");

    expect(list.moving).toMatchObject([
      { clock: "map", count: 1, start: 1 },
      { clock: "map", count: 1, start: 3 },
    ]);
  });

  it("fills a reserve with empty sprites, so that a part can add more sprites later", () => {
    const { list, target } = createSpriteList("plan");

    target.moving(eyes(target), 0, 2);
    target.add(spriteAt(0));

    expect(list.moving).toMatchObject([{ count: 2, start: 0 }]);
    expect(list.sprites.slice(0, 2)).toEqual([emptySprite, emptySprite]);
    expect(drawCallsOf(list)).toHaveLength(1);
  });

  it("records no part for a moving draw in a part, because the part draws it again", () => {
    const { list, target } = createSpriteList("plan");

    target.moving((time) => {
      target.add(spriteAt(0));
      target.moving(flame(target, 16), time);
    }, 0);

    expect(list.moving).toMatchObject([{ count: 2, start: 0 }]);
  });
});

describe("tickSprites", () => {
  it("draws each part again at the new time, in its own place, and keeps the sprites around it", () => {
    const list = buildScene(0);

    expect(tickSprites(list, 300)).toEqual([list.moving[0], list.moving[1]]);
    expect(framesOf(list.sprites)).toEqual([0, 3, 0, 1]);
  });

  it("gives only the parts whose sprites changed", () => {
    const list = buildScene(0);

    expect(tickSprites(list, 100)).toEqual([list.moving[0]]);
    expect(tickSprites(list, 150)).toEqual([]);
  });

  it("gives the same sprites as a new build at the time of the tick", () => {
    const list = buildScene(0);

    [100, 250, 300, 990].forEach((time) => {
      tickSprites(list, time);

      expect(list.sprites).toEqual(buildScene(time).sprites);
    });
  });

  it("fills the slots that a part does not use at the new time with empty sprites", () => {
    const { list, target } = createSpriteList("plan");

    target.moving(eyes(target), 0, 1);
    target.add(spriteAt(0));

    expect(tickSprites(list, 100)).toHaveLength(1);
    expect(drawCallsOf(list)).toHaveLength(2);
    expect(tickSprites(list, 200)).toHaveLength(1);
    expect(list.sprites[0]).toBe(emptySprite);
    expect(tickSprites(list, 300)).toEqual([]);
  });

  it("keeps the alpha of the place of a part for each tick", () => {
    const { list, target } = createSpriteList("plan");

    target.withAlpha(0.4, () => {
      target.moving(flame(target, 0), 0);
    });
    tickSprites(list, 100);

    expect(list.sprites[0]).toMatchObject({
      alpha: 0.4,
      source: [16, 0, 16, 16],
    });
  });

  it("draws a moving draw in a part again with the part", () => {
    const { list, target } = createSpriteList("plan");

    target.moving((time) => {
      target.moving(flame(target, 16), time);
    }, 0);
    tickSprites(list, 200);

    expect(framesOf(list.sprites)).toEqual([2]);
    expect(list.moving).toHaveLength(1);
  });

  it("asks for a rebuild when a part adds more sprites than its count", () => {
    const { list, target } = createSpriteList("plan");

    target.moving(eyes(target), 0);

    expect(list.moving).toMatchObject([{ count: 0 }]);
    expect(tickSprites(list, 100)).toBe("rebuild");
  });

  it("ticks only a list from createSpriteList", () => {
    expect(() =>
      tickSprites({ moving: [], sprites: [spriteAt(0)] }, 100),
    ).toThrow("createSpriteList");
  });

  it("gives a part whose key colours change, as the sleeves of a prismatic shirt do", () => {
    const { list, target } = createSpriteList("plan");
    const mask = { image, x: 0, y: 0 };
    const keyed = (time: number | undefined) => {
      target.add(
        spriteAt(0, {
          recolour: {
            colours: [[frameOf(time), 0, 0, 255]],
            mask,
            mode: "keys",
          },
        }),
      );
    };

    target.moving(keyed, 0);

    expect(tickSprites(list, 50)).toEqual([]);
    expect(tickSprites(list, 100)).toHaveLength(1);
    expect(list.sprites[0].recolour).toMatchObject({
      colours: [[1, 0, 0, 255]],
    });
  });
});

describe("withRecolour", () => {
  it("gives each sprite of the draw the recolour, but not a solid fill, also in a tick", () => {
    const { list, target } = createSpriteList("plan");
    const red = withRecolour(target, eraseRed);

    red.add(spriteAt(0));
    red.add({ ...spriteAt(16), image: solidPixel });
    red.moving(flame(red, 32), 0);
    tickSprites(list, 100);

    expect(list.sprites.map(({ recolour }) => recolour)).toEqual([
      eraseRed,
      undefined,
      eraseRed,
    ]);
    expect(framesOf(list.sprites.slice(2))).toEqual([1]);
  });
});
