import { createSignal } from "solid-js";

import type { TFarmRendererFactory } from "../gpu/farmRenderer";
import { createWebGpuRenderer } from "../gpu/webGpuRenderer";
import { atlasImages } from "./atlasImages";

const createGpuRenderer: TFarmRendererFactory = (canvas) =>
  createWebGpuRenderer(canvas, atlasImages);

const [factory, setFactory] =
  createSignal<TFarmRendererFactory>(createGpuRenderer);

export const createFarmRenderer: TFarmRendererFactory = (canvas) =>
  factory()(canvas);

export function setFarmRendererFactory(newFactory: TFarmRendererFactory) {
  setFactory(() => newFactory);
}

export function resetFarmRendererFactory() {
  setFactory(() => createGpuRenderer);
}
