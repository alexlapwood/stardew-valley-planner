import { render, screen } from "@solidjs/testing-library";

import NoWebGpu from "./NoWebGpu";

const letterCounts = (container: HTMLElement) =>
  Array.from(
    container.querySelectorAll(".BigText"),
    (text) => text.querySelectorAll(".sprite").length,
  );

describe("<NoWebGpu />", () => {
  it("says that the browser cannot draw the farm, and what to do", () => {
    render(() => <NoWebGpu />);

    expect(screen.getByRole("alert").getAttribute("aria-label")).toBe(
      "This browser cannot draw the farm. The planner needs WebGPU. Update your device's browser.",
    );
  });

  it("draws the title next to a 🌾, and the body under it", () => {
    const { container } = render(() => <NoWebGpu />);

    expect(letterCounts(container)).toEqual([
      "This browser cannot draw the farm".length,
      "The planner needs WebGPU. Update your device's browser.".length,
    ]);
    expect(container.querySelector(".NoWebGpu--title")?.textContent).toBe("🌾");
  });
});
