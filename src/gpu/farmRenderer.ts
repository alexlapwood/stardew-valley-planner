import type { IMovingPart, ISpriteList } from "../helpers/sprites";

export interface IFarmSprites {
  map: ISpriteList;
  plan: ISpriteList;
  sheets: readonly CanvasImageSource[];
}

// In game pixels. CSS scales the canvas, so a pan or a zoom does not draw.
export interface IFarmView {
  height: number;
  width: number;
}

// In device pixels.
export interface ICanvasSize {
  height: number;
  width: number;
}

export interface IFarmRenderer {
  dispose(): void;
  // The plan time, because the shader finds the colours of moving tints from
  // it.
  render(time: number): void;
  // A list or sheets that are the same objects as in the last scene keep
  // their upload, so a change of the plan does not upload the map again.
  setScene(sprites: IFarmSprites): void;
  // With no canvasSize, the canvas has 1 pixel for each game pixel. With a
  // canvasSize, each canvas pixel is the mean of the game pixels that it
  // covers, so that a small picture of the farm can have 1 pixel for each
  // device pixel and the browser does not scale it again.
  setView(view: IFarmView, canvasSize?: ICanvasSize): void;
  updateMoving(list: ISpriteList, parts: readonly IMovingPart[]): void;
}

export type TFarmRendererFactory = (canvas: HTMLCanvasElement) => IFarmRenderer;
