import { items } from "../data/game/items.json";
import { renderCrabPotSplashes } from "./renderCrabPot";

const itemsImage = {} as CanvasImageSource;
const frames = items.crab_pot.skins.crab_pot?.splash?.frames ?? [];

const water = {
  farm: { tints: {} },
  image: {} as CanvasImageSource,
};

function pot(x: number, more: Partial<IInstalledEquipment> = {}) {
  const installed: IInstalledEquipment = {
    dateInstalled: 0,
    equipmentId: "crab_pot",
    skin: "crab_pot",
    type: "equipment",
    x,
    y: 20,
    ...more,
  };

  return { 20: { [x]: [installed] } };
}

// Each step is a draw with its source rect, canvas rect and alpha, or a move
// of the canvas.
function stepsOf(equipment: IFarmEquipment, time?: number, date = 0) {
  const steps: unknown[][] = [];
  const saved: number[] = [];
  const context = {
    drawImage: (image: CanvasImageSource, ...args: unknown[]) => {
      steps.push([image === itemsImage, ...args, context.globalAlpha]);
    },
    globalAlpha: 1,
    restore: () => {
      context.globalAlpha = saved.pop() ?? 1;
    },
    save: () => {
      saved.push(context.globalAlpha);
    },
    scale: (x: number, y: number) => {
      steps.push(["scale", x, y]);
    },
    translate: (x: number, y: number) => {
      steps.push(["translate", x, y]);
    },
  };

  renderCrabPotSplashes(
    context as unknown as CanvasRenderingContext2D,
    itemsImage,
    equipment,
    { date, time, water },
  );

  return { alpha: context.globalAlpha, steps };
}

// In column 0, the splash starts at 2350 ms, and 40 updates later it shows
// frame 4 at alpha 0.6, 14 pixels wide. In column 10, it starts at 2800 ms.
describe("renderCrabPotSplashes", () => {
  it("draws the splash of a crab pot in its box at its alpha, from its top-left or flipped in place (SV › CrabPot.draw)", () => {
    const { alpha, steps } = stepsOf(pot(0), Math.ceil((181 * 1000) / 60));
    const [, flip] = steps[1] as [string, number];
    const left = flip === -1 ? 1 + 14 : 1;

    expect(steps).toEqual([
      ["translate", left, 328],
      ["scale", flip, 1],
      [true, ...(frames[4] ?? []), 0, 0, 14, 14, expect.closeTo(0.6)],
    ]);
    expect(alpha).toBe(1);
  });

  it("draws a splash for each crab pot on the ground that shows its splash", () => {
    const equipment = { 20: { ...pot(0)[20], ...pot(10)[20] } };

    expect(stepsOf(equipment, 2350).steps).toHaveLength(3);
    expect(stepsOf(equipment, 2800).steps).toHaveLength(6);
  });

  it.each([
    ["with no time", pot(0), undefined, 0],
    ["for a crab pot in a holder", pot(0, { slot: "held" }), 2350, 0],
    ["before the crab pot goes down", pot(0, { dateInstalled: 3 }), 2350, 2],
    ["between 2 splashes", pot(0), 2349, 0],
  ])("draws no splash %s", (_, equipment, time, date) => {
    expect(stepsOf(equipment, time, date).steps).toEqual([]);
  });
});
