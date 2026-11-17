import { byTakeOffOrder } from "./heldSlots";
import { findHeldIn } from "./holderFinds";
import { type TOutfit, toOutfit } from "./mannequinClothes";
import type { IHeldScene } from "./renderHeldParts";

export type TWornDraw =
  | { outfit: TOutfit; type: "outfit" }
  | { thing: IInstalledEquipment; type: "alone" };

type TWornScene = Pick<IHeldScene, "date" | "hand" | "holders">;

const isIn = (farmItems: IFarmItems<TFarmItem[]>, thing: TFarmItem) =>
  (farmItems[thing.y]?.[thing.x] ?? []).includes(thing);

function findWornFromHand(
  { date, hand }: TWornScene,
  mannequin: IInstalledEquipment,
) {
  const { x, y } = mannequin;
  const inHand = hand?.[y]?.[x] ?? [];

  return findHeldIn({ [y]: { [x]: [mannequin, ...inHand] } }, mannequin, date);
}

export function findWornWithHand(
  scene: TWornScene,
  mannequin: IInstalledEquipment,
) {
  const { date, holders } = scene;
  const worn =
    holders === undefined ? [] : findHeldIn(holders, mannequin, date);

  return [...worn, ...findWornFromHand(scene, mannequin)];
}

// The game draws all that a mannequin wears as 1 stack in a fixed order
// (SV › FarmerRenderer.draw), so only the first worn thing draws, for all of
// them. A thing in hand takes the place of that stack, so that a partly clear
// pixel blends once. A thing that an erase takes draws alone.
export function planWornDraw(
  held: IInstalledEquipment,
  mannequin: IInstalledEquipment,
  scene: IHeldScene,
): TWornDraw | undefined {
  const { date, drawn, holders } = scene;
  const worn =
    holders === undefined
      ? []
      : findHeldIn(holders, mannequin, date).toSorted(byTakeOffOrder);

  if (!worn.includes(held)) {
    return {
      outfit: toOutfit([
        ...worn.filter(({ slot }) => slot !== held.slot),
        held,
      ]),
      type: "outfit",
    };
  }

  if (findWornFromHand(scene, mannequin).length > 0) {
    return undefined;
  }

  if (drawn === undefined || worn.every((thing) => isIn(drawn, thing))) {
    return worn[0] === held
      ? { outfit: toOutfit(worn), type: "outfit" }
      : undefined;
  }

  return { thing: held, type: "alone" };
}
