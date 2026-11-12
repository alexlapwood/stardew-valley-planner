import { getBoxSize } from "./furniture";
import { isHeldTorch } from "./heldTorch";
import { getItem, getItemSkin, isHatItem } from "./items";
import { isSprinklerPart } from "./sprinklerParts";

type TBoxedItem = Pick<
  IInstalledEquipment,
  "equipmentId" | "skin" | "slot" | "turn"
>;

type TTakes = (thing: TBoxedItem) => boolean;

export type THolderKind =
  | "fence"
  | "mannequin"
  | "pedestal"
  | "scarecrow"
  | "sign"
  | "sprinkler"
  | "table";

export const heldSlot: THeldSlot = "held";
const hatSlot: THeldSlot = "hat";
const torchSlot: THeldSlot = "torch";

const heldSlots: readonly THeldSlot[] = [hatSlot, heldSlot, torchSlot];

export const isHeldSlot = (value: unknown): value is THeldSlot =>
  heldSlots.some((slot) => slot === value);

export function isHeldOnlyItem(itemId: string) {
  const item = getItem(itemId);

  return (
    item !== undefined &&
    item.skinOrder.every((skin) => item.skins[skin]?.heldOnly === true)
  );
}

// A table takes any object but a big craftable, and a piece of furniture
// that is 1 × 1 tile in its turn (SV › Furniture.performObjectDropInAction).
// It does not check the type of the object, so it also takes a torch, which
// the game makes as a Torch
// (SV › ItemTypeDefinitions.ObjectDataDefinition.CreateItem). A sprinkler, a
// fence and a floor are objects in hand, and a hat is not an object.
const tableObjectKinds: ReadonlySet<IItem["kind"] | undefined> = new Set([
  "fence",
  "floor",
  "object",
]);

function canTableHold(thing: TBoxedItem) {
  const kind = getItem(thing.equipmentId)?.kind;

  if (kind !== "furniture") {
    return tableObjectKinds.has(kind);
  }

  const { height, width } = getBoxSize(thing);

  return width === 1 && height === 1;
}

// The things that each slot of a holder takes. A sign takes the item in
// hand, of any kind (SV › Objects.Sign.checkForAction). The export marks the
// items that an Item Pedestal takes
// (SV › Objects.ItemPedestal.performObjectDropInAction), and Rarecrow #126
// takes only a hat (SV › Object.CheckForActionOnScarecrow). A mannequin also
// takes clothes, which the plan does not have yet
// (SV › Objects.Mannequin.performObjectDropInAction). A sprinkler takes 1 of
// its parts and a torch beside it, and a fence that is not a gate takes a
// torch (SV › Object.performObjectDropInAction,
// Fence.performObjectDropInAction).
const takesHat: TTakes = ({ equipmentId }) => isHatItem(equipmentId);

const holderSlots: Record<THolderKind, Partial<Record<THeldSlot, TTakes>>> = {
  fence: { torch: isHeldTorch },
  mannequin: { hat: takesHat },
  pedestal: {
    held: ({ equipmentId, skin }) =>
      getItemSkin(equipmentId, skin)?.onPedestal === true,
  },
  scarecrow: { hat: takesHat },
  sign: {
    held: ({ equipmentId, skin }) =>
      getItemSkin(equipmentId, skin) !== undefined,
  },
  sprinkler: { held: isSprinklerPart, torch: isHeldTorch },
  table: { held: canTableHold },
};

export function getHolderKind({
  equipmentId,
  skin,
}: TBoxedItem): THolderKind | undefined {
  const itemSkin = getItemSkin(equipmentId, skin);

  if (itemSkin?.table !== undefined) {
    return "table";
  }

  if (itemSkin?.sign === true) {
    return "sign";
  }

  if (itemSkin?.wearsHat === true) {
    return "scarecrow";
  }

  if (itemSkin?.mannequin === true) {
    return "mannequin";
  }

  if (itemSkin?.sprinkler !== undefined) {
    return "sprinkler";
  }

  if (itemSkin?.fence?.torch !== undefined) {
    return "fence";
  }

  return itemSkin?.pedestal === undefined ? undefined : "pedestal";
}

const takesIn = (kind: THolderKind, slot: THeldSlot, thing: TBoxedItem) =>
  holderSlots[kind][slot]?.(thing) === true;

export function getSlotFor(holder: TBoxedItem, thing: TBoxedItem) {
  const kind = getHolderKind(holder);

  return kind === undefined
    ? undefined
    : heldSlots.find((slot) => takesIn(kind, slot, thing));
}

// A held thing fits its holder only in its own slot.
export function canHold(holder: TBoxedItem, thing: TBoxedItem) {
  const kind = getHolderKind(holder);

  if (kind === undefined) {
    return false;
  }

  return thing.slot === undefined
    ? getSlotFor(holder, thing) !== undefined
    : takesIn(kind, thing.slot, thing);
}

// A thing that some holder takes in the slot can have the slot. Its holder on
// the plan must take it too (findStoredHolder).
export function canBeHeld(thing: TBoxedItem, slot: THeldSlot) {
  return Object.values(holderSlots).some(
    (slots) => slots[slot]?.(thing) === true,
  );
}
