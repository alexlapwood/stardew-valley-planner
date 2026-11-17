import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";

import {
  defaultBrushColor,
  getBrushSwatch,
  type TPaintChoices,
  toBrushColors,
} from "../../../../helpers/paintBrush";
import PaintMenu from "./PaintMenu";

function renderPaintMenu() {
  const [choices, setChoices] = createSignal<TPaintChoices>({});

  render(() => <PaintMenu changeChoices={setChoices} choices={choices()} />);

  return () => toBrushColors(choices());
}

const slider = (regionId: string, channel: string) =>
  screen.getByTestId<HTMLInputElement>(`paint-slider--${regionId}--${channel}`);

const sliderValues = (regionId: string) =>
  ["hue", "saturation", "lightness"].map(
    (channel) => slider(regionId, channel).value,
  );

const noPaintBox = (regionId: string) =>
  screen.getByTestId<HTMLInputElement>(`paint-no-paint--${regionId}`);

const swatch = (regionId: string) =>
  screen.getByTestId(`paint-swatch--${regionId}`);

function moveSlider(regionId: string, channel: string, value: number) {
  fireEvent.input(slider(regionId, channel), { target: { value } });
}

describe('the "No paint" box of a region', () => {
  it("takes the paint off the region and hides its swatch, and does not move its sliders or touch the other regions", () => {
    const colors = renderPaintMenu();

    moveSlider("Building", "hue", 90);
    moveSlider("Roof", "hue", 200);
    moveSlider("Roof", "saturation", 30);
    moveSlider("Roof", "lightness", 80);
    fireEvent.click(noPaintBox("Roof"));

    expect(colors()).toEqual({
      Building: { hue: 90, lightness: 50, saturation: 75 },
    });
    expect(noPaintBox("Roof").checked).toBe(true);
    expect(swatch("Roof").classList).toContain("hidden");
    expect(sliderValues("Roof")).toEqual(["200", "30", "80"]);
  });

  it("paints the region in the colour of the sliders when it is unticked, and does not move them", () => {
    const colors = renderPaintMenu();
    const trim = { hue: 45, lightness: 20, saturation: 60 };

    moveSlider("Trim", "hue", trim.hue);
    moveSlider("Trim", "saturation", trim.saturation);
    moveSlider("Trim", "lightness", trim.lightness);
    fireEvent.click(noPaintBox("Trim"));
    fireEvent.click(noPaintBox("Trim"));

    expect(colors()).toEqual({ Trim: trim });
    expect(noPaintBox("Trim").checked).toBe(false);
    expect(sliderValues("Trim")).toEqual(["45", "60", "20"]);
    expect(swatch("Trim").classList).not.toContain("hidden");
    expect(swatch("Trim").style.backgroundColor).toBe(getBrushSwatch(trim));
  });

  it("paints from the sliders that it keeps when a slider moves while it is ticked", () => {
    const colors = renderPaintMenu();

    moveSlider("Building", "hue", 300);
    fireEvent.click(noPaintBox("Building"));
    moveSlider("Building", "lightness", 10);

    expect(colors()).toEqual({
      Building: { hue: 300, lightness: 10, saturation: 75 },
    });
    expect(noPaintBox("Building").checked).toBe(false);
  });

  it("paints a region that the user has not touched in the colour where the game starts the sliders", () => {
    const colors = renderPaintMenu();

    fireEvent.click(noPaintBox("Roof"));

    expect(colors()).toEqual({ Roof: defaultBrushColor });
    expect(sliderValues("Roof")).toEqual(["0", "75", "50"]);
  });
});
