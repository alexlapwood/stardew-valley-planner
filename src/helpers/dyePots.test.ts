import {
  getDyeRgb,
  getDyeSliders,
  getDyeSwatch,
  getDyeTrackColours,
  hsvToRgb,
} from "./dyePots";

describe("the colour of the dye sliders (SV › ColorPicker.getSelectedColor, HsvToRgb)", () => {
  it.each([
    ["black, with all sliders at 0", [0, 0, 0], [0, 0, 0]],
    ["white, with no saturation", [0, 0, 100], [255, 255, 255]],
    ["grey, cut to a whole byte", [0, 0, 50], [127, 127, 127]],
    ["red, at the start of the hue slider", [0, 100, 100], [255, 0, 0]],
    [
      "nearly red at the end of the hue slider, which steps back to 359 degrees",
      [100, 100, 100],
      [255, 0, 4],
    ],
    ["a teal in the middle of all 3 sliders", [50, 50, 50], [63, 127, 127]],
    ["a green, with the bytes cut, not rounded", [25, 80, 60], [91, 153, 30]],
    ["a purple from a hue in the 5th sector", [70, 30, 90], [174, 160, 229]],
  ])("gives %s", (_, [hue, saturation, value], rgb) => {
    expect(getDyeRgb({ hue, saturation, value })).toEqual(rgb);
  });

  it("is the colour of the swatch", () => {
    expect(getDyeSwatch({ hue: 25, saturation: 80, value: 60 })).toBe(
      "rgb(91, 153, 30)",
    );
  });

  it("takes the hue in degrees and the saturation and value as shares, as the game's colour maths", () => {
    expect(hsvToRgb(360, 1, 1)).toEqual(hsvToRgb(359, 1, 1));
    expect(hsvToRgb(120, 1, 1)).toEqual([0, 255, 0]);
    expect(hsvToRgb(240, 0.5, 1)).toEqual([127, 127, 255]);
  });
});

describe("the sliders for a colour (SV › ColorPicker.setColor)", () => {
  it.each([
    ["white", [255, 255, 255], { hue: 0, saturation: 0, value: 100 }],
    ["black", [0, 0, 0], { hue: 0, saturation: 0, value: 0 }],
    ["red", [255, 0, 0], { hue: 0, saturation: 100, value: 100 }],
    [
      "a cream, cut down",
      [255, 235, 203],
      { hue: 10, saturation: 20, value: 100 },
    ],
    ["a teal", [63, 127, 127], { hue: 50, saturation: 50, value: 49 }],
  ] as const)("puts the sliders for %s", (_, colour, sliders) => {
    expect(getDyeSliders([...colour])).toEqual(sliders);
  });
});

describe("the tracks of the dye sliders (SV › ColorPicker.draw)", () => {
  const sliders = { hue: 50, saturation: 50, value: 50 };

  it("draws each track as 24 chunks", () => {
    expect(
      (["hue", "saturation", "value"] as const).map(
        (channel) => getDyeTrackColours(channel, sliders).length,
      ),
    ).toEqual([24, 24, 24]);
  });

  it("draws all the hues at 90% saturation and value, and the saturations and values of the colour", () => {
    expect(getDyeTrackColours("hue", sliders)[0]).toBe("rgb(229, 22, 22)");
    expect(getDyeTrackColours("saturation", sliders)[0]).toBe(
      "rgb(127, 127, 127)",
    );
    expect(getDyeTrackColours("value", sliders)[0]).toBe("rgb(0, 0, 0)");
    expect(getDyeTrackColours("value", sliders)[12]).toBe(
      getDyeSwatch(sliders),
    );
  });
});
