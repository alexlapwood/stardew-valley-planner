import { buildings } from "../data/game/buildings.json";
import { crops } from "../data/game/crops.json";
import { giantCrops } from "../data/game/giantCrops.json";
import { trees } from "../data/game/trees.json";
import { getTierOn } from "./buildingTiers";
import { getBushKind } from "./bushes";
import { isFurnitureItem } from "./furniture";
import { getHolderKind, isTapper, type THolderKind } from "./holders";
import { getItem, getItemSkin, isFenceItem, isFloorItem } from "./items";
import { isBuilding, isGrassThing, type TPlanThing } from "./planThings";

type TThingKind =
  | "building"
  | "bush"
  | "crop"
  | "fence"
  | "floor"
  | "furniture"
  | "giantCrop"
  | "grass"
  | "item"
  | "tapper"
  | "teaBush"
  | "tree";

interface IKindWords {
  icon: string;
  one: string;
  plural: string;
}

export const kindWords: Record<TThingKind, IKindWords> = {
  building: { icon: "🏡", one: "building", plural: "buildings" },
  bush: { icon: "🌿", one: "bush", plural: "bushes" },
  crop: { icon: "🌱", one: "crop", plural: "crops" },
  fence: { icon: "🪵", one: "fence", plural: "fences" },
  floor: { icon: "🧱", one: "floor", plural: "floors" },
  furniture: {
    icon: "🪑",
    one: "piece of furniture",
    plural: "pieces of furniture",
  },
  giantCrop: { icon: "🎃", one: "giant crop", plural: "giant crops" },
  grass: { icon: "🌾", one: "grass tile", plural: "grass tiles" },
  item: { icon: "📦", one: "item", plural: "items" },
  tapper: { icon: "📦", one: "tapper", plural: "tappers" },
  teaBush: { icon: "🌿", one: "tea bush", plural: "tea bushes" },
  tree: { icon: "🌳", one: "tree", plural: "trees" },
};

const holderWords: Record<THolderKind, string> = {
  fence: "fence",
  mannequin: "mannequin",
  pedestal: "pedestal",
  scarecrow: "scarecrow",
  sign: "sign",
  sprinkler: "sprinkler",
  table: "table",
  tree: "tree",
};

export function getKind(thing: TPlanThing): TThingKind {
  if (isBuilding(thing)) {
    return "building";
  }

  if (thing.type === "crop" || thing.type === "giantCrop") {
    return thing.type;
  }

  if (thing.type === "bush") {
    return "bush";
  }

  if (thing.type === "tree") {
    return trees[thing.treeId].type === "teaBush" ? "teaBush" : "tree";
  }

  if (isTapper(thing)) {
    return "tapper";
  }

  if (isFurnitureItem(thing.equipmentId)) {
    return "furniture";
  }

  if (isFloorItem(thing.equipmentId)) {
    return "floor";
  }

  if (isGrassThing(thing)) {
    return "grass";
  }

  return isFenceItem(thing.equipmentId) ? "fence" : "item";
}

// An erase can end things of more than 1 kind, as a tapper and a piece of
// furniture on a table, and the player holds all of them, so they are items.
export function getKindWords(things: readonly TPlanThing[]) {
  const [kind, ...otherKinds] = things.map(getKind);

  return kind !== undefined && otherKinds.every((other) => other === kind)
    ? kindWords[kind]
    : kindWords.item;
}

// date picks the tier of a building.
export function getName(thing: TPlanThing, date: number) {
  if (isBuilding(thing)) {
    return buildings[getTierOn(thing, date).buildingId].name;
  }

  if (thing.type === "crop") {
    return crops[thing.cropId].name;
  }

  if (thing.type === "giantCrop") {
    return giantCrops[thing.giantCropId].name;
  }

  if (thing.type === "bush") {
    return getBushKind(thing).name;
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

// The word names the kind of the holder, not its skin, as "table". Each
// holder word takes an "s" for more than 1 (tables).
export function getHolderWord(holder: TPlanThing, count = 1) {
  const kind =
    !isBuilding(holder) &&
    holder.type !== "bush" &&
    holder.type !== "crop" &&
    holder.type !== "giantCrop"
      ? getHolderKind(holder)
      : undefined;
  const word = kind === undefined ? "holder" : holderWords[kind];

  return count === 1 ? word : `${word}s`;
}

export function describeHolderGoes(holder: TPlanThing) {
  return {
    icon: kindWords[getKind(holder)].icon,
    text: `Its ${getHolderWord(holder)} goes`,
  };
}
