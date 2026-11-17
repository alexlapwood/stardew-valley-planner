import { chooseColor, getChosenColor } from "./colorChoice";

describe("the colour choice of a dye or a paint", () => {
  const sliders = { hue: 200, lightness: 30, saturation: 40 };

  it('keeps the sliders with "No dye" or "No paint", and colours with the sliders that the user moves', () => {
    const moved = { ...sliders, hue: 90 };
    const noColor = chooseColor({ isColored: true, sliders }, undefined);

    expect(chooseColor(undefined, undefined)).toBeUndefined();
    expect(noColor).toEqual({ isColored: false, sliders });
    expect(chooseColor(noColor, sliders)).toEqual({ isColored: true, sliders });
    expect(chooseColor(noColor, moved)).toEqual({
      isColored: true,
      sliders: moved,
    });
  });

  it("gives the sliders only of a choice with a colour", () => {
    expect(getChosenColor(undefined)).toBeUndefined();
    expect(getChosenColor({ isColored: false, sliders })).toBeUndefined();
    expect(getChosenColor({ isColored: true, sliders })).toBe(sliders);
  });
});
