import type {
  ICanvasSize,
  IFarmRenderer,
  IFarmSprites,
  IFarmView,
} from "../gpu/farmRenderer";
import {
  emptySprite,
  type IMovingPart,
  type ISprite,
  type ISpriteList,
} from "../helpers/sprites";
import {
  resetFarmRendererFactory,
  setFarmRendererFactory,
} from "../state/farmRenderer";

export type TRendererCall =
  | { list: ISpriteList; method: "updateMoving"; parts: readonly IMovingPart[] }
  | { method: "dispose" }
  | { method: "render"; time: number }
  | { method: "setScene"; sprites: IFarmSprites }
  | { canvasSize?: ICanvasSize; method: "setView"; view: IFarmView };

type TMethod = TRendererCall["method"];

export interface ITestRenderer extends IFarmRenderer {
  readonly calls: readonly TRendererCall[];
  callsOf<TName extends TMethod>(
    method: TName,
  ): Extract<TRendererCall, { method: TName }>[];
  readonly canvas: HTMLCanvasElement;
  drawn(): ISprite[];
}

// The GPU keeps its own copy of the sprites, so the fake does too: a tick
// that does not go to updateMoving does not show, as on the real canvas.
function createTestRenderer(canvas: HTMLCanvasElement): ITestRenderer {
  const calls: TRendererCall[] = [];
  let scene: IFarmSprites | undefined;
  let map: ISprite[] = [];
  let plan: ISprite[] = [];
  let shown: readonly ISprite[] = [];
  let disposed = false;

  const record = (call: TRendererCall) => {
    if (disposed) {
      throw new Error(`The farm renderer got ${call.method} after dispose.`);
    }

    calls.push(call);
  };

  const uploadOf = (list: ISpriteList) => {
    if (list === scene?.map) {
      return map;
    }

    if (list === scene?.plan) {
      return plan;
    }

    throw new Error("updateMoving got a list that is not in the scene.");
  };

  return {
    calls,
    callsOf: <TName extends TMethod>(method: TName) =>
      calls.filter(
        (call): call is Extract<TRendererCall, { method: TName }> =>
          call.method === method,
      ),
    canvas,
    dispose() {
      record({ method: "dispose" });
      disposed = true;
    },
    drawn: () => shown.filter((sprite) => sprite !== emptySprite),
    render(time) {
      record({ method: "render", time });
      shown = [...map, ...plan];
    },
    setScene(sprites) {
      record({ method: "setScene", sprites });

      if (sprites.map !== scene?.map) {
        map = [...sprites.map.sprites];
      }

      if (sprites.plan !== scene?.plan) {
        plan = [...sprites.plan.sprites];
      }

      scene = sprites;
    },
    setView(view, canvasSize) {
      record(
        canvasSize === undefined
          ? { method: "setView", view: { ...view } }
          : {
              canvasSize: { ...canvasSize },
              method: "setView",
              view: { ...view },
            },
      );
    },
    updateMoving(list, parts) {
      record({ list, method: "updateMoving", parts: [...parts] });

      const upload = uploadOf(list);

      parts.forEach(({ count, start }) => {
        upload.splice(
          start,
          count,
          ...list.sprites.slice(start, start + count),
        );
      });
    },
  };
}

export interface ITestRenderers {
  last(): ITestRenderer;
  readonly renderers: readonly ITestRenderer[];
}

// Each test of the file or describe gets new fakes in place of the farm's
// renderers.
export function installTestRenderer(): ITestRenderers {
  const renderers: ITestRenderer[] = [];

  beforeEach(() => {
    renderers.length = 0;
    setFarmRendererFactory((canvas) => {
      const renderer = createTestRenderer(canvas);

      renderers.push(renderer);

      return renderer;
    });
  });

  afterEach(() => {
    resetFarmRendererFactory();
  });

  return {
    last() {
      const renderer = renderers.at(-1);

      if (renderer === undefined) {
        throw new Error("The test made no farm renderer.");
      }

      return renderer;
    },
    renderers,
  };
}
