import type { IFarmRenderer } from "../gpu/farmRenderer";
import { createSpriteList } from "../helpers/sprites";
import {
  createFarmRenderer,
  resetFarmRendererFactory,
  setFarmRendererFactory,
} from "./farmRenderer";

const canvas = document.createElement("canvas");

function useEachMethod(renderer: IFarmRenderer) {
  const { list } = createSpriteList("plan");

  renderer.setView({ height: 16, width: 16 });
  renderer.setScene({ map: list, plan: list, sheets: [] });
  renderer.updateMoving(list, []);
  renderer.render(0);
  renderer.dispose();
}

afterEach(() => {
  resetFarmRendererFactory();
  vi.restoreAllMocks();
});

describe("createFarmRenderer", () => {
  it("makes a WebGPU renderer, which does not touch the canvas while no GPU is ready, when no factory is set", () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext");

    expect(() => {
      useEachMethod(createFarmRenderer(canvas));
    }).not.toThrow();
    expect(getContext).not.toHaveBeenCalled();
  });

  it("makes each renderer with the factory that is set, until a reset", () => {
    const made: HTMLCanvasElement[] = [];
    const renderer = createFarmRenderer(canvas);

    setFarmRendererFactory((target) => {
      made.push(target);

      return renderer;
    });

    expect(createFarmRenderer(canvas)).toBe(renderer);
    expect(made).toEqual([canvas]);

    resetFarmRendererFactory();

    expect(createFarmRenderer(canvas)).not.toBe(renderer);
    expect(made).toHaveLength(1);
  });
});
