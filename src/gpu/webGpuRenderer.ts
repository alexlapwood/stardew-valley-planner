import { type Accessor, createEffect, createRoot, on } from "solid-js";

import type { IFarmRenderer, IFarmSprites, IFarmView } from "./farmRenderer";
import { type IGpu, readyGpu } from "./gpuDevice";
import { drawScaledDown } from "./scaleDown";
import {
  createSpriteScene,
  drawSprites,
  type ISpriteScene,
  releaseSpriteScene,
  uploadMovingParts,
  uploadSprites,
} from "./spriteScene";

type TImages = readonly CanvasImageSource[];

// images are the loaded images that go in the atlas texture. The renderer
// does nothing until the GPU is ready.
export function createWebGpuRenderer(
  canvas: HTMLCanvasElement,
  images: Accessor<TImages | undefined>,
): IFarmRenderer {
  let context: GPUCanvasContext | undefined;
  let gpuScene: ISpriteScene | undefined;
  let sprites: IFarmSprites | undefined;
  let shownTime: number | undefined;
  // undefined when the canvas is the size of the view, so the sprites draw
  // straight into it.
  let scaledView: IFarmView | undefined;
  let isDisposed = false;

  function getContext() {
    if (context === undefined) {
      const made = canvas.getContext("webgpu");

      if (made === null) {
        throw new Error(
          "The farm canvas gives no WebGPU context. Does it have another context?",
        );
      }

      context = made;
    }

    return context;
  }

  function draw(scene: ISpriteScene, time: number) {
    if (canvas.width > 0 && canvas.height > 0) {
      const output = getContext().getCurrentTexture();

      if (scaledView === undefined) {
        drawSprites(scene, output.createView(), canvas, time);
      } else {
        drawScaledDown(scene.device, output, scaledView, (target, fullSize) => {
          drawSprites(scene, target, fullSize, time);
        });
      }
    }
  }

  function release() {
    if (gpuScene !== undefined) {
      releaseSpriteScene(gpuScene);
      gpuScene = undefined;
    }
  }

  // A new device cannot use the buffers and textures of a lost one, so all of
  // them are made again, and the last frame draws again.
  function useGpu(gpu: IGpu | undefined, atlasImages: TImages | undefined) {
    if (gpu === undefined || atlasImages === undefined) {
      release();
      return;
    }

    if (
      gpuScene?.generation === gpu.generation &&
      gpuScene.images === atlasImages
    ) {
      return;
    }

    release();
    getContext().configure({
      alphaMode: "premultiplied",
      device: gpu.device,
      format: gpu.format,
    });
    gpuScene = createSpriteScene(
      gpu,
      gpu.format,
      atlasImages,
      sprites?.sheets ?? [],
    );

    if (sprites !== undefined) {
      uploadSprites(gpuScene, sprites);
    }

    if (shownTime !== undefined) {
      draw(gpuScene, shownTime);
    }
  }

  const stopWatching = createRoot((dispose) => {
    createEffect(
      on([readyGpu, images], ([gpu, atlasImages]) => {
        useGpu(gpu, atlasImages);
      }),
    );

    return dispose;
  });

  function checkLive(method: keyof IFarmRenderer) {
    if (isDisposed) {
      throw new Error(`The farm renderer got ${method} after dispose.`);
    }
  }

  return {
    dispose() {
      checkLive("dispose");
      isDisposed = true;
      stopWatching();
      release();
      context?.unconfigure();
      sprites = undefined;
    },
    render(time) {
      checkLive("render");
      shownTime = time;

      if (gpuScene !== undefined) {
        draw(gpuScene, time);
      }
    },
    setScene(next) {
      checkLive("setScene");
      sprites = next;

      if (gpuScene !== undefined) {
        uploadSprites(gpuScene, next);
      }
    },
    setView(view, canvasSize = view) {
      checkLive("setView");

      const width = Math.ceil(canvasSize.width);
      const height = Math.ceil(canvasSize.height);
      const isFullSize =
        width === Math.ceil(view.width) && height === Math.ceil(view.height);

      scaledView = isFullSize
        ? undefined
        : { height: view.height, width: view.width };

      if (canvas.width !== width) {
        canvas.width = width;
      }

      if (canvas.height !== height) {
        canvas.height = height;
      }
    },
    updateMoving(list, parts) {
      checkLive("updateMoving");

      if (list !== sprites?.map && list !== sprites?.plan) {
        throw new Error("updateMoving got a list that is not in the scene.");
      }

      if (gpuScene !== undefined) {
        uploadMovingParts(gpuScene, list, parts);
      }
    },
  };
}
