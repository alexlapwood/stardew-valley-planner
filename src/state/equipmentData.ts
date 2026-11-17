import { readDye } from "../helpers/clothesDye";
import { isStoredVariant } from "../helpers/floorVariant";
import { isStoredTurn } from "../helpers/furniture";
import { isHeldSlot } from "../helpers/heldSlots";
import { canBeHeld, isHeldOnlyItem, isTapper } from "../helpers/holders";
import { hasSkin, isItem } from "../helpers/items";
import { isStoredPlantParts } from "../helpers/plantParts";
import { getSignText } from "../helpers/signText";
import { isOptionalNumber } from "./valueChecks";

type Cell = Record<string, unknown>;

// A held-only object and a tapper cannot go on the ground, so with no holder
// they are not things of the plan.
export function isEquipmentCell(
  cell: Cell,
): cell is Cell & IInstalledEquipment {
  return (
    typeof cell.equipmentId === "string" &&
    isItem(cell.equipmentId) &&
    typeof cell.skin === "string" &&
    hasSkin(cell.equipmentId, cell.skin) &&
    isOptionalNumber(cell.dateDestroyed) &&
    typeof cell.dateInstalled === "number" &&
    cell.type === "equipment" &&
    (cell.slot !== undefined ||
      (!isHeldOnlyItem(cell.equipmentId) &&
        !isTapper({ equipmentId: cell.equipmentId, skin: cell.skin })))
  );
}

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

// A slot that no holder takes the thing in is dropped, not the cell, so the
// thing stays on the ground. A held-only object or hat with no slot is a bad
// cell (isEquipmentCell). The slot goes after the turn, because a piece fits a
// table only in a turn of 1 tile. The holder on the tile of a held thing must
// take it too, or the thing never shows (holders).
function withoutBadSlot(cell: Cell) {
  const { slot } = cell;

  if (
    slot === undefined ||
    (isHeldSlot(slot) &&
      isItemOfCell(cell, (equipmentId, skin) =>
        canBeHeld(
          {
            equipmentId,
            skin,
            turn: typeof cell.turn === "number" ? cell.turn : undefined,
          },
          slot,
        ),
      ))
  ) {
    return cell;
  }

  const { slot: _slot, ...rest } = cell;

  return rest;
}

// Only a Text Sign on the ground has text, so the text goes after the slot.
// Text that is too long is cut, and empty text is dropped, as the game keeps
// it, and so are the characters that the font does not have (signText).
function withCleanText(cell: Cell) {
  if (cell.text === undefined) {
    return cell;
  }

  const { text, ...rest } = cell;
  const { equipmentId, skin } = cell;
  const kept =
    cell.slot === undefined &&
    typeof equipmentId === "string" &&
    typeof skin === "string"
      ? getSignText(equipmentId, skin, text)
      : undefined;

  return kept === undefined ? rest : { ...rest, text: kept };
}

function withCleanDye(cell: Cell) {
  if (cell.dye === undefined) {
    return cell;
  }

  const { dye, ...rest } = cell;
  const { equipmentId, skin } = cell;
  const kept =
    typeof equipmentId === "string" && typeof skin === "string"
      ? readDye({ equipmentId, skin }, dye)
      : undefined;

  return kept === undefined ? rest : { ...rest, dye: kept };
}

export function cleanEquipmentCell(cell: Cell) {
  return withCleanDye(
    withCleanText(
      withoutBadSlot(withoutBadParts(withoutBadTurn(withoutBadVariant(cell)))),
    ),
  );
}
