import { drawSprite, drawSpriteOnTile } from "./atlas";
import { getStandSprite } from "./clothesPieces";
import { getSeasonName } from "./date";
import { getFurnitureLook, isStoredTurn } from "./furniture";
import { getTorchPoint } from "./heldTorch";
import { getItemSkin } from "./items";
import { toOutfit, wearsClothes } from "./mannequinClothes";
import { getMannequinEyesPiece } from "./mannequinLook";
import { type IPotWater, renderCrabPotToContext } from "./renderCrabPot";
import { renderTorchAt } from "./renderTorch";
import { getEquipmentSprite } from "./signText";
import { findWornWithHand } from "./wornDraws";

// time is the time of the map clock: with no time, the things are still.
// water is the farm water, which a crab pot floats in.
export interface IItemMotion {
  time?: number;
  water?: IPotWater;
}

interface IEquipmentScene extends IItemMotion {
  date: number;
  hand?: IFarmItems<TFarmItem[]>;
  holders?: IFarmItems<TFarmItem[]>;
}

const tileTopLeft: TPixelOffset = [0, 0];

// The body of a dressed mannequin draws with its clothes (renderMannequin).
const isDressed = (mannequin: IInstalledEquipment, scene: IEquipmentScene) =>
  wearsClothes(toOutfit(findWornWithHand(scene, mannequin)));

// An item that turns, such as a mannequin, draws the sprite of its turn
// (SV › Object.draw).
function getGroundSprite(
  installed: IInstalledEquipment,
  scene: IEquipmentScene,
) {
  const { equipmentId, skin, turn } = installed;
  const stand =
    getItemSkin(equipmentId, skin)?.mannequin === true &&
    isDressed(installed, scene)
      ? getStandSprite(installed)
      : undefined;

  if (stand !== undefined) {
    return stand;
  }

  return isStoredTurn(equipmentId, skin, turn)
    ? getFurnitureLook(installed).sprite
    : getEquipmentSprite(installed, getSeasonName(scene.date));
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
  scene: IEquipmentScene,
) {
  const { time, water } = scene;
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

  const rect = getGroundSprite(installedEquipment, scene);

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
