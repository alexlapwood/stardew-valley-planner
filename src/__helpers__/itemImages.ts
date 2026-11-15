import type { IItemImages } from "../helpers/renderItems";

// 1 image for all the atlases of the items, for the tests that do not look at
// the atlas of a draw.
export function sameItemImages(image: CanvasImageSource): IItemImages {
  return {
    bushes: image,
    crops: image,
    fences: image,
    giantCrops: image,
    items: image,
    trees: image,
  };
}
