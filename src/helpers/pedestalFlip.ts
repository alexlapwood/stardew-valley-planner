import { getItemSkin } from "./items";

type TPedestalThing = Pick<
  IInstalledEquipment,
  "dateInstalled" | "equipmentId" | "skin" | "x" | "y"
>;

// SV › Object(itemId, initialStack) can flip only an object with a number id
// above 52 that is not 384 to 391, the ores, Wood and Stone. A big craftable
// has a "(BC)" id, and Object.draw never flips it.
const objectId = /^\(O\)(\d+)$/u;

function getFlippableId({ equipmentId, skin }: TPedestalThing) {
  const match = objectId.exec(getItemSkin(equipmentId, skin)?.itemId ?? "");
  const id = Number(match?.[1]);

  return id > 52 && (id < 384 || id > 391) ? id : undefined;
}

function mix(value: number) {
  const hash = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  const mixed = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);

  return mixed ^ (mixed >>> 16);
}

// SV › ItemPedestal.performObjectDropInAction puts a new copy of the object
// on the pedestal, which flips on Game1.random.NextBool, and the save keeps
// the flip. The plan has no roll, so a hash of the tile, the start day and the
// item id stands in for it at the same half chance. The look then stays the
// same on each draw and after a reload, and the thing in hand shows the look
// that the click puts down.
export function isFlippedOnPedestal(held: TPedestalThing) {
  const id = getFlippableId(held);

  if (id === undefined) {
    return false;
  }

  const hash = [held.y, held.dateInstalled, id].reduce(
    (seed, value) => mix(seed ^ value),
    mix(held.x + 0x2545f491),
  );

  return (hash & 1) === 1;
}
