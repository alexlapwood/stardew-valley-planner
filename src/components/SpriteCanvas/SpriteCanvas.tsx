import { createEffect, onCleanup, untrack } from "solid-js";

import type { IFarmRenderer } from "../../gpu/farmRenderer";
import { createSpriteList, type ISpriteList } from "../../helpers/sprites";
import { createFarmRenderer } from "../../state/farmRenderer";

interface IProps {
  height: number;
  ref?: (canvas: HTMLCanvasElement) => void;
  sprites: ISpriteList;
  width: number;
}

const noMap = createSpriteList("map").list;
const noSheets: readonly CanvasImageSource[] = [];

// The canvas has 1 pixel for each sprite pixel, and the pixelated
// image-rendering of the page grows it as it grows the CSS icons beside it.
// The renderer draws the last frame again by itself on a new GPU device, so
// the canvas draws only when its sprites change.
export default function SpriteCanvas(props: IProps) {
  let renderer: IFarmRenderer | undefined;

  createEffect(() => {
    if (renderer === undefined) {
      return;
    }

    renderer.setScene({ map: noMap, plan: props.sprites, sheets: noSheets });
    renderer.setView({ height: props.height, width: props.width });
    renderer.render(0);
  });

  onCleanup(() => {
    renderer?.dispose();
  });

  return (
    <canvas
      ref={(canvas) => {
        renderer = untrack(() => createFarmRenderer(canvas));
        props.ref?.(canvas);
      }}
      style={{
        display: "inline-block",
        height: `${props.height}px`,
        "vertical-align": "top",
        width: `${props.width}px`,
      }}
    />
  );
}
