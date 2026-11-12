// The things of a drag go on the tiles that are whole steps of (across, 0)
// and (shift, down) from the first thing.
export interface IGapPattern {
  across: number;
  down: number;
  shift: number;
}

const modulo = (value: number, divisor: number) =>
  ((value % divisor) + divisor) % divisor;

function greatestDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestDivisor(b, a % b);
}

export function isPatternOffset(
  { across, down, shift }: IGapPattern,
  dx: number,
  dy: number,
) {
  return (
    modulo(dy, down) === 0 && modulo(dx - (dy / down) * shift, across) === 0
  );
}

// The reach is 1 tile less than the pattern takes to come back to the same
// column and to the same row. Then each tile of a drag that is off the
// pattern has an earlier thing in reach, also in a drag of 1 row or of 1
// column, so the drag makes the whole pattern.
export function getGapReach({ across, down, shift }: IGapPattern) {
  const rowsToRepeat = across / greatestDivisor(across, modulo(shift, across));

  return { x: across - 1, y: down * rowsToRepeat - 1 };
}

// The square of the shortest distance between 2 things of the pattern. The
// shortest step is no longer than (across, 0), so it goes at most across
// tiles down.
export function getPatternSpacing({ across, down, shift }: IGapPattern) {
  const rows = Array.from(
    { length: Math.floor(across / down) },
    (_, index) => index + 1,
  );

  return Math.min(
    across * across,
    ...rows.map((row) => {
      const dx = modulo(row * shift, across);

      return Math.min(dx, across - dx) ** 2 + (row * down) ** 2;
    }),
  );
}
