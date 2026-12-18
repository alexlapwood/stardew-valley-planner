import { drawSpriteInBox } from "./atlas";
import { getBackSprites, getIconPieces, type IIconPiece } from "./clothesIcons";
import {
  getSignDisplay,
  type IDisplayBox,
  type ISignDisplay,
} from "./displayedItems";
import { getPrismaticTintOf, isPrismatic } from "./prismaticHats";
import { getSignCopy, getSignPlantDisplays, hasFaintBack } from "./signCopies";
import { silhouette } from "./silhouette";
import { type ISpriteTarget, withRecolour } from "./sprites";

const signBackAlpha = 0.45;

function drawInBox(
  target: ISpriteTarget,
  image: CanvasImageSource,
  { colour, sprite }: IIconPiece,
  box: IDisplayBox,
) {
  drawSpriteInBox(target, image, sprite, box, false, colour);
}

function getDisplays(
  copy: IInstalledEquipment,
  sign: IFarmTile,
): ISignDisplay[] {
  const plant = getSignPlantDisplays(copy, sign);

  if (plant !== undefined) {
    return plant;
  }

  const display = getSignDisplay(copy, sign);

  return display === undefined ? [] : [display];
}

// A silhouette stays black in any colour, so only a faint copy is tinted.
function getBackPiece(
  copy: IInstalledEquipment,
  sprite: TSpriteRect,
  time: number | undefined,
): IIconPiece {
  const colour = hasFaintBack(copy)
    ? getPrismaticTintOf(copy, time)
    : undefined;

  return colour === undefined ? { sprite } : { colour, sprite };
}

function drawDisplays(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  copy: IInstalledEquipment,
  displays: readonly ISignDisplay[],
  time: number | undefined,
) {
  const backTarget = hasFaintBack(copy)
    ? target
    : withRecolour(target, silhouette);

  target.withAlpha(signBackAlpha, () => {
    displays.forEach(({ back, sprite }) => {
      if (back !== undefined) {
        getBackSprites(copy, sprite).forEach((backSprite) => {
          drawInBox(
            backTarget,
            itemsImage,
            getBackPiece(copy, backSprite, time),
            back,
          );
        });
      }
    });
  });

  displays.forEach(({ front, sprite }) => {
    getIconPieces(copy, sprite, time).forEach((piece) => {
      drawInBox(target, itemsImage, piece, front);
    });
  });
}

// The game draws the copy behind the item as the item tinted black, which is
// the silhouette of its sprite, or faint for an item that keeps its own
// colours (signCopies). All of the copy goes under all of the item
// (SV › Objects.Sign.draw). time is the time of the map clock.
export function renderOnSign(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  sign: IFarmTile,
  time?: number,
) {
  const copy = getSignCopy(held);
  const displays = getDisplays(copy, sign);
  const draw = (frameTime: number | undefined) => {
    drawDisplays(target, itemsImage, copy, displays, frameTime);
  };

  if (isPrismatic(copy)) {
    target.moving(draw, time);
  } else {
    draw(time);
  }
}
