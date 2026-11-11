import { isStoredVariant } from "../helpers/floorVariant";
import { isStoredTurn } from "../helpers/furniture";
import { isStoredPlantParts } from "../helpers/plantParts";

type Cell = Record<string, unknown>;

function isItemOfCell(
  { equipmentId, skin }: Cell,
  isGood: (equipmentId: string, skin: string) => boolean,
) {
  return (
    typeof equipmentId === "string" &&
    typeof skin === "string" &&
    isGood(equipmentId, skin)
  );
}

// A bad variant is dropped, not the cell, because the draw code has a
// fallback look for a floor cell with no variant.
function withoutBadVariant(cell: Cell) {
  if (
    cell.variant === undefined ||
    isItemOfCell(cell, (equipmentId, skin) =>
      isStoredVariant(equipmentId, skin, cell.variant),
    )
  ) {
    return cell;
  }

  const { variant: _variant, ...rest } = cell;

  return rest;
}

// A bad turn is dropped, not the cell, so the piece shows its front, which the
// plan keeps with no turn.
function withoutBadTurn(cell: Cell) {
  if (
    cell.turn === undefined ||
    isItemOfCell(cell, (equipmentId, skin) =>
      isStoredTurn(equipmentId, skin, cell.turn),
    )
  ) {
    return cell;
  }

  const { turn: _turn, ...rest } = cell;

  return rest;
}

// Bad parts are dropped, not the cell, because a plant with no parts draws
// its first parts.
function withoutBadParts(cell: Cell) {
  if (
    cell.parts === undefined ||
    isItemOfCell(cell, (equipmentId, skin) =>
      isStoredPlantParts(equipmentId, skin, cell.parts),
    )
  ) {
    return cell;
  }

  const { parts: _parts, ...rest } = cell;

  return rest;
}

export function cleanEquipmentCell(cell: Cell) {
  return withoutBadParts(withoutBadTurn(withoutBadVariant(cell)));
}
