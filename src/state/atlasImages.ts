import { type Accessor, createSignal } from "solid-js";

// The farm renderers draw the sprites of these images from 1 atlas texture,
// and a renderer knows only its canvas.
const [images, setImages] = createSignal<readonly CanvasImageSource[]>();

export const atlasImages: Accessor<readonly CanvasImageSource[] | undefined> =
  images;

export function setAtlasImages(newImages: readonly CanvasImageSource[]) {
  setImages(() => newImages);
}
