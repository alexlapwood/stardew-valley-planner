import { createEffect, createMemo, createResource, onCleanup } from "solid-js";

import type { IFarmRenderer, IFarmSprites } from "../../../gpu/farmRenderer";
import { getSeasonName } from "../../../helpers/date";
import { createDeviceSize, isSameSize } from "../../../helpers/deviceSize";
import {
  loadFarmMap,
  loadOneSeasonScene,
  type TFarmId,
} from "../../../helpers/farmMapLoader";
import { createFarmRenderer } from "../../../state/farmRenderer";
import { getNewPlanData, makePreviewScene } from "./FarmPreview.canvas";
import { fitStyle, fitToBox } from "./FarmPreview.fit";

interface IProps {
  farm: TFarmId;
  images: HTMLImageElement[];
}

async function loadPreview(farm: TFarmId) {
  try {
    const newPlan = getNewPlanData(farm, await loadFarmMap(farm));
    const scene = await loadOneSeasonScene(farm, getSeasonName(newPlan.date));

    return { newPlan, scene };
  } catch (error) {
    console.error(
      `Could not load the ${farm} farm map for its preview.`,
      error,
    );
    throw error;
  }
}

// The canvas has 1 pixel for each device pixel of the farm on screen, so a
// browser scale does not blur it. The renderer draws the preview again by
// itself on a new GPU device, so the preview draws only when it loads and when
// its size on screen changes.
export default function FarmPreview(props: IProps) {
  let box: HTMLDivElement | undefined;
  let renderer: IFarmRenderer | undefined;
  let sentSprites: IFarmSprites | undefined;

  const [preview] = createResource(() => props.farm, loadPreview);
  const boxSize = createDeviceSize(() => box);

  const previewScene = createMemo(() => {
    const loaded = preview.error === undefined ? preview() : undefined;

    return loaded === undefined
      ? undefined
      : makePreviewScene(loaded.scene, loaded.newPlan, props.images);
  });

  const canvasSize = createMemo(
    () => {
      const size = boxSize();
      const scene = previewScene();

      return size === undefined || scene === undefined
        ? undefined
        : fitToBox(size, scene.view);
    },
    undefined,
    { equals: isSameSize },
  );

  const canvasStyle = () => {
    const size = boxSize();
    const canvas = canvasSize();

    return size === undefined || canvas === undefined
      ? {}
      : fitStyle(canvas, size);
  };

  createEffect(() => {
    const scene = previewScene();
    const size = canvasSize();

    if (renderer === undefined || scene === undefined || size === undefined) {
      return;
    }

    if (scene.sprites !== sentSprites) {
      renderer.setScene(scene.sprites);
      sentSprites = scene.sprites;
    }

    renderer.setView(scene.view, size);
    renderer.render(0);
  });

  onCleanup(() => {
    renderer?.dispose();
  });

  return (
    <div class="FarmPreview" ref={box}>
      <canvas
        class="FarmPreview--canvas"
        data-testid={`farm-preview-${props.farm}`}
        ref={(canvas) => {
          renderer = createFarmRenderer(canvas);
        }}
        style={canvasStyle()}
      />
    </div>
  );
}
