import { getItemIconLooks } from "./itemIconLooks";

describe("getItemIconLooks", () => {
  it("gives the same looks of a row each time, so that the row does not make them again", () => {
    const looks = getItemIconLooks("shirt");

    expect(looks.length).toBeGreaterThan(1);
    expect(getItemIconLooks("shirt")).toBe(looks);
  });
});
