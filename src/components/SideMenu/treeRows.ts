import { trees } from "../../data/game/trees.json";
import { compareNames, matchesSearch, pickShownSkin } from "./sideMenuItems";

function getTreeLook(treeId: string) {
  const tree = trees[treeId];

  return tree.type === "wildTree" ? tree.look : undefined;
}

// The Mossy Seed grows 1 of 3 trees, so the 3 trees are the looks of 1 row.
// Every other tree is a row with 1 look.
function getTreeRowKey(treeId: string) {
  return getTreeLook(treeId)?.group ?? treeId;
}

const treeIds = Object.keys(trees);

const treeLooks: Readonly<Record<string, readonly string[]>> =
  Object.fromEntries(
    [...new Set(treeIds.map(getTreeRowKey))].map(
      (rowKey): [string, string[]] => [
        rowKey,
        treeIds
          .filter((treeId) => getTreeRowKey(treeId) === rowKey)
          .toSorted(
            (a, b) =>
              (getTreeLook(a)?.order ?? 0) - (getTreeLook(b)?.order ?? 0),
          ),
      ],
    ),
  );

export function getTreeLooks(rowKey: string) {
  return treeLooks[rowKey] ?? [];
}

function getTreeRowName(rowKey: string) {
  const [treeId] = getTreeLooks(rowKey);

  return treeId === undefined ? "" : trees[treeId].name;
}

export function getTreeLookName(treeId: string) {
  return getTreeLook(treeId)?.name ?? trees[treeId].name;
}

// The Bush row puts back the bushes of the farm map (bushReturn), so the tab
// has it only on a farm with a bush that the game can cut.
export const bushRow = { key: "bush", name: "Bush" };

const getRowName = (rowKey: string) =>
  rowKey === bushRow.key ? bushRow.name : getTreeRowName(rowKey);

const sortRowKeys = (rowKeys: readonly string[]) =>
  rowKeys.toSorted((a, b) => compareNames(getRowName(a), getRowName(b)));

export const treeRowKeys: readonly string[] = sortRowKeys(
  Object.keys(treeLooks),
);

const treeAndBushRowKeys = sortRowKeys([...treeRowKeys, bushRow.key]);

export function getTreeRowKeys(hasBushRow: boolean) {
  return hasBushRow ? treeAndBushRowKeys : treeRowKeys;
}

// A look has only a short name, such as "Fern", so a search for the name of
// the row finds all of its looks.
export function getMatchingTreeLooks(rowKey: string, search: string) {
  const looks = getTreeLooks(rowKey);

  return matchesSearch(getTreeRowName(rowKey), search)
    ? looks
    : looks.filter((treeId) => matchesSearch(getTreeLookName(treeId), search));
}

const matchesRow = (rowKey: string, search: string) =>
  rowKey === bushRow.key
    ? matchesSearch(bushRow.name, search)
    : getMatchingTreeLooks(rowKey, search).length > 0;

// The game lets a sapling or a seed be planted in any season, so the list does
// not change with the date.
export function searchTreeRowKeys(search: string, hasBushRow = false) {
  return getTreeRowKeys(hasBushRow).filter((rowKey) =>
    matchesRow(rowKey, search),
  );
}

export function getShownTreeLook(
  rowKey: string,
  pickedTreeId: string,
  search: string,
) {
  return pickShownSkin(getMatchingTreeLooks(rowKey, search), pickedTreeId);
}
