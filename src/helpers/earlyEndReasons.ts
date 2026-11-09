import { buildings } from "../data/game/buildings.json";
import { crops } from "../data/game/crops.json";
import { trees } from "../data/game/trees.json";
import { capitalise, withArticle } from "./buildingReasons";
import { getTierOn } from "./buildingTiers";
import { formatShortDate } from "./date";
import type { IEndCause } from "./endCauses";
import { isFurnitureItem } from "./furniture";
import { getItem, getItemSkin, isFenceItem, isFloorItem } from "./items";
import { isBuilding, type TPlanThing } from "./planThings";
import type { IEarlyEnd } from "./shownDays";
import type { ITooltipLine } from "./tooltip";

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

interface IEndGroup {
  count: number;
  day: number;
  icon: string;
  name: string;
}

const kindWords: Record<TThingKind, IKindWords> = {
  building: { icon: "🏡", plural: "buildings" },
  bush: { icon: "🌿", plural: "tea bushes" },
  crop: { icon: "🌱", plural: "crops" },
  fence: { icon: "🪵", plural: "fences" },
  floor: { icon: "🧱", plural: "floors" },
  furniture: { icon: "🪑", plural: "pieces of furniture" },
  item: { icon: "📦", plural: "items" },
  tree: { icon: "🌳", plural: "trees" },
};

const endedBuildingIcon = "🏚️";
const doorIcon = "🚪";
const groupLineLimit = 3;

function getKind(thing: TPlanThing): TThingKind {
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
function getName(thing: TPlanThing, date: number) {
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

function describeCause({ day, reason, thing }: IEndCause): ITooltipLine {
  const named = capitalise(withArticle(getName(thing, day)));
  const { icon } = kindWords[getKind(thing)];

  if (reason === "door") {
    return { icon: doorIcon, text: `${named} needs the tile below its door` };
  }

  if (reason === "spacing") {
    return { icon, text: `${named} is planted too close` };
  }

  return { icon, text: `${named} is here` };
}

function describeEnd(
  newThing: TPlanThing,
  { cause }: IEarlyEnd,
  viewDate: number,
): ITooltipLine[] {
  const kind = getKind(newThing);

  return [
    {
      icon: kind === "building" ? endedBuildingIcon : kindWords[kind].icon,
      text: `Ends on ${formatShortDate(cause.day, viewDate)}`,
    },
    describeCause(cause),
  ];
}

function getGroupLabel({ day, reason, thing }: IEndCause) {
  const name = getName(thing, day);

  return reason === "door"
    ? { icon: doorIcon, name: `${name} door` }
    : { icon: kindWords[getKind(thing)].icon, name };
}

function groupEnds(earlyEnds: readonly IEarlyEnd[]) {
  const groups = new Map<string, IEndGroup>();

  earlyEnds.forEach(({ cause }) => {
    const { icon, name } = getGroupLabel(cause);
    const key = `${cause.day} ${icon} ${name}`;
    const group = groups.get(key);

    if (group === undefined) {
      groups.set(key, { count: 1, day: cause.day, icon, name });
    } else {
      group.count += 1;
    }
  });

  return [...groups.values()].toSorted((a, b) => a.day - b.day);
}

const formatTiles = (count: number) =>
  `${count} ${count === 1 ? "tile" : "tiles"}`;

function describeGroups(
  newThings: readonly TPlanThing[],
  earlyEnds: readonly IEarlyEnd[],
  viewDate: number,
): ITooltipLine[] {
  const groups = groupEnds(earlyEnds);
  const { plural } = kindWords[getKind(newThings[0])];
  const ending = earlyEnds.length;
  const more = groups.length - groupLineLimit;

  return [
    {
      icon: "⏳",
      text: `${ending} of ${newThings.length} ${plural} ${ending === 1 ? "ends" : "end"} early`,
    },
    ...groups.slice(0, groupLineLimit).map(({ count, day, icon, name }) => ({
      icon,
      text: `${name} · ${formatShortDate(day, viewDate)} · ${formatTiles(count)}`,
    })),
    ...(more > 0 ? [{ text: `+ ${more} more` }] : []),
  ];
}

// newThings are the things that a click puts down, and earlyEnds are the ends
// of the ones that a later thing ends (⏳). A thing is gone after its first
// cause, so 1 thing gives only that cause.
export function describeEarlyEnds(
  newThings: readonly TPlanThing[],
  earlyEnds: readonly IEarlyEnd[],
  viewDate: number,
): ITooltipLine[] {
  if (earlyEnds.length === 0) {
    return [];
  }

  return newThings.length === 1
    ? describeEnd(newThings[0], earlyEnds[0], viewDate)
    : describeGroups(newThings, earlyEnds, viewDate);
}
