import { drawSprite, drawSpriteOnTile } from "./atlas";
import { getHeldDepth } from "./drawDepths";
import { isFurnitureItem } from "./furniture";
import { findHolderOf, type THolder } from "./holderFinds";
import { getHolderKind } from "./holders";
import { getItemSkin } from "./items";
import { getPrismaticSource } from "./prismaticSprites";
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
import { getHeldFurnitureBox, getHeldObjectPlace } from "./tablePlaces";
import { planWornDraw } from "./wornDraws";

// A table draws an object that it holds over a shadow, and a piece of
// furniture with no shadow and no flame (SV › Furniture.draw,
// Furniture.drawAtNonTileSpot). The object draws the sprite of its data, its
// icon, so a fence, a floor or a torch on a table draws no look of the
// ground.
function renderOnTable(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  table: IInstalledEquipment,
) {
  if (isFurnitureItem(held.equipmentId)) {
    renderFurnitureAt(context, itemsImage, held, getHeldFurnitureBox(table));
    return;
  }

  const sprite = getItemSkin(held.equipmentId, held.skin)?.icon;
  const { object, shadow } = getHeldObjectPlace(table);

  if (sprite === undefined) {
    return;
  }

  if (shadow !== undefined) {
    drawSprite(
      context,
      itemsImage,
      shadow.sprite,
      shadow.offset.x,
      shadow.offset.y,
    );
  }

  drawSprite(context, itemsImage, sprite, object.x, object.y);
}

function renderHatPieces(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  hat: IInstalledEquipment,
  pieces: readonly ISpritePiece[],
  time: number | undefined,
) {
  pieces.forEach(({ offset, sprite }) => {
    const source = getPrismaticSource(itemsImage, hat, sprite, time);

    drawSprite(context, source.image, source.sprite, offset.x, offset.y);
  });
}

// The game draws a tapper as it draws a big craftable on the ground, with the
// bottom of its sprite on the bottom of the tree tile, over the tree and over
// the stump of a mushroom tree in winter, and it does not flip it with the
// tree (SV › Object.draw).
function renderOnTree(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  tree: IPlantedTree,
) {
  const sprite = getItemSkin(held.equipmentId, held.skin)?.sprite;

  if (sprite !== undefined) {
    drawSpriteOnTile(context, itemsImage, sprite, tree.x, tree.y);
  }
}

export function renderHeldToContext(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  holder: THolder,
  scene: IHeldScene,
) {
  if (holder.type === "tree") {
    renderOnTree(context, itemsImage, held, holder);
    return;
  }

  const kind = getHolderKind(holder);

  if (kind === "sign") {
    renderOnSign(context, itemsImage, held, holder, scene.time);
  } else if (kind === "pedestal") {
    renderOnPedestal(context, itemsImage, held, holder);
  } else if (kind === "sprinkler") {
    renderOnSprinkler(context, itemsImage, held, holder, scene);
  } else if (kind === "fence") {
    renderOnFence(context, itemsImage, held, holder, scene);
  } else if (kind === "scarecrow") {
    renderHatPieces(
      context,
      itemsImage,
      held,
      getScarecrowHatPieces(held, holder),
      scene.time,
    );
  } else if (kind === "mannequin") {
    const wornDraw = planWornDraw(held, holder, scene);

    if (wornDraw !== undefined) {
      renderWornDraw(context, itemsImage, holder, wornDraw, scene.time);
    }
  } else {
    renderOnTable(context, itemsImage, held, holder);
  }
}

type THeldDraw = Pick<ISortedDraw, "depth" | "draw" | "layer">;

function getMannequinDraw(
  context: CanvasRenderingContext2D,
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
          renderWornDraw(context, itemsImage, mannequin, wornDraw, scene.time);
        },
        layer: "held",
      };
}

export function getHeldDraw(
  context: CanvasRenderingContext2D,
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
    return getMannequinDraw(context, itemsImage, held, holder, scene);
  }

  const torchPlace =
    holder.type === "equipment" && kind === "sprinkler"
      ? getSprinklerPlace(held, holder, scene)
      : undefined;

  return {
    depth: getHeldDepth(held, holder, torchPlace),
    draw: () => {
      renderHeldToContext(context, itemsImage, held, holder, scene);
    },
    layer: "held",
  };
}
