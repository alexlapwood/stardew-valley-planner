import { items } from "../data/game/items.json";
import type { ISpriteMask } from "./sprites";

interface IKeyedSprite {
  keys: readonly TKeyPixel[];
  sprite: TSpriteRect;
  x: number;
}

// A key pixel of the mask has red (key + 1) × keyStep, so the shader can find
// its key with room for rounding.
export const keyStep = 32;

const maxByte = 255;

function findKeyedSprites() {
  const found = new Map<string, IKeyedSprite>();
  let x = 0;

  const add = (sprite: TSpriteRect, keys: readonly TKeyPixel[]) => {
    const key = sprite.join();

    if (!found.has(key)) {
      found.set(key, { keys, sprite, x });
      x += sprite[2];
    }
  };

  Object.values(items).forEach(({ skins }) => {
    Object.values(skins).forEach((skin) => {
      skin?.turns?.forEach(({ clothes }) => {
        if (clothes !== undefined) {
          add(clothes.body, clothes.bodyKeys);
          add(clothes.arms, clothes.armsKeys);
        }
      });
    });
  });

  return found;
}

let keyedSprites: Map<string, IKeyedSprite> | undefined;
let maskImage: HTMLCanvasElement | undefined;

const getKeyedSprites = () => (keyedSprites ??= findKeyedSprites());

// The masks of the keyed sprites stand side by side in 1 image.
function getMaskImage() {
  if (maskImage === undefined) {
    const sprites = [...getKeyedSprites().values()];

    maskImage = document.createElement("canvas");
    maskImage.width = Math.max(
      1,
      sprites.reduce((width, { sprite }) => width + sprite[2], 0),
    );
    maskImage.height = Math.max(1, ...sprites.map(({ sprite }) => sprite[3]));
  }

  return maskImage;
}

// The planner makes the mask 1 time at load, from the key pixels of the item
// data, and it goes in the atlas texture with the loaded images.
export function makeKeyMaskImage() {
  const image = getMaskImage();
  const context = image.getContext("2d");

  if (context === null) {
    return image;
  }

  const { height, width } = image;
  const mask = context.getImageData(0, 0, width, height);

  getKeyedSprites().forEach(({ keys, x }) => {
    keys.forEach(([keyX, keyY, key]) => {
      const at = (keyY * width + x + keyX) * 4;

      mask.data[at] = (key + 1) * keyStep;
      mask.data[at + 3] = maxByte;
    });
  });
  context.putImageData(mask, 0, 0);

  return image;
}

export function getKeyMask(sprite: TSpriteRect): ISpriteMask | undefined {
  const keyed = getKeyedSprites().get(sprite.join());

  return keyed === undefined
    ? undefined
    : { image: getMaskImage(), x: keyed.x, y: 0 };
}
