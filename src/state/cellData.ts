import type { IBadItem } from "./farmData";
import { isIndex, isRecord } from "./valueChecks";

type Cell = Record<string, unknown>;

// The draw code reads x and y from the cell, but the place and remove code
// finds the cell by its row and column keys.
function isCellAt(cell: Cell, x: string, y: string) {
  return (
    isIndex(cell.x) &&
    cell.x === Number(x) &&
    isIndex(cell.y) &&
    cell.y === Number(y)
  );
}

function keepCell(cell: Cell) {
  return cell;
}

export function keepGoodCells<T extends Cell>(
  name: string,
  items: Record<string, unknown>,
  isCell: (cell: Cell) => cell is T,
  clean: (cell: Cell) => Cell = keepCell,
) {
  const badItems: IBadItem[] = [];
  const goodRows: [string, Record<string, T[]>][] = [];

  Object.entries(items).forEach(([y, row]) => {
    if (!isRecord(row)) {
      badItems.push({ path: `${name}[${y}]`, value: row });
      return;
    }

    const goodTiles: [string, T[]][] = [];

    Object.entries(row).forEach(([x, cells]) => {
      if (!Array.isArray(cells)) {
        badItems.push({ path: `${name}[${y}][${x}]`, value: cells });
        return;
      }

      const goodCells: T[] = [];

      cells.forEach((value: unknown, index) => {
        const cell = isRecord(value) ? clean(value) : undefined;

        if (cell !== undefined && isCellAt(cell, x, y) && isCell(cell)) {
          goodCells.push(cell);
        } else {
          badItems.push({ path: `${name}[${y}][${x}][${index}]`, value });
        }
      });

      goodTiles.push([x, goodCells]);
    });

    goodRows.push([y, Object.fromEntries(goodTiles)]);
  });

  return { badItems, goodItems: Object.fromEntries(goodRows) };
}
