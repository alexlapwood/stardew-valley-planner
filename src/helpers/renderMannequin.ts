import { drawSprite } from "./atlas";
import { getFarmerPieces, type IKeyedPiece } from "./clothesPieces";
import { getItemSkin } from "./items";
import { getKeyMask } from "./keyMasks";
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
import { isPrismatic } from "./prismaticHats";
import {
  renderHat,
  renderPants,
  renderShirt,
  renderShoes,
} from "./renderClothes";
import type { ISpriteTarget } from "./sprites";
import type { TWornDraw } from "./wornDraws";

// A key pixel takes its colour and alpha as they are, not mixed, as in
// SV › FarmerRenderer.ApplySleeveColor.
function drawKeyed(
  target: ISpriteTarget,
  image: CanvasImageSource,
  { offset, sprite }: IKeyedPiece,
  colours: readonly TRgba[],
) {
  const [, , width, height] = sprite;
  const mask = getKeyMask(sprite);

  target.add({
    ...(mask === undefined
      ? {}
      : { recolour: { colours, mask, mode: "keys" } }),
    height,
    image,
    source: sprite,
    width,
    x: offset.x,
    y: offset.y,
  });
}

// The sprite of the turn has the farmer in it, so its arms draw again over the
// hat (SV › Objects.Mannequin.draw).
function renderHatOnly(
  target: ISpriteTarget,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  hat: IInstalledEquipment,
  time: number | undefined,
) {
  renderHat(target, image, mannequin, hat, time);
  getMannequinArmsPieces(mannequin).forEach(({ offset, sprite }) => {
    drawSprite(target, image, sprite, offset.x, offset.y);
  });
}

// The arms draw again over the hat, as in SV › FarmerRenderer.draw.
function renderDressed(
  target: ISpriteTarget,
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

  drawKeyed(target, image, farmer.body, colours);
  renderPants(target, image, mannequin, clothes);
  renderShirt(target, image, mannequin, clothes);
  drawKeyed(target, image, farmer.arms, colours);

  if (hat !== undefined) {
    renderHat(target, image, mannequin, hat, time);

    if (getMannequinTurn(mannequin)?.arms !== undefined) {
      drawKeyed(target, image, farmer.arms, colours);
    }
  }
}

function renderOutfit(
  target: ISpriteTarget,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  outfit: TOutfit,
  time: number | undefined,
) {
  const { hat } = outfit;

  if (wearsClothes(outfit)) {
    renderDressed(
      target,
      image,
      mannequin,
      dressClothes(outfit, time),
      hat,
      time,
    );
  } else if (hat !== undefined) {
    renderHatOnly(target, image, mannequin, hat, time);
  }
}

function renderAlone(
  target: ISpriteTarget,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  thing: IInstalledEquipment,
  time: number | undefined,
) {
  if (thing.slot === "hat") {
    renderHatOnly(target, image, mannequin, thing, time);
  } else if (thing.slot === "boots") {
    renderShoes(target, image, mannequin);
  } else {
    const clothes = dressClothes(toOutfit([thing]), time);

    renderPants(target, image, mannequin, clothes);
    renderShirt(target, image, mannequin, clothes);
  }
}

const getWornThings = (wornDraw: TWornDraw) =>
  wornDraw.type === "outfit"
    ? Object.values(wornDraw.outfit)
    : [wornDraw.thing];

// Prismatic clothes change colour with the time, and the sleeves take the
// colour of the shirt, so all of the draw is 1 part. A prismatic hat is a part
// of its own (renderHat).
const hasPrismaticClothes = (wornDraw: TWornDraw) =>
  getWornThings(wornDraw).some(
    (thing) => thing.slot !== "hat" && isPrismatic(thing),
  );

export function renderWornDraw(
  target: ISpriteTarget,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  wornDraw: TWornDraw,
  time: number | undefined,
) {
  const draw = (frameTime: number | undefined) => {
    if (wornDraw.type === "outfit") {
      renderOutfit(target, image, mannequin, wornDraw.outfit, frameTime);
    } else {
      renderAlone(target, image, mannequin, wornDraw.thing, frameTime);
    }
  };

  if (hasPrismaticClothes(wornDraw)) {
    target.moving(draw, time);
  } else {
    draw(time);
  }
}
