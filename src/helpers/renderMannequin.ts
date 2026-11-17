import { drawSprite } from "./atlas";
import { getFarmerPieces, type IKeyedPiece } from "./clothesPieces";
import { getItemSkin } from "./items";
import {
  dressClothes,
  getKeyColours,
  type IDressedClothes,
  type TOutfit,
  toOutfit,
  wearsClothes,
} from "./mannequinClothes";
import { getMannequinArmsPieces } from "./mannequinHat";
import { getMannequinTurn } from "./mannequinLook";
import {
  drawSource,
  renderHat,
  renderPants,
  renderShirt,
  renderShoes,
} from "./renderClothes";
import { getSpriteCopy } from "./spriteCopies";
import type { TWornDraw } from "./wornDraws";

// A key pixel takes its colour and alpha as they are, not mixed, as in
// SV › FarmerRenderer.ApplySleeveColor.
function getRecolouredSource(
  image: CanvasImageSource,
  { keys, sprite }: IKeyedPiece,
  colours: readonly TRgba[],
) {
  return getSpriteCopy(
    image,
    sprite,
    `keys ${colours.join(" ")}`,
    (pixels, width) => {
      keys.forEach(([x, y, key]) => {
        const index = (y * width + x) * 4;

        colours[key]?.forEach((channel, offset) => {
          pixels[index + offset] = channel;
        });
      });
    },
  );
}

// The sprite of the turn has the farmer in it, so its arms draw again over the
// hat (SV › Objects.Mannequin.draw).
function renderHatOnly(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  hat: IInstalledEquipment,
  time: number | undefined,
) {
  renderHat(context, image, mannequin, hat, time);
  getMannequinArmsPieces(mannequin).forEach(({ offset, sprite }) => {
    drawSprite(context, image, sprite, offset.x, offset.y);
  });
}

// The arms draw again over the hat, as in SV › FarmerRenderer.draw.
export function renderDressed(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  clothes: IDressedClothes,
  hat?: IInstalledEquipment,
  time?: number,
) {
  const farmer = getFarmerPieces(mannequin);
  const keyColours = getItemSkin(
    mannequin.equipmentId,
    mannequin.skin,
  )?.keyColours;

  if (farmer === undefined || keyColours === undefined) {
    return;
  }

  const colours = getKeyColours(keyColours, clothes);
  const body = getRecolouredSource(image, farmer.body, colours);
  const arms = getRecolouredSource(image, farmer.arms, colours);

  drawSource(context, body, farmer.body.offset);
  renderPants(context, image, mannequin, clothes);
  renderShirt(context, image, mannequin, clothes);
  drawSource(context, arms, farmer.arms.offset);

  if (hat !== undefined) {
    renderHat(context, image, mannequin, hat, time);

    if (getMannequinTurn(mannequin)?.arms !== undefined) {
      drawSource(context, arms, farmer.arms.offset);
    }
  }
}

function renderOutfit(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  outfit: TOutfit,
  time: number | undefined,
) {
  const { hat } = outfit;

  if (wearsClothes(outfit)) {
    renderDressed(
      context,
      image,
      mannequin,
      dressClothes(outfit, time),
      hat,
      time,
    );
  } else if (hat !== undefined) {
    renderHatOnly(context, image, mannequin, hat, time);
  }
}

function renderAlone(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  thing: IInstalledEquipment,
  time: number | undefined,
) {
  if (thing.slot === "hat") {
    renderHatOnly(context, image, mannequin, thing, time);
  } else if (thing.slot === "boots") {
    renderShoes(context, image, mannequin);
  } else {
    const clothes = dressClothes(toOutfit([thing]), time);

    renderPants(context, image, mannequin, clothes);
    renderShirt(context, image, mannequin, clothes);
  }
}

export function renderWornDraw(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  wornDraw: TWornDraw,
  time: number | undefined,
) {
  if (wornDraw.type === "outfit") {
    renderOutfit(context, image, mannequin, wornDraw.outfit, time);
  } else {
    renderAlone(context, image, mannequin, wornDraw.thing, time);
  }
}
