import { buildings } from "../data/game/buildings.json";
import type { TPaintBlock } from "./buildingColors";
import { cabinLimit, type TBuildLimit } from "./buildingLimits";
import type { TBuildingRefusal } from "./buildingRules";
import { farmhouseId, findHouseLevel } from "./houseUpgrades";

export interface IReasonLine {
  icon: string;
  text: string;
}

const nameOf = (buildingId: string) => buildings[buildingId].name;

const article = (name: string) => (/^[aeiou]/iu.test(name) ? "an" : "a");

export const withArticle = (name: string) => `${article(name)} ${name}`;

export const capitalise = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const houseLevelIcons: Partial<Record<number, string>> = {
  1: "🍳",
  2: "🍼",
  3: "🍷",
};

// Only the house and the cabins need a level, and the plan has no cabin
// levels (SV › Building.CanBePainted).
function describePaintBlock(
  buildingId: string,
  block: TPaintBlock,
): IReasonLine {
  if (block.type === "level") {
    const houseLevel = findHouseLevel(block.level);

    return buildingId === farmhouseId
      ? {
          icon: houseLevelIcons[block.level] ?? "🏠",
          text: `Paint needs the ${houseLevel?.name ?? `house level ${block.level}`}`,
        }
      : {
          icon: "🏠",
          text: `Paint needs a ${nameOf(buildingId)} upgrade (not in the planner)`,
        };
  }

  return block.upgradeId === undefined
    ? { icon: "🎨", text: `The ${nameOf(buildingId)} cannot take paint` }
    : {
        icon: "🎨",
        text: `Paint needs the ${nameOf(block.upgradeId)} upgrade`,
      };
}

function describeColors(buildingId: string, hasPaint: boolean): IReasonLine {
  return {
    icon: "🎨",
    text: hasPaint
      ? `The ${nameOf(buildingId)} has these colours already`
      : `The ${nameOf(buildingId)} has no paint already`,
  };
}

function describeLimit(limit: TBuildLimit, buildingId: string): IReasonLine {
  return limit === "cabins"
    ? { icon: "🏠", text: `You can have only ${cabinLimit} cabins` }
    : {
        icon: "🐴",
        text: `Each ${nameOf(buildingId)} after the first needs a cabin`,
      };
}

// The red tiles show by themselves that a thing is in the way, so a tile
// refusal has no line.
export function describeRefusal(
  refusal: TBuildingRefusal,
): IReasonLine | undefined {
  if (refusal.type === "tile") {
    return undefined;
  }

  if (refusal.type === "limit") {
    return describeLimit(refusal.limit, refusal.buildingId);
  }

  if (refusal.type === "painted") {
    return {
      icon: "🎨",
      text: `The ${nameOf(refusal.buildingId)} has this look already`,
    };
  }

  if (refusal.type === "unpaintable") {
    return describePaintBlock(refusal.buildingId, refusal.block);
  }

  if (refusal.type === "colored") {
    return describeColors(refusal.buildingId, refusal.hasPaint);
  }

  if (refusal.type === "houseBuilt") {
    return {
      icon: "❌",
      text: `The ${nameOf(farmhouseId)} has ${withArticle(findHouseLevel(refusal.level)?.name ?? "")} already`,
    };
  }

  if (refusal.type === "repaired") {
    return {
      icon: "🌿",
      text: `The ${nameOf("greenhouse")} is repaired already`,
    };
  }

  return {
    icon: "❌",
    text: `You cannot upgrade ${withArticle(nameOf(refusal.fromId))} to ${withArticle(nameOf(refusal.upgradeId))}`,
  };
}
