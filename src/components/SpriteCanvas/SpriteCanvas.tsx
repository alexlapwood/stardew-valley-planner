import { createEffect } from "solid-js";

import { drawSprite } from "../../helpers/atlas";
import type { ISpriteSource } from "../../helpers/spriteCopies";

interface IProps {
  height: number;
  ref?: (canvas: HTMLCanvasElement) => void;
  sources: readonly ISpriteSource[];
  width: number;
}

export default function SpriteCanvas(props: IProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  createEffect(() => {
    const context = canvasRef?.getContext("2d");

    if (context === undefined || context === null) {
      return;
    }

    context.clearRect(0, 0, props.width, props.height);
    props.sources.forEach(({ image, sprite }) => {
      drawSprite(context, image, sprite, 0, 0);
    });
  });

  return (
    <canvas
      height={props.height}
      ref={(canvas) => {
        canvasRef = canvas;
        props.ref?.(canvas);
      }}
      style={{
        display: "inline-block",
        height: `${props.height}px`,
        "vertical-align": "top",
        width: `${props.width}px`,
      }}
      width={props.width}
    />
  );
}
