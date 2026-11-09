import { isFloorVariant } from "../helpers/floorVariant";
import { isStoredTurn } from "../helpers/furniture";

type Cell = Record<string, unknown>;

// A bad variant is dropped, not the cell, because the draw code has a
// fallback look for a floor cell with no variant.
function withoutBadVariant(cell: Cell) {
  if (cell.variant === undefined || isFloorVariant(cell.variant)) {
    return cell;
  }

  const { variant: _variant, ...rest } = cell;

  return rest;
}

// A bad turn is dropped, not the cell, so the piece shows its front, which the
// plan keeps with no turn.
function withoutBadTurn(cell: Cell) {
  const { equipmentId, skin, turn } = cell;

  if (
    turn === undefined ||
    (typeof equipmentId === "string" &&
      typeof skin === "string" &&
      isStoredTurn(equipmentId, skin, turn))
  ) {
    return cell;
  }

  const { turn: _turn, ...rest } = cell;

  return rest;
}

export function cleanEquipmentCell(cell: Cell) {
  return withoutBadTurn(withoutBadVariant(cell));
}
