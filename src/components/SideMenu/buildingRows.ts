import { buildings } from "../../data/game/buildings.json";
import { getSkinKeys, getSkinName } from "../../helpers/buildingSkins";
import { getBaseBuildingId } from "../../helpers/buildingTiers";
import { defaultFarmLooks } from "../../helpers/defaultBuildings";
import {
  farmhouseId,
  getHouseLook,
  houseLevels,
} from "../../helpers/houseUpgrades";
import { plannableBuildingIds } from "../../helpers/plannedBuildings";
import { compareNames, matchesSearch } from "./sideMenuItems";

// The icon is the look of buildingId. A row with no item names the building
// of the rows under it, and cannot be selected. An indented row has the key of
// the row above it as parentKey.
export interface IBuildingRow {
  buildingId: string;
  item?: ISelectedItem;
  key: string;
  lookKey?: string;
  name: string;
  parentKey?: string;
}

function withUpgrades(buildingId: string): string[] {
  return [
    buildingId,
    ...plannableBuildingIds
      .filter((upgradeId) => buildings[upgradeId].upgradeFrom === buildingId)
      .flatMap(withUpgrades),
  ];
}

const buildingKey = (buildingId: string) => `building--${buildingId}`;

function toBuildingRow(buildingId: string): IBuildingRow {
  const { name, upgradeFrom } = buildings[buildingId];

  return {
    buildingId,
    item: { id: buildingId, type: "building" },
    key: buildingKey(buildingId),
    name,
    parentKey:
      upgradeFrom === undefined
        ? undefined
        : buildingKey(getBaseBuildingId(buildingId)),
  };
}

const farmhouseKey = `fixed-building--${farmhouseId}`;

const greenhouseKey = "fixed-building--greenhouse";

const farmhouseRows: IBuildingRow[] = [
  {
    buildingId: farmhouseId,
    key: farmhouseKey,
    lookKey: getHouseLook(0),
    name: buildings[farmhouseId].name,
  },
  ...houseLevels.map(({ level, look, name }): IBuildingRow => ({
    buildingId: farmhouseId,
    item: { id: String(level), type: "houseUpgrade" },
    key: `house-upgrade--${level}`,
    lookKey: look,
    name,
    parentKey: farmhouseKey,
  })),
];

const greenhouseRows: IBuildingRow[] = [
  {
    buildingId: "greenhouse",
    key: greenhouseKey,
    lookKey: defaultFarmLooks.greenhouse,
    name: buildings.greenhouse.name,
  },
  {
    buildingId: "greenhouse",
    item: { id: "greenhouse", type: "greenhouseRepair" },
    key: "greenhouse-repair",
    lookKey: "repaired",
    name: "Repair",
    parentKey: greenhouseKey,
  },
];

// An upgrade goes under the building that it upgrades, so each building stays
// beside its higher tiers.
export const buildingRows: readonly IBuildingRow[] = [
  ...plannableBuildingIds
    .filter((buildingId) => buildings[buildingId].upgradeFrom === undefined)
    .map((buildingId) => withUpgrades(buildingId).map(toBuildingRow)),
  farmhouseRows,
  greenhouseRows,
]
  .toSorted((a, b) => compareNames(a[0].name, b[0].name))
  .flat();

// A building row can show any skin of its building, as an item row can.
function getRowNames({ buildingId, item, name }: IBuildingRow) {
  return item?.type === "building"
    ? [
        name,
        ...getSkinKeys(buildingId).map((skin) => getSkinName(buildingId, skin)),
      ]
    : [name];
}

// The Paint row is a tool for the buildings on the farm, so it is first in the
// tab, before the buildings.
export const paintRow = { key: "paint", name: "Paint" };

// An indented row is under the row that it upgrades, so a match on it also
// shows that row. A match on a row that cannot be selected also shows the rows
// under it, so that the player has a row to select.
export function searchBuildingRows(search: string) {
  const matchedKeys = new Set(
    buildingRows
      .filter((row) =>
        getRowNames(row).some((name) => matchesSearch(name, search)),
      )
      .map(({ key }) => key),
  );
  const isMatchedLabel = (key: string) =>
    matchedKeys.has(key) &&
    buildingRows.some((row) => row.key === key && row.item === undefined);
  const shownKeys = new Set(
    buildingRows.flatMap(({ key, parentKey }) => {
      if (parentKey === undefined) {
        return matchedKeys.has(key) ? [key] : [];
      }

      return matchedKeys.has(key)
        ? [key, parentKey]
        : isMatchedLabel(parentKey)
          ? [key]
          : [];
    }),
  );

  return [
    ...(matchesSearch(paintRow.name, search) ? [paintRow.key] : []),
    ...buildingRows
      .filter(({ key }) => shownKeys.has(key))
      .map(({ key }) => key),
  ];
}
