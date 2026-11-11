import { equipmentForRegion } from "./equipmentPlacement";
import { createRandomPicker, type TRandomSlot } from "./randomPicker";

vi.mock("../data/game/items.json", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../data/game/items.json")>();
  const { withPlantAndFlames } =
    await import("../__mocks__/testPlantAndFlames");

  return { ...original, items: withPlantAndFlames(original.items) };
});

const row = { x1: 2, x2: 5, y1: 3, y2: 3 };

// Each pick is the x of the tile and a step for its slot, so a test can tell
// the picks apart.
const slotSteps = { bottom: 0, middle: 10, top: 20, variant: 0 };
const pickOfX = vi.fn(
  (x: number, _y: number, slot: TRandomSlot) => x + slotSteps[slot],
);

const byX = <T extends IFarmTile>(things: T[]) =>
  things.toSorted((a, b) => a.x - b.x);

describe("equipmentForRegion", () => {
  beforeEach(() => {
    pickOfX.mockClear();
  });

  it("gives each cactus of a drag its own parts, each from the count of its kind", () => {
    const cacti = equipmentForRegion(
      { id: "cactus", type: "equipment" },
      row,
      4,
      pickOfX,
    );

    expect(byX(cacti).map(({ parts, x }) => ({ parts, x }))).toEqual(
      [2, 3, 4, 5].map((x) => ({
        parts: { bottom: x, middle: x + 10, top: x + 20 },
        x,
      })),
    );
    expect(pickOfX).toHaveBeenCalledWith(2, 3, "bottom", 16);
    expect(pickOfX).toHaveBeenCalledWith(2, 3, "middle", 24);
    expect(pickOfX).toHaveBeenCalledWith(2, 3, "top", 24);
    cacti.forEach((cactus) => {
      expect(cactus).not.toHaveProperty("variant");
    });
  });

  it("puts down the cactus parts that the hand showed on the tile", () => {
    const { pick } = createRandomPicker();
    const cactus: ISelectedItem = { id: "cactus", type: "equipment" };
    const shown = equipmentForRegion(cactus, row, 4, pick);

    expect(equipmentForRegion(cactus, row, 4, pick)).toEqual(shown);
  });

  it("gives a Stepping Stone a variant from its 16, and no parts", () => {
    const [stone] = equipmentForRegion(
      { id: "flooring", skin: "stepping_stone_path", type: "equipment" },
      row,
      4,
      pickOfX,
    );

    expect(pickOfX).toHaveBeenCalledWith(2, 3, "variant", 16);
    expect(pickOfX).toHaveBeenCalledTimes(4);
    expect(stone).toHaveProperty("variant", stone.x);
    expect(stone).not.toHaveProperty("parts");
  });

  it("gives no random look to a thing with 1 look", () => {
    const [keg] = equipmentForRegion(
      { id: "keg", type: "equipment" },
      row,
      4,
      pickOfX,
    );

    expect(keg).not.toHaveProperty("variant");
    expect(keg).not.toHaveProperty("parts");
    expect(pickOfX).not.toHaveBeenCalled();
  });
});
