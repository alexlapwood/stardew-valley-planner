import type { TRgb } from "../helpers/prismaticColour";
import {
  emptySprite,
  type ISprite,
  solidPixel,
  type TRecolour,
} from "../helpers/sprites";
import {
  findTableRow,
  type IRecolourTable,
  type TTexel,
} from "./recolourTable";
import type { IPackedImage, ITexturePack } from "./texturePack";

export const instanceBytes = 48;

// Bits 2 and 3 are the recolour mode, and bits 16 and up are the row of its
// colours in the recolour table.
export const instanceFlags = {
  flipX: 1,
  mapTexture: 2,
} as const;

export const recolourModes = {
  keys: 2,
  multiply: 0,
  paint: 3,
  solid: 1,
} as const;

export const modeShift = 2;
export const rowShift = 16;

const offsets = {
  colour: 24,
  colour2: 44,
  flags: 28,
  mask: 40,
  place: 0,
  rotation: 32,
  source: 16,
  timeOffset: 36,
} as const;

// colour2 is the fill of a solid recolour, and the 2nd colour of a sprite
// that changes between 2 colours with its time offset.
export const spriteInstanceLayout: GPUVertexBufferLayout = {
  arrayStride: instanceBytes,
  attributes: [
    { format: "float32x4", offset: offsets.place, shaderLocation: 0 },
    { format: "uint16x4", offset: offsets.source, shaderLocation: 1 },
    { format: "unorm8x4", offset: offsets.colour, shaderLocation: 2 },
    { format: "uint32", offset: offsets.flags, shaderLocation: 3 },
    { format: "float32", offset: offsets.rotation, shaderLocation: 4 },
    { format: "float32", offset: offsets.timeOffset, shaderLocation: 5 },
    { format: "uint16x2", offset: offsets.mask, shaderLocation: 6 },
    { format: "unorm8x4", offset: offsets.colour2, shaderLocation: 7 },
  ],
  stepMode: "instance",
};

export interface ISpriteTextures {
  atlas: ITexturePack;
  map: ITexturePack;
  table: IRecolourTable;
}

interface ITexels {
  flags: number;
  place: IPackedImage;
  source: TSpriteRect;
}

interface IRecolourBits {
  colour2: TRgba;
  flags: number;
  mask: readonly [x: number, y: number];
}

const white: TRgb = [255, 255, 255];
const maxByte = 255;
const littleEndian = true;
const fullTurn = 360;
const percent = 100;

const plain: IRecolourBits = { colour2: [0, 0, 0, 0], flags: 0, mask: [0, 0] };

const warned = new WeakSet<CanvasImageSource>();

function findTexels(
  { image, source }: ISprite,
  { atlas, map }: ISpriteTextures,
): ITexels | undefined {
  if (image === solidPixel) {
    const place = atlas.places.get(solidPixel);

    if (place === undefined) {
      throw new Error(
        "The atlas texture has no white texel. Make it with packAtlasTexture.",
      );
    }

    return { flags: 0, place, source: [0, 0, 1, 1] };
  }

  const inAtlas = atlas.places.get(image);

  if (inAtlas !== undefined) {
    return { flags: 0, place: inAtlas, source };
  }

  const inMap = map.places.get(image);

  if (inMap !== undefined) {
    return { flags: instanceFlags.mapTexture, place: inMap, source };
  }

  if (!warned.has(image)) {
    warned.add(image);
    console.warn(
      "The farm renderer has no texture with this image, so it skips its sprites.",
      image,
    );
  }

  return undefined;
}

const toTexel = ([red, green, blue, alpha]: TRgba): TTexel => [
  red / maxByte,
  green / maxByte,
  blue / maxByte,
  alpha / maxByte,
];

// The 4th float marks a region that has paint.
const toPaintTexel = (paint: IPaintColor | undefined): TTexel =>
  paint === undefined
    ? [0, 0, 0, 0]
    : [
        (((paint.hue % fullTurn) + fullTurn) % fullTurn) / fullTurn,
        paint.saturation / percent,
        paint.lightness / percent,
        1,
      ];

// A mask that is in no texture, or a full table, leaves the sprite plain.
function findRecolour(
  recolour: TRecolour | undefined,
  { atlas, table }: ISpriteTextures,
): IRecolourBits {
  if (recolour === undefined) {
    return plain;
  }

  if (recolour.mode === "solid") {
    return {
      ...plain,
      colour2: recolour.colour,
      flags: recolourModes.solid << modeShift,
    };
  }

  const { image, x, y } = recolour.mask;
  const maskPlace = atlas.places.get(image);
  const row =
    maskPlace === undefined
      ? undefined
      : findTableRow(
          table,
          recolour.mode === "keys"
            ? recolour.colours.map(toTexel)
            : recolour.paints.map(toPaintTexel),
        );

  return maskPlace === undefined || row === undefined
    ? plain
    : {
        colour2: plain.colour2,
        flags: (recolourModes[recolour.mode] << modeShift) | (row << rowShift),
        mask: [maskPlace.x + x, maskPlace.y + y],
      };
}

function writeInstance(
  view: DataView,
  at: number,
  sprite: ISprite,
  { flags, place, source }: ITexels,
  recolour: IRecolourBits,
) {
  const alpha = Math.min(Math.max(sprite.alpha ?? 1, 0), 1);
  const [red, green, blue] = sprite.colour ?? white;
  const [sourceX, sourceY, sourceWidth, sourceHeight] = source;
  const { colour, colour2, mask } = offsets;

  view.setFloat32(at + offsets.place, sprite.x, littleEndian);
  view.setFloat32(at + offsets.place + 4, sprite.y, littleEndian);
  view.setFloat32(at + offsets.place + 8, sprite.width, littleEndian);
  view.setFloat32(at + offsets.place + 12, sprite.height, littleEndian);
  view.setUint16(at + offsets.source, place.x + sourceX, littleEndian);
  view.setUint16(at + offsets.source + 2, place.y + sourceY, littleEndian);
  view.setUint16(at + offsets.source + 4, sourceWidth, littleEndian);
  view.setUint16(at + offsets.source + 6, sourceHeight, littleEndian);
  view.setUint8(at + colour, Math.round(red * alpha));
  view.setUint8(at + colour + 1, Math.round(green * alpha));
  view.setUint8(at + colour + 2, Math.round(blue * alpha));
  view.setUint8(at + colour + 3, Math.round(alpha * maxByte));
  view.setUint32(
    at + offsets.flags,
    flags | recolour.flags | (sprite.flipX ? instanceFlags.flipX : 0),
    littleEndian,
  );
  view.setFloat32(at + offsets.rotation, sprite.rotation ?? 0, littleEndian);
  view.setFloat32(
    at + offsets.timeOffset,
    sprite.timeOffset ?? 0,
    littleEndian,
  );
  view.setUint16(at + mask, recolour.mask[0], littleEndian);
  view.setUint16(at + mask + 2, recolour.mask[1], littleEndian);
  recolour.colour2.forEach((channel, index) => {
    view.setUint8(at + colour2 + index, channel);
  });
}

// The colour is premultiplied, as the textures are. The colours of a key or
// a paint recolour go in the recolour table of the textures. An empty sprite,
// and a sprite whose image is in no texture, stay a quad of size 0, so that
// the sprites after it keep their index.
export function toSpriteInstances(
  sprites: readonly ISprite[],
  textures: ISpriteTextures,
  from = 0,
  to = sprites.length,
): ArrayBuffer {
  const buffer = new ArrayBuffer((to - from) * instanceBytes);
  const view = new DataView(buffer);

  for (let index = from; index < to; index += 1) {
    const sprite = sprites[index];

    const texels =
      sprite === emptySprite ? undefined : findTexels(sprite, textures);

    if (texels !== undefined) {
      writeInstance(
        view,
        (index - from) * instanceBytes,
        sprite,
        texels,
        findRecolour(sprite.recolour, textures),
      );
    }
  }

  return buffer;
}
