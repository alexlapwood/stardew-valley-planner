import { mergeDeep } from "immutable";

import type { IDragRegion } from "./dragPlacement";
import { forEachTileInRegion } from "./farm";
import { isRandomFloor, type TPickFloorVariant } from "./floorVariant";
import { isFurnitureItem, isStoredTurn } from "./furniture";
import { checkEquipmentToInstall, type ICurrentItems } from "./itemPlacement";
import { getDefaultSkin } from "./items";

// Until a drag can fill a box with pieces of furniture, a drag puts 1 piece
// down, on the tile where the drag started.
function getPutRegion(itemId: string, region: IDragRegion): IDragRegion {
  if (isFurnitureItem(itemId)) {
    return { x1: region.x2, x2: region.x2, y1: region.y2, y2: region.y2 };
  }

  return region;
}

export function equipmentForRegion(
  selectedItem: ISelectedItem,
  highlightedRegion: IDragRegion,
  date: number,
  pickFloorVariant?: TPickFloorVariant,
) {
  const equipmentToInstallList: IInstalledEquipment[] = [];
  const skin = selectedItem.skin ?? getDefaultSkin(selectedItem.id);
  const pickVariant = isRandomFloor(selectedItem.id, skin)
    ? pickFloorVariant
    : undefined;
  const turn = isStoredTurn(selectedItem.id, skin, selectedItem.turn)
    ? selectedItem.turn
    : undefined;
  const region = getPutRegion(selectedItem.id, highlightedRegion);

  forEachTileInRegion(region, (x, y) => {
    const equipmentToInstall: IInstalledEquipment = {
      dateInstalled: date,
      equipmentId: selectedItem.id,
      skin,
      type: "equipment",
      x,
      y,
    };

    if (pickVariant !== undefined) {
      equipmentToInstall.variant = pickVariant(x, y);
    }

    if (turn !== undefined) {
      equipmentToInstall.turn = turn;
    }

    equipmentToInstallList.push(equipmentToInstall);
  });

  return equipmentToInstallList;
}

export function installableEquipmentByTile(
  equipmentToInstallList: IInstalledEquipment[],
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
) {
  const { installableEquipment } = checkEquipmentToInstall(
    equipmentToInstallList,
    currentItems,
    farmMap,
  );

  let equipmentByTile: IFarmEquipment = {};

  installableEquipment.forEach((equipmentToInstall) => {
    equipmentByTile = mergeDeep(equipmentByTile, {
      [equipmentToInstall.y]: {
        [equipmentToInstall.x]: [equipmentToInstall],
      },
    });
  });

  return equipmentByTile;
}
