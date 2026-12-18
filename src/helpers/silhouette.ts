import type { TRecolour } from "./sprites";

export const silhouette: TRecolour = { colour: [0, 0, 0, 255], mode: "solid" };

// The red of highlight-red.png over each pixel of the sprites, so that the
// sprite still shows under it.
export const eraseRed: TRecolour = {
  colour: [233, 57, 37, 153],
  mode: "solid",
};
