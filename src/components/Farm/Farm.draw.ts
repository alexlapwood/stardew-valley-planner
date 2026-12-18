import {
  type Accessor,
  createEffect,
  createMemo,
  createRenderEffect,
  onCleanup,
  untrack,
} from "solid-js";

import type { IFarmRenderer, IFarmView } from "../../gpu/farmRenderer";
import type { IMapSlots } from "../../helpers/mapSlots";
import {
  createSpriteList,
  type IMovingPart,
  type ISpriteList,
  type ISpriteTarget,
  type TSpriteClock,
  tickSprites,
} from "../../helpers/sprites";
import { createFarmRenderer } from "../../state/farmRenderer";
import { drawMap, drawPlan, type IFarmCanvasState } from "./Farm.canvas";

type TPlanState = Omit<IFarmCanvasState, "scene" | "time">;

type TDrawList = (target: ISpriteTarget, time: number) => void;

interface IBuild {
  draw: TDrawList;
  list: ISpriteList;
  time: number;
}

// The list that the renderer has. A tick changes its sprites in place, and a
// tick with no room gives a new list from the draw of the same build.
interface IShownList {
  build: IBuild;
  list: ISpriteList;
  time: number;
}

interface IListStep {
  isNew: boolean;
  parts: readonly IMovingPart[];
  shown: IShownList;
}

interface IFarmDrawOptions {
  farmMap: Accessor<IFarmMap | undefined>;
  mapSlots: Accessor<IMapSlots>;
  mapTime: Accessor<number>;
  plan: Accessor<TPlanState>;
  planTime: Accessor<number>;
  scene: Accessor<IFarmScene | undefined>;
}

function buildList(clock: TSpriteClock, draw: TDrawList, time: number): IBuild {
  const { list, target } = createSpriteList(clock);

  draw(target, time);

  return { draw, list, time };
}

// The build reads its clock untracked, because a tick of the clock changes
// only the moving parts.
function createListBuild(
  clock: TSpriteClock,
  time: Accessor<number>,
  draw: Accessor<TDrawList | undefined>,
) {
  return createMemo(() => {
    const drawList = draw();

    return drawList === undefined
      ? undefined
      : buildList(clock, drawList, untrack(time));
  });
}

function stepList(
  clock: TSpriteClock,
  shown: IShownList | undefined,
  build: IBuild,
  time: number,
): IListStep {
  const current: IShownList =
    shown?.build === build
      ? shown
      : { build, list: build.list, time: build.time };
  const isNew = current !== shown;

  if (current.time === time) {
    return { isNew, parts: [], shown: current };
  }

  const parts = tickSprites(current.list, time);

  if (parts === "rebuild") {
    const { list } = buildList(clock, build.draw, time);

    return { isNew: true, parts: [], shown: { build, list, time } };
  }

  return { isNew, parts, shown: { ...current, time } };
}

const viewOf = (map: IFarmMap | undefined): IFarmView => ({
  height: (map?.height ?? 0) * 16,
  width: (map?.width ?? 0) * 16,
});

function showSteps(
  renderer: IFarmRenderer,
  scene: IFarmScene,
  map: IListStep,
  plan: IListStep,
) {
  if (map.isNew || plan.isNew) {
    renderer.setScene({
      map: map.shown.list,
      plan: plan.shown.list,
      sheets: scene.sheets,
    });
  }

  [map, plan].forEach(({ isNew, parts, shown }) => {
    if (!isNew && parts.length > 0) {
      renderer.updateMoving(shown.list, parts);
    }
  });
}

// The renderer is made 1 time: the factory is a signal, and a new renderer
// would make all its GPU things again.
export function createFarmDrawing(
  canvas: HTMLCanvasElement,
  options: IFarmDrawOptions,
) {
  const renderer = untrack(() => createFarmRenderer(canvas));

  onCleanup(() => {
    renderer.dispose();
  });

  // A render effect runs before the effects of the same change, so a new size
  // does not clear the canvas after its draw.
  createRenderEffect(() => {
    renderer.setView(viewOf(options.farmMap()));
  });

  const mapBuild = createListBuild("map", options.mapTime, () => {
    const scene = options.scene();
    const slots = options.mapSlots();

    return scene === undefined
      ? undefined
      : (target, time) => {
          drawMap(target, scene, time, slots);
        };
  });

  const planBuild = createListBuild("plan", options.planTime, () => {
    const scene = options.scene();
    const state = options.plan();

    return scene === undefined
      ? undefined
      : (target, time) => {
          drawPlan(target, { ...state, scene, time });
        };
  });

  let shownMap: IShownList | undefined;
  let shownPlan: IShownList | undefined;

  createEffect(() => {
    const scene = options.scene();
    const builtMap = mapBuild();
    const builtPlan = planBuild();
    const mapTime = options.mapTime();
    const planTime = options.planTime();

    if (
      scene === undefined ||
      builtMap === undefined ||
      builtPlan === undefined
    ) {
      return;
    }

    untrack(() => {
      const map = stepList("map", shownMap, builtMap, mapTime);
      const plan = stepList("plan", shownPlan, builtPlan, planTime);

      shownMap = map.shown;
      shownPlan = plan.shown;
      showSteps(renderer, scene, map, plan);
      renderer.render(planTime);
    });
  });
}
