import {
  createSpriteList,
  type ISprite,
  type ISpriteTarget,
  tickSprites,
} from "../helpers/sprites";
import { createFarmRenderer } from "../state/farmRenderer";
import { installTestRenderer } from "./testRenderer";
import { drawCallsOf } from "./testSprites";

const image = document.createElement("canvas");
const canvas = document.createElement("canvas");

const spriteAt = (x: number, sx = 0): ISprite => ({
  height: 16,
  image,
  source: [sx, 0, 16, 16],
  width: 16,
  x,
  y: 0,
});

// A sprite whose source moves 16 px for each 100 ms.
const flame = (target: ISpriteTarget, x: number) => (time?: number) => {
  target.add(spriteAt(x, Math.floor((time ?? 0) / 100) * 16));
};

function makeScene() {
  const map = createSpriteList("map");
  const plan = createSpriteList("plan");

  map.target.add(spriteAt(0));
  plan.target.moving(flame(plan.target, 16), 0, 2);
  plan.target.add(spriteAt(32));

  return { map: map.list, plan: plan.list, sheets: [] };
}

// The place x and the source x of each sprite.
const placesOf = (sprites: readonly ISprite[]) =>
  drawCallsOf(sprites).map(([, sx, , , , dx]) => `${dx}:${sx}`);

const renderers = installTestRenderer();

const drawn = () => placesOf(renderers.last().drawn());

describe("installTestRenderer", () => {
  it("puts a new fake in place of each farm renderer, for each test", () => {
    expect(renderers.renderers).toEqual([]);

    const renderer = createFarmRenderer(canvas);

    expect(renderers.renderers).toEqual([renderer]);
    expect(renderers.last().canvas).toBe(canvas);
  });

  it("throws when the test made no renderer", () => {
    expect(() => renderers.last()).toThrow("no farm renderer");
  });

  it("records the calls in their order", () => {
    const renderer = createFarmRenderer(canvas);
    const scene = makeScene();

    renderer.setView({ height: 32, width: 48 });
    renderer.setScene(scene);
    renderer.render(0);
    renderer.updateMoving(scene.plan, scene.plan.moving);
    renderer.render(100);
    renderer.dispose();

    const fake = renderers.last();

    expect(fake.calls.map(({ method }) => method)).toEqual([
      "setView",
      "setScene",
      "render",
      "updateMoving",
      "render",
      "dispose",
    ]);
    expect(fake.callsOf("render").map(({ time }) => time)).toEqual([0, 100]);
    expect(fake.callsOf("setView")).toEqual([
      { method: "setView", view: { height: 32, width: 48 } },
    ]);
  });

  it("records a canvas size only when the view has one", () => {
    const renderer = createFarmRenderer(canvas);

    renderer.setView({ height: 32, width: 48 });
    renderer.setView({ height: 32, width: 48 }, { height: 9, width: 13 });

    expect(renderers.last().callsOf("setView")).toStrictEqual([
      { method: "setView", view: { height: 32, width: 48 } },
      {
        canvasSize: { height: 9, width: 13 },
        method: "setView",
        view: { height: 32, width: 48 },
      },
    ]);
  });

  it("draws the map, then the plan, as at the last render, with no empty sprites", () => {
    const renderer = createFarmRenderer(canvas);

    renderer.setScene(makeScene());

    expect(renderers.last().drawn()).toEqual([]);

    renderer.render(0);

    expect(drawn()).toEqual(["0:0", "16:0", "32:0"]);
  });

  it("shows a tick only after updateMoving and a render, as the GPU does", () => {
    const renderer = createFarmRenderer(canvas);
    const scene = makeScene();

    renderer.setScene(scene);
    renderer.render(0);

    tickSprites(scene.plan, 100);
    renderer.render(100);

    expect(drawn()).toContain("16:0");

    renderer.updateMoving(scene.plan, scene.plan.moving);

    expect(drawn()).toContain("16:0");

    renderer.render(100);

    expect(drawn()).toEqual(["0:0", "16:16", "32:0"]);
  });

  it("uploads only the lists of a new scene that are new objects", () => {
    const renderer = createFarmRenderer(canvas);
    const scene = makeScene();
    const map = createSpriteList("map");

    map.target.add(spriteAt(64));
    renderer.setScene(scene);
    tickSprites(scene.plan, 100);
    renderer.setScene({ ...scene, map: map.list });
    renderer.render(100);

    expect(drawn()).toEqual(["64:0", "16:0", "32:0"]);
  });

  it("throws for an update of a list that is not in the scene, and for a call after dispose", () => {
    const renderer = createFarmRenderer(canvas);
    const scene = makeScene();

    renderer.setScene(scene);

    expect(() => {
      renderer.updateMoving(makeScene().plan, []);
    }).toThrow("not in the scene");

    renderer.dispose();

    expect(() => {
      renderer.render(0);
    }).toThrow("after dispose");
  });
});
