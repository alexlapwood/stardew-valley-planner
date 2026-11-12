import { drawSprite, drawSpriteOnTile } from "./atlas";
import { getSeasonName } from "./date";
import { getFurnitureLook, isStoredTurn } from "./furniture";
import { getTorchPoint } from "./heldTorch";
import { getItemSkin } from "./items";
import { getMannequinEyesPiece } from "./mannequinLook";
import { type IPotWater, renderCrabPotToContext } from "./renderCrabPot";
import { renderTorchAt } from "./renderTorch";
import { getEquipmentSprite } from "./signText";

// time is the time of the map clock: with no time, the things are still.
// water is the farm water, which a crab pot floats in.
export interface IItemMotion {
  time?: number;
  water?: IPotWater;
}

interface IEquipmentScene extends IItemMotion {
  date: number;
}

const tileTopLeft: TPixelOffset = [0, 0];

// An item that turns, such as a mannequin, draws the sprite of its turn
// (SV › Object.draw).
function getGroundSprite(installed: IInstalledEquipment, season: string) {
  const { equipmentId, skin, turn } = installed;

  return isStoredTurn(equipmentId, skin, turn)
    ? getFurnitureLook(installed).sprite
    : getEquipmentSprite(installed, season);
}

function renderCursedMannequin(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  mannequin: IInstalledEquipment,
  rect: TSpriteRect,
  time: number | undefined,
) {
  const eyes = getMannequinEyesPiece(mannequin, time);

  drawSpriteOnTile(context, itemsImage, rect, mannequin.x, mannequin.y);

  if (eyes !== undefined) {
    drawSprite(context, itemsImage, eyes.sprite, eyes.offset.x, eyes.offset.y);
  }
}

export function renderEquipmentToContext(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  installedEquipment: IInstalledEquipment,
  { date, time, water }: IEquipmentScene,
) {
  const { x, y } = installedEquipment;
  const itemSkin = getItemSkin(
    installedEquipment.equipmentId,
    installedEquipment.skin,
  );
  const torch = itemSkin?.torch;

  // A torch object on the ground draws a stick and a flame, not its sprite
  // (SV › Torch.draw).
  if (torch !== undefined) {
    renderTorchAt(
      context,
      itemsImage,
      torch,
      getTorchPoint(tileTopLeft, installedEquipment),
      time,
    );
    return;
  }

  const rect = getGroundSprite(installedEquipment, getSeasonName(date));

  if (rect === undefined) {
    return;
  }

  if (itemSkin?.crabPot === true) {
    renderCrabPotToContext(context, itemsImage, installedEquipment, rect, {
      time,
      water,
    });
  } else if (itemSkin?.curse === undefined) {
    drawSpriteOnTile(context, itemsImage, rect, x, y);
  } else {
    renderCursedMannequin(context, itemsImage, installedEquipment, rect, time);
  }
}
