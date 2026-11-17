import { getMannequinTurn } from "./mannequinLook";

type TMannequin = Pick<
  IInstalledEquipment,
  "equipmentId" | "skin" | "turn" | "x" | "y"
>;

export interface IKeyedPiece extends ISpritePiece {
  keys: readonly TKeyPixel[];
}

export interface IFlippablePiece extends ISpritePiece {
  flipped?: true;
}

const tileSize = 16;
const shirtLookHeight = 8;

// The same place as drawSpriteOnTile gives the sprite of the turn.
function getClothesLook(mannequin: TMannequin) {
  const turn = getMannequinTurn(mannequin);

  if (turn?.clothes === undefined) {
    return undefined;
  }

  const [, , width, height] = turn.sprite;

  return {
    clothes: turn.clothes,
    origin: {
      x: mannequin.x * tileSize + (tileSize - width) / 2,
      y: mannequin.y * tileSize + tileSize - height,
    },
  };
}

const moveBy = (
  { x, y }: IPixelOffset,
  [dx, dy]: TPixelOffset,
): IPixelOffset => ({ x: x + dx, y: y + dy });

export function getStandSprite(mannequin: TMannequin) {
  return getMannequinTurn(mannequin)?.clothes?.stand;
}

export function getFarmerPieces(
  mannequin: TMannequin,
): { arms: IKeyedPiece; body: IKeyedPiece } | undefined {
  const look = getClothesLook(mannequin);

  if (look === undefined) {
    return undefined;
  }

  const { arms, armsKeys, body, bodyKeys } = look.clothes;

  return {
    arms: { keys: armsKeys, offset: look.origin, sprite: arms },
    body: { keys: bodyKeys, offset: look.origin, sprite: body },
  };
}

export function getPantsPiece(
  mannequin: TMannequin,
  { frames }: IItemPants,
): IFlippablePiece | undefined {
  const look = getClothesLook(mannequin);
  const place = look?.clothes.pants;
  const sprite = place === undefined ? undefined : frames.at(place.frame);

  if (look === undefined || place === undefined || sprite === undefined) {
    return undefined;
  }

  const piece = { offset: moveBy(look.origin, place.offset), sprite };

  return place.flipped === true ? { ...piece, flipped: true } : piece;
}

const getShirtLook = (
  [x, y, width]: TSpriteRect,
  look: number,
): TSpriteRect => [x, y + look * shirtLookHeight, width, shirtLookHeight];

// The game never mirrors a shirt (SV › FarmerRenderer.draw).
export function getShirtPieces(
  mannequin: TMannequin,
  { mask, plain }: IItemShirt,
) {
  const look = getClothesLook(mannequin);

  if (look === undefined) {
    return undefined;
  }

  const offset = moveBy(look.origin, look.clothes.shirt.offset);
  const { look: row } = look.clothes.shirt;

  return {
    mask: { offset, sprite: getShirtLook(mask, row) },
    plain: { offset, sprite: getShirtLook(plain, row) },
  };
}

export const getShirtFront = ({ mask, plain }: IItemShirt) => ({
  mask: getShirtLook(mask, 0),
  plain: getShirtLook(plain, 0),
});
