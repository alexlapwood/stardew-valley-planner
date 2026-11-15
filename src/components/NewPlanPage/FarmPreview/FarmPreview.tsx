import { createEffect, createResource } from "solid-js";

import { getSeasonName } from "../../../helpers/date";
import {
  loadFarmMap,
  loadOneSeasonScene,
  type TFarmId,
} from "../../../helpers/farmMapLoader";
import { drawFarmPreview, getNewPlanData } from "./FarmPreview.canvas";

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

export default function FarmPreview(props: IProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  const [preview] = createResource(() => props.farm, loadPreview);

  const loadedPreview = () =>
    preview.error === undefined ? preview() : undefined;

  createEffect(() => {
    const current = loadedPreview();

    if (canvasRef !== undefined && current !== undefined) {
      drawFarmPreview(canvasRef, current.scene, current.newPlan, props.images);
    }
  });

  return (
    <canvas
      class="FarmPreview"
      data-testid={`farm-preview-${props.farm}`}
      ref={canvasRef}
    />
  );
}
