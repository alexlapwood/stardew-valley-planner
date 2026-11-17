import { findBadUpgrade } from "../helpers/buildingTiers";
import {
  isGroundBuilding,
  isPlannableBuilding,
} from "../helpers/plannedBuildings";
import type { IBadItem } from "./farmData";
import { readBuildingLooks } from "./paintData";
import { isIndex, isOptionalNumber, isRecord } from "./valueChecks";

type Cell = Record<string, unknown>;

// The game puts the starter buildings on the farm before the first day.
function isGoodStarter({ datePlaced, starter }: Cell) {
  return starter === undefined || (starter === true && datePlaced === 0);
}

function isPlannedBuilding(value: unknown): value is Cell & IPlannedBuilding {
  return (
    isRecord(value) &&
    typeof value.buildingId === "string" &&
    isGroundBuilding(value.buildingId) &&
    isOptionalNumber(value.dateDestroyed) &&
    typeof value.datePlaced === "number" &&
    isGoodStarter(value) &&
    isIndex(value.x) &&
    isIndex(value.y)
  );
}

function isPlannedUpgrade(value: unknown): value is IPlannedUpgrade {
  return (
    isRecord(value) &&
    typeof value.buildingId === "string" &&
    isPlannableBuilding(value.buildingId) &&
    typeof value.datePlaced === "number"
  );
}

// Each upgrade needs the tier before it, so a bad upgrade drops the later
// ones too, and the building keeps the tiers before it.
function readUpgrades(plannedBuilding: Cell & IPlannedBuilding, path: string) {
  const { upgrades: _upgrades, ...withoutUpgrades } = plannedBuilding;
  const upgrades: unknown = plannedBuilding.upgrades;
  const badItems: IBadItem[] = [];
  const goodUpgrades: IPlannedUpgrade[] = [];

  if (upgrades !== undefined && !Array.isArray(upgrades)) {
    badItems.push({ path: `${path}.upgrades`, value: upgrades });
  }

  const entries: readonly unknown[] = Array.isArray(upgrades) ? upgrades : [];

  entries.forEach((value, index) => {
    if (
      badItems.length === 0 &&
      isPlannedUpgrade(value) &&
      findBadUpgrade({
        ...withoutUpgrades,
        upgrades: [...goodUpgrades, value],
      }) === -1
    ) {
      goodUpgrades.push(value);
    } else {
      badItems.push({ path: `${path}.upgrades[${index}]`, value });
    }
  });

  return {
    badItems,
    plannedBuilding:
      goodUpgrades.length === 0
        ? withoutUpgrades
        : { ...withoutUpgrades, upgrades: goodUpgrades },
  };
}

export function keepGoodBuildings(buildings: readonly unknown[]) {
  const badItems: IBadItem[] = [];
  const goodBuildings: IPlannedBuilding[] = [];

  buildings.forEach((value, index) => {
    if (!isPlannedBuilding(value)) {
      badItems.push({ path: `buildings[${index}]`, value });
      return;
    }

    const path = `buildings[${index}]`;
    const read = readUpgrades(value, path);
    const looks = readBuildingLooks(read.plannedBuilding, path);
    goodBuildings.push(looks.plannedBuilding);
    badItems.push(...read.badItems, ...looks.badItems);
  });

  return { badItems, goodBuildings };
}
