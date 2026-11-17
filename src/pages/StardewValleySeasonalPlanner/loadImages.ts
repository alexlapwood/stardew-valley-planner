import { imageUrls } from "../../__helpers__/images";
import { createAlphaReader } from "../../helpers/atlasAlpha";
import { setAtlasAlphaReader } from "../../state/atlasAlpha";

async function loadImage(imageUrl: string) {
  const image = new Image();
  image.src = imageUrl;

  await new Promise<void>((resolve, reject) => {
    image.onerror = () => {
      reject(new Error(`Could not load image ${imageUrl}`));
    };
    image.onload = () => {
      resolve();
    };
  });

  return image;
}

// The side panel trims its icons to the pixels that the atlases show.
export async function loadImages() {
  const images = await Promise.all(imageUrls.map(loadImage));

  setAtlasAlphaReader(createAlphaReader(images));

  return images;
}
