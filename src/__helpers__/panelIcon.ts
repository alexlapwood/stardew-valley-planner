const toPixels = (value: string) => Number(value.replace(/px$/u, ""));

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
