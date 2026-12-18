import { drawSprite, drawSpriteFlipped } from "./atlas";
import { getFurnitureLook } from "./furniture";
import { getItemSkin } from "./items";
import { getPlantPieces } from "./plantParts";
import type { ISpriteTarget } from "./sprites";
import { getFlame, getFlamePiece } from "./torchFlame";

// origin is the top-left pixel of the box.
export function renderPiecesAt(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  origin: IPixelOffset,
  pieces: readonly ISpritePiece[],
) {
  pieces.forEach(({ offset, sprite }) => {
    drawSprite(
      target,
      itemsImage,
      sprite,
      origin.x + offset.x,
      origin.y + offset.y,
    );
  });
}

const tileOrigin = ({ x, y }: IFarmTile): IPixelOffset => ({
  x: x * 16,
  y: y * 16,
});

// The game draws a piece with the bottom-left corner of its sprite on the
// bottom-left corner of its box, also in a turn, so a tall turn goes up past
// its box. A flipped look is mirrored in the same place
// (SV › Furniture.updateDrawPosition, Furniture.draw). A plant has no sprite
// of its own, only the parts of its look. origin is the top-left pixel of the
// box.
export function renderFurnitureAt(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  piece: IInstalledEquipment,
  origin: IPixelOffset,
) {
  const plantParts = getItemSkin(piece.equipmentId, piece.skin)?.plantParts;

  if (plantParts !== undefined) {
    renderPiecesAt(
      target,
      itemsImage,
      origin,
      getPlantPieces(plantParts, piece.parts),
    );
    return;
  }

  const { flipped, size, sprite } = getFurnitureLook(piece);

  if (sprite !== undefined) {
    const [, , , height] = sprite;
    const bottom = origin.y + size.height * 16;
    const draw = flipped ? drawSpriteFlipped : drawSprite;

    draw(target, itemsImage, sprite, origin.x, bottom - height);
  }
}

export function renderFurnitureToContext(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  piece: IInstalledEquipment,
  time?: number,
) {
  const origin = tileOrigin(piece);
  const flame = getFlame(piece);

  renderFurnitureAt(target, itemsImage, piece, origin);

  if (flame !== undefined) {
    target.moving((frameTime) => {
      renderPiecesAt(target, itemsImage, origin, [
        getFlamePiece(flame, frameTime ?? 0),
      ]);
    }, time);
  }
}
