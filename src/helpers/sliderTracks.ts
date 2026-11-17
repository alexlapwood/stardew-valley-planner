export const toCssRgb = ([red, green, blue]: readonly number[]) =>
  `rgb(${red}, ${green}, ${blue})`;

export function getTrackGradient(colors: readonly string[]) {
  const width = 100 / colors.length;
  const stops = colors.map(
    (color, index) => `${color} ${index * width}% ${(index + 1) * width}%`,
  );

  return `linear-gradient(to right, ${stops.join(", ")})`;
}
