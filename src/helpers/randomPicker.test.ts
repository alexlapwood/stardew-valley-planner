import { createRandomPicker } from "./randomPicker";

function sequence(...values: number[]) {
  let index = 0;

  return vi.fn(() => {
    const value = values[index % values.length];
    index += 1;

    return value;
  });
}

describe("createRandomPicker", () => {
  it("picks a number from 0 to the count, 1 time for each slot of a tile", () => {
    const random = sequence(0.5, 1 - 2 ** -20);
    const { pick } = createRandomPicker(random);

    expect(pick(3, 4, "variant", 16)).toBe(8);
    expect(pick(3, 4, "variant", 16)).toBe(8);
    expect(pick(5, 4, "top", 24)).toBe(23);
    expect(random).toHaveBeenCalledTimes(2);
  });

  it("keeps the picks of 1 slot apart from the picks of another on the same tile, also with the same count", () => {
    const random = sequence(0.25, 0.75);
    const { pick } = createRandomPicker(random);

    expect(pick(3, 4, "top", 24)).toBe(6);
    expect(pick(3, 4, "middle", 24)).toBe(18);
    expect(pick(3, 4, "top", 24)).toBe(6);
    expect(pick(3, 4, "middle", 24)).toBe(18);
  });

  it("keeps a floor look that a tile got apart from the bottom of a cactus on the tile", () => {
    const { pick } = createRandomPicker(sequence(0.25, 0.75));

    expect(pick(3, 4, "variant", 16)).toBe(4);
    expect(pick(3, 4, "bottom", 16)).toBe(12);
  });

  it("picks again for a count that is not the count of the pick", () => {
    const { pick } = createRandomPicker(sequence(0.5, 0.25));

    expect(pick(3, 4, "top", 24)).toBe(12);
    expect(pick(3, 4, "top", 8)).toBe(2);
  });

  it("picks again after a reset", () => {
    const { pick, reset } = createRandomPicker(sequence(0.25, 0.5));

    expect(pick(3, 4, "variant", 16)).toBe(4);

    reset();

    expect(pick(3, 4, "variant", 16)).toBe(8);
  });
});
