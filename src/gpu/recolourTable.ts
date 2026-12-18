// Each row has the colours of 1 recolour: the key colours of a mannequin, or
// the 3 paints of a building. The texels are floats, so a paint keeps its hue
// and its shifts as they are.
export const tableWidth = 8;
export const tableRows = 1024;
export const texelBytes = 16;

const texelFloats = 4;

export type TTexel = readonly [number, number, number, number];

// Rows with the same texels share 1 row. When all rows are in use, the scene
// starts the table again and uploads all its sprites again (overflow).
export interface IRecolourTable {
  data: Float32Array;
  dirty?: [from: number, to: number];
  overflow: boolean;
  rows: Map<string, number>;
}

export function createRecolourTable(rows = tableRows): IRecolourTable {
  return {
    data: new Float32Array(rows * tableWidth * texelFloats),
    overflow: false,
    rows: new Map(),
  };
}

export function clearRecolourTable(table: IRecolourTable) {
  table.rows.clear();
  table.overflow = false;
  table.dirty = undefined;
}

const rowCount = ({ data }: IRecolourTable) =>
  data.length / (tableWidth * texelFloats);

// undefined when the table has no free row, or when there are more texels
// than a row has.
export function findTableRow(
  table: IRecolourTable,
  texels: readonly TTexel[],
): number | undefined {
  const key = texels.join(";");
  const known = table.rows.get(key);

  if (known !== undefined) {
    return known;
  }

  const row = table.rows.size;

  if (texels.length > tableWidth || row >= rowCount(table)) {
    table.overflow ||= texels.length <= tableWidth;
    return undefined;
  }

  table.rows.set(key, row);
  table.data.fill(
    0,
    row * tableWidth * texelFloats,
    (row + 1) * tableWidth * texelFloats,
  );
  texels.forEach((texel, index) => {
    table.data.set(texel, (row * tableWidth + index) * texelFloats);
  });
  table.dirty = [
    Math.min(table.dirty?.[0] ?? row, row),
    Math.max(table.dirty?.[1] ?? row + 1, row + 1),
  ];

  return row;
}
