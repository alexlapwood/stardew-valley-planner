export const heldSlot: THeldSlot = "held";
const bootsSlot: THeldSlot = "boots";
const hatSlot: THeldSlot = "hat";
const pantsSlot: THeldSlot = "pants";
const shirtSlot: THeldSlot = "shirt";
const tapperSlot: THeldSlot = "tapper";
const torchSlot: THeldSlot = "torch";

export const heldSlots: readonly THeldSlot[] = [
  bootsSlot,
  hatSlot,
  heldSlot,
  pantsSlot,
  shirtSlot,
  tapperSlot,
  torchSlot,
];

// The order that a tool takes them off
// (SV › Objects.Mannequin.performToolAction).
export const wornSlots = [
  "hat",
  "shirt",
  "pants",
  "boots",
] as const satisfies readonly THeldSlot[];

export type TWornSlot = (typeof wornSlots)[number];

export const isWornSlot = (slot: THeldSlot | undefined): slot is TWornSlot =>
  wornSlots.some((worn) => worn === slot);

const getTakeOffRank = ({ slot }: Pick<IInstalledEquipment, "slot">) =>
  wornSlots.findIndex((worn) => worn === slot);

export const byTakeOffOrder = (
  a: Pick<IInstalledEquipment, "slot">,
  b: Pick<IInstalledEquipment, "slot">,
) => getTakeOffRank(a) - getTakeOffRank(b);

export const isHeldSlot = (value: unknown): value is THeldSlot =>
  heldSlots.some((slot) => slot === value);
