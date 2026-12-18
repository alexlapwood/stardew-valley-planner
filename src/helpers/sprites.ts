import type { TRgb } from "./prismaticColour";

export const solidPixel = Symbol("solid pixel");

export type TSpriteImage = CanvasImageSource | typeof solidPixel;

// A mask lines up with the source of its sprite, pixel for pixel: x and y are
// the pixel of the mask image under the top-left pixel of the source.
export interface ISpriteMask {
  image: CanvasImageSource;
  x: number;
  y: number;
}

// solid: the colour over each pixel, at the alpha of the pixel. The alpha of
// the colour is how much of it shows.
// keys: a mask pixel of key k takes colours[k] with its alpha, as the game's
// key swap does (keyMasks).
// paint: a mask pixel of pure red, green or blue takes paints[0], [1] or [2],
// as the game's building paint does.
export type TRecolour =
  | { colour: TRgba; mode: "solid" }
  | { colours: readonly TRgba[]; mask: ISpriteMask; mode: "keys" }
  | {
      mask: ISpriteMask;
      mode: "paint";
      paints: readonly (IPaintColor | undefined)[];
    };

// x, y, width and height are the place on the farm, in game pixels. rotation
// is in radians about the middle of the place, and timeOffset is in ms. The
// shader multiplies the pixels by colour, unless the sprite has a recolour.
export interface ISprite {
  alpha?: number;
  colour?: TRgb;
  flipX?: true;
  height: number;
  image: TSpriteImage;
  recolour?: TRecolour;
  rotation?: number;
  source: TSpriteRect;
  timeOffset?: number;
  width: number;
  x: number;
  y: number;
}

// The slots of a moving part that a tick does not use get this sprite, so the
// sprites after the part keep their index.
export const emptySprite: ISprite = {
  height: 0,
  image: solidPixel,
  source: [0, 0, 0, 0],
  width: 0,
  x: 0,
  y: 0,
};

export type TSpriteClock = "map" | "plan";

export interface IMovingPart {
  clock: TSpriteClock;
  count: number;
  draw: (time: number | undefined) => void;
  start: number;
}

export interface ISpriteList {
  readonly moving: readonly IMovingPart[];
  readonly sprites: readonly ISprite[];
}

export interface ISpriteTarget {
  add(sprite: ISprite): void;
  moving(
    draw: (time: number | undefined) => void,
    time: number | undefined,
    reserve?: number,
  ): void;
  withAlpha(alpha: number, draw: () => void): void;
}

type TTickResult = readonly IMovingPart[] | "rebuild";

interface ITick {
  changed: boolean;
  end: number;
  next: number;
  overflow: boolean;
}

const tickers = new WeakMap<ISpriteList, (time: number) => TTickResult>();

const sameValues = (a?: readonly number[], b?: readonly number[]) =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.length === b.length &&
    a.every((value, index) => value === b[index]));

const maskOf = (recolour: TRecolour) =>
  recolour.mode === "solid" ? undefined : recolour.mask;

const recolourValues = (recolour: TRecolour) =>
  JSON.stringify(recolour, (key, value: unknown) =>
    key === "image" ? undefined : value,
  );

function sameRecolour(a?: TRecolour, b?: TRecolour) {
  return (
    a === b ||
    (a !== undefined &&
      b !== undefined &&
      maskOf(a)?.image === maskOf(b)?.image &&
      recolourValues(a) === recolourValues(b))
  );
}

function sameSprite(a: ISprite, b: ISprite) {
  return (
    a === b ||
    (a.image === b.image &&
      a.x === b.x &&
      a.y === b.y &&
      a.width === b.width &&
      a.height === b.height &&
      a.alpha === b.alpha &&
      a.flipX === b.flipX &&
      a.rotation === b.rotation &&
      a.timeOffset === b.timeOffset &&
      sameValues(a.source, b.source) &&
      sameValues(a.colour, b.colour) &&
      sameRecolour(a.recolour, b.recolour))
  );
}

// Each sprite that the draw adds gets the recolour, so a thing can show black
// or red with no change to its own draw. A solid fill has no pixels of its
// own to recolour.
export function withRecolour(
  target: ISpriteTarget,
  recolour: TRecolour,
): ISpriteTarget {
  return {
    add(sprite) {
      target.add(
        sprite.image === solidPixel ? sprite : { ...sprite, recolour },
      );
    },
    moving(draw, time, reserve) {
      target.moving(draw, time, reserve);
    },
    withAlpha(alpha, draw) {
      target.withAlpha(alpha, draw);
    },
  };
}

function withListAlpha(sprite: ISprite, alpha: number): ISprite {
  return alpha === 1
    ? sprite
    : { ...sprite, alpha: (sprite.alpha ?? 1) * alpha };
}

export function createSpriteList(clock: TSpriteClock) {
  const sprites: ISprite[] = [];
  const moving: IMovingPart[] = [];
  const partAlphas: number[] = [];
  const list: ISpriteList = { moving, sprites };
  let alpha = 1;
  let inPart = false;
  let tick: ITick | undefined;

  const target: ISpriteTarget = {
    add(sprite) {
      const placed = withListAlpha(sprite, alpha);

      if (tick === undefined) {
        sprites.push(placed);
      } else if (tick.next < tick.end) {
        if (!sameSprite(sprites[tick.next], placed)) {
          tick.changed = true;
        }

        sprites[tick.next] = placed;
        tick.next += 1;
      } else {
        tick.overflow = true;
      }
    },
    moving(draw, time, reserve = 0) {
      if (time === undefined || inPart) {
        draw(time);

        return;
      }

      const start = sprites.length;

      inPart = true;

      try {
        draw(time);
      } finally {
        inPart = false;
      }

      const count = Math.max(sprites.length - start, reserve);

      while (sprites.length < start + count) {
        sprites.push(emptySprite);
      }

      moving.push({ clock, count, draw, start });
      partAlphas.push(alpha);
    },
    withAlpha(multiplier, draw) {
      const outer = alpha;

      alpha *= multiplier;

      try {
        draw();
      } finally {
        alpha = outer;
      }
    },
  };

  function tickPart(part: IMovingPart, partAlpha: number, time: number) {
    const state: ITick = {
      changed: false,
      end: part.start + part.count,
      next: part.start,
      overflow: false,
    };

    alpha = partAlpha;
    inPart = true;
    tick = state;

    try {
      part.draw(time);
    } finally {
      alpha = 1;
      inPart = false;
      tick = undefined;
    }

    if (state.overflow) {
      return "rebuild";
    }

    for (let at = state.next; at < state.end; at += 1) {
      if (sprites[at] !== emptySprite) {
        state.changed = true;
        sprites[at] = emptySprite;
      }
    }

    return state.changed;
  }

  tickers.set(list, (time) => {
    const changed: IMovingPart[] = [];

    for (const [index, part] of moving.entries()) {
      const result = tickPart(part, partAlphas[index], time);

      if (result === "rebuild") {
        return "rebuild";
      }

      if (result) {
        changed.push(part);
      }
    }

    return changed;
  });

  return { list, target };
}

// Gives the parts whose sprites changed, or "rebuild" when a part adds more
// sprites than its count, because then the sprites after it would move.
export function tickSprites(list: ISpriteList, time: number): TTickResult {
  const tick = tickers.get(list);

  if (tick === undefined) {
    throw new Error("Only a list from createSpriteList can tick.");
  }

  return tick(time);
}
