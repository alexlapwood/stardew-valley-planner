import { buildings } from "../../data/game/buildings.json";
import { crops } from "../../data/game/crops.json";
import { items } from "../../data/game/items.json";
import { trees } from "../../data/game/trees.json";
import type { TItemTabId } from "../../data/itemTabs";
import { atlasSprite } from "../../helpers/atlas";

export type TTabId = "buildings" | "crops" | "trees" | TItemTabId;

interface ITab {
  icon: ReturnType<typeof atlasSprite>;
  id: TTabId;
  name: string;
}

export const tabIconSize = 16;

function getDefaultIcon(itemId: string): TSpriteRect {
  const item = items[itemId];

  return item.skins[item.skinOrder[0]]?.icon ?? [0, 0, 0, 0];
}

// A tab has room for 16 px of a 32 px tall sprite, so it shows the part of the
// item that is easy to see: the head of the scarecrow and the pot of the plant.
const [scarecrowX, scarecrowY] = getDefaultIcon("scarecrow");
const [plantX, plantY, , plantHeight] = getDefaultIcon("seasonal_plant");

function getFullGrownTree(treeId: string): TSpriteRect {
  const tree = trees[treeId];

  return (
    (tree.type === "wildTree"
      ? tree.sprites.seasons.spring?.mature
      : undefined) ?? [0, 0, 0, 0]
  );
}

export const sideMenuTabs: readonly ITab[] = [
  {
    icon: atlasSprite("crops", crops.ancient_fruit.sprites.seed),
    id: "crops",
    name: "Crops",
  },
  // No 16 px part of a tree is easy to see, so the tab shows a whole oak,
  // shrunk to fit, as the Buildings tab shows a barn.
  {
    icon: atlasSprite("trees", getFullGrownTree("oak_tree")),
    id: "trees",
    name: "Trees",
  },
  {
    icon: atlasSprite("items", [
      scarecrowX,
      scarecrowY,
      tabIconSize,
      tabIconSize,
    ]),
    id: "items",
    name: "Items",
  },
  {
    icon: atlasSprite("items", [
      plantX,
      plantY + plantHeight - tabIconSize,
      tabIconSize,
      tabIconSize,
    ]),
    id: "decorations",
    name: "Decorations",
  },
  {
    icon: atlasSprite("items", getDefaultIcon("oak_bench")),
    id: "furniture",
    name: "Furniture",
  },
  // No 16 px part of a building is easy to see, so the tab shows a whole barn,
  // shrunk to fit.
  {
    icon: atlasSprite("buildings", buildings.barn.sprite.sprite),
    id: "buildings",
    name: "Buildings",
  },
];
