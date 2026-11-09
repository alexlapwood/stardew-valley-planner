import { getLookCount, isStoredTurn } from "./furniture";
import { getDefaultSkin } from "./items";

// As in the game, the turn after the last look is the front
// (SV › Furniture.rotate).
export function turnItemInHand(
  item: ISelectedItem | undefined,
): ISelectedItem | undefined {
  if (item?.type !== "equipment") {
    return item;
  }

  const lookCount = getLookCount(item.id, item.skin ?? getDefaultSkin(item.id));

  if (lookCount === 1) {
    return item;
  }

  const { turn = 0, ...front } = item;
  const nextTurn = (turn + 1) % lookCount;

  return nextTurn === 0 ? front : { ...front, turn: nextTurn };
}

// The skins of a row turn the same way, so a pick of another skin of the row
// keeps the turn when that skin has the look. A pick of another row starts
// at the front.
export function pickEquipment(
  current: ISelectedItem | undefined,
  id: string,
  skin: string,
): ISelectedItem {
  const picked: ISelectedItem = { id, skin, type: "equipment" };
  const turn =
    current?.type === "equipment" && current.id === id
      ? current.turn
      : undefined;

  return isStoredTurn(id, skin, turn) ? { ...picked, turn } : picked;
}
