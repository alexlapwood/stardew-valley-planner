import { drawSprite, drawSpriteOnTile } from "./atlas";
import { getHeldDepth } from "./drawDepths";
import { isFurnitureItem } from "./furniture";
import { findHolderOf, type THolder } from "./holderFinds";
import { getHolderKind } from "./holders";
import { getItemSkin } from "./items";
import { getPrismaticTintOf, isPrismatic } from "./prismaticHats";
import { renderFurnitureAt } from "./renderFurniture";
import {
  getSprinklerPlace,
  type IHeldScene,
  renderOnFence,
  renderOnSprinkler,
} from "./renderHeldParts";
import { renderWornDraw } from "./renderMannequin";
import { renderOnPedestal } from "./renderPedestal";
import { renderOnSign } from "./renderSign";
import type { ISortedDraw } from "./renderSorted";
import { getScarecrowHatPieces } from "./scarecrowHat";
import type { ISpriteTarget } from "./sprites";
import { getHeldFurnitureBox, getHeldObjectPlace } from "./tablePlaces";
import { planWornDraw } from "./wornDraws";

// A table draws an object that it holds over a shadow, and a piece of
// furniture with no shadow and no flame (SV › Furniture.draw,
// Furniture.drawAtNonTileSpot). The object draws the sprite of its data, its
// icon, so a fence, a floor or a torch on a table draws no look of the
// ground.
function renderOnTable(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  table: IInstalledEquipment,
) {
  if (isFurnitureItem(held.equipmentId)) {
    renderFurnitureAt(target, itemsImage, held, getHeldFurnitureBox(table));
    return;
  }

  const sprite = getItemSkin(held.equipmentId, held.skin)?.icon;
  const { object, shadow } = getHeldObjectPlace(table);

  if (sprite === undefined) {
    return;
  }

  if (shadow !== undefined) {
    drawSprite(
      target,
      itemsImage,
      shadow.sprite,
      shadow.offset.x,
      shadow.offset.y,
    );
  }

  drawSprite(target, itemsImage, sprite, object.x, object.y);
}

function renderHatPieces(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  hat: IInstalledEquipment,
  pieces: readonly ISpritePiece[],
  time: number | undefined,
) {
  const drawHat = (frameTime: number | undefined) => {
    const colour = getPrismaticTintOf(hat, frameTime);

    pieces.forEach(({ offset, sprite }) => {
      drawSprite(target, itemsImage, sprite, offset.x, offset.y, colour);
    });
  };

  if (isPrismatic(hat)) {
    target.moving(drawHat, time);
  } else {
    drawHat(time);
  }
}

// The game draws a tapper as it draws a big craftable on the ground, with the
// bottom of its sprite on the bottom of the tree tile, over the tree and over
// the stump of a mushroom tree in winter, and it does not flip it with the
// tree (SV › Object.draw).
function renderOnTree(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  tree: IPlantedTree,
) {
  const sprite = getItemSkin(held.equipmentId, held.skin)?.sprite;

  if (sprite !== undefined) {
    drawSpriteOnTile(target, itemsImage, sprite, tree.x, tree.y);
  }
}

export function renderHeldToContext(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  holder: THolder,
  scene: IHeldScene,
) {
  if (holder.type === "tree") {
    renderOnTree(target, itemsImage, held, holder);
    return;
  }

  const kind = getHolderKind(holder);

  if (kind === "sign") {
    renderOnSign(target, itemsImage, held, holder, scene.time);
  } else if (kind === "pedestal") {
    renderOnPedestal(target, itemsImage, held, holder);
  } else if (kind === "sprinkler") {
    renderOnSprinkler(target, itemsImage, held, holder, scene);
  } else if (kind === "fence") {
    renderOnFence(target, itemsImage, held, holder, scene);
  } else if (kind === "scarecrow") {
    renderHatPieces(
      target,
      itemsImage,
      held,
      getScarecrowHatPieces(held, holder),
      scene.time,
    );
  } else if (kind === "mannequin") {
    const wornDraw = planWornDraw(held, holder, scene);

    if (wornDraw !== undefined) {
      renderWornDraw(target, itemsImage, holder, wornDraw, scene.time);
    }
  } else {
    renderOnTable(target, itemsImage, held, holder);
  }
}

type THeldDraw = Pick<ISortedDraw, "depth" | "draw" | "layer">;

function getMannequinDraw(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  mannequin: IInstalledEquipment,
  scene: IHeldScene,
): THeldDraw | undefined {
  const wornDraw = planWornDraw(held, mannequin, scene);

  return wornDraw === undefined
    ? undefined
    : {
        depth: getHeldDepth(held, mannequin),
        draw: () => {
          renderWornDraw(target, itemsImage, mannequin, wornDraw, scene.time);
        },
        layer: "held",
      };
}

export function getHeldDraw(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  scene: IHeldScene & Pick<Required<IHeldScene>, "holders">,
): THeldDraw | undefined {
  const holder = findHolderOf(scene.holders, held, scene.date);

  if (holder === undefined) {
    return undefined;
  }

  const kind = holder.type === "tree" ? "tree" : getHolderKind(holder);

  if (holder.type === "equipment" && kind === "mannequin") {
    return getMannequinDraw(target, itemsImage, held, holder, scene);
  }

  const torchPlace =
    holder.type === "equipment" && kind === "sprinkler"
      ? getSprinklerPlace(held, holder, scene)
      : undefined;

  return {
    depth: getHeldDepth(held, holder, torchPlace),
    draw: () => {
      renderHeldToContext(target, itemsImage, held, holder, scene);
    },
    layer: "held",
  };
}
