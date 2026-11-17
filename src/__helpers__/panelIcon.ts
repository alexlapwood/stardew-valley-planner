const toPixels = (value: string) => Number(value.replace(/px$/u, ""));

// The left, top, width and height in the slot of a visible box that is given
// from the top-left of the look.
export function drawnBox(
  slot: Element | null | undefined,
  [x, y, width, height]: TSpriteRect,
) {
  const look = slot?.firstElementChild;

  if (!(look instanceof HTMLElement)) {
    throw new TypeError("The slot has no look.");
  }

  const scale = Number(
    /scale\((?<scale>[\d.]+)\)/u.exec(look.style.transform)?.groups?.scale,
  );

  return [
    toPixels(look.style.left) + x * scale,
    toPixels(look.style.top) + y * scale,
    width * scale,
    height * scale,
  ];
}
