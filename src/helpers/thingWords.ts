import { buildings } from "../data/game/buildings.json";
import { crops } from "../data/game/crops.json";
import { trees } from "../data/game/trees.json";
import { getTierOn } from "./buildingTiers";
import { isFurnitureItem } from "./furniture";
import { getHolderKind, type THolderKind } from "./holders";
import { getItem, getItemSkin, isFenceItem, isFloorItem } from "./items";
import { isBuilding, type TPlanThing } from "./planThings";

type TThingKind =
  | "building"
  | "bush"
  | "crop"
  | "fence"
  | "floor"
  | "furniture"
  | "item"
  | "tree";

interface IKindWords {
  icon: string;
  plural: string;
}

export const kindWords: Record<TThingKind, IKindWords> = {
  building: { icon: "🏡", plural: "buildings" },
  bush: { icon: "🌿", plural: "tea bushes" },
  crop: { icon: "🌱", plural: "crops" },
  fence: { icon: "🪵", plural: "fences" },
  floor: { icon: "🧱", plural: "floors" },
  furniture: { icon: "🪑", plural: "pieces of furniture" },
  item: { icon: "📦", plural: "items" },
  tree: { icon: "🌳", plural: "trees" },
};

const holderWords: Record<THolderKind, string> = {
  fence: "fence",
  mannequin: "mannequin",
  pedestal: "pedestal",
  scarecrow: "scarecrow",
  sign: "sign",
  sprinkler: "sprinkler",
  table: "table",
};

export function getKind(thing: TPlanThing): TThingKind {
  if (isBuilding(thing)) {
    return "building";
  }

  if (thing.type === "crop") {
    return "crop";
  }

  if (thing.type === "tree") {
    return trees[thing.treeId].type === "teaBush" ? "bush" : "tree";
  }

  if (isFurnitureItem(thing.equipmentId)) {
    return "furniture";
  }

  if (isFloorItem(thing.equipmentId)) {
    return "floor";
  }

  return isFenceItem(thing.equipmentId) ? "fence" : "item";
}

// date picks the tier of a building.
export function getName(thing: TPlanThing, date: number) {
  if (isBuilding(thing)) {
    return buildings[getTierOn(thing, date).buildingId].name;
  }

  if (thing.type === "crop") {
    return crops[thing.cropId].name;
  }

  if (thing.type === "tree") {
    const { name, type } = trees[thing.treeId];

    return type === "fruitTree" ? `${name} Tree` : name;
  }

  return (
    getItemSkin(thing.equipmentId, thing.skin)?.name ??
    getItem(thing.equipmentId)?.name ??
    thing.equipmentId
  );
}

// The line names the kind of the holder, not its skin, as "Its table goes".
export function describeHolderGoes(holder: TPlanThing) {
  const kind =
    !isBuilding(holder) && holder.type === "equipment"
      ? getHolderKind(holder)
      : undefined;

  return {
    icon: kindWords[getKind(holder)].icon,
    text: `Its ${kind === undefined ? "holder" : holderWords[kind]} goes`,
  };
}
