import { renderOnSign } from "../helpers/renderSign";
import {
  createSpriteList,
  emptySprite,
  type ISprite,
} from "../helpers/sprites";
import type { ITestRenderers } from "./testRenderer";

// An icon draws the pieces of a thing at its own place, so only what each
// piece shows can be the same as on the farm.
export const looksOf = (sprites: readonly ISprite[]) =>
  sprites
    .filter((sprite) => sprite !== emptySprite)
    .map(({ colour, image, recolour, source }) => ({
      colour,
      image,
      recolour,
      source,
    }));

// A sign draws a faint copy of the item behind it, with less alpha.
export function signFrontSprites(
  atlas: CanvasImageSource,
  held: IInstalledEquipment,
  time?: number,
) {
  const { list, target } = createSpriteList("plan");

  renderOnSign(target, atlas, held, { x: 0, y: 0 }, time);

  return list.sprites.filter(({ alpha = 1 }) => alpha === 1);
}

export function iconRenderer(
  { renderers }: ITestRenderers,
  canvas: HTMLCanvasElement,
) {
  const renderer = renderers.findLast((made) => made.canvas === canvas);

  if (renderer === undefined) {
    throw new Error("The icon canvas has no renderer.");
  }

  return renderer;
}
