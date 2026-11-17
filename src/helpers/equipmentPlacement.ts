import { mergeDeep } from "immutable";

import { readDye } from "./clothesDye";
import { getDragGap } from "./dragGap";
import {
  getDragTiles,
  type IDragRegion,
  type IPlacedInDrag,
  placeAlongDrag,
} from "./dragPlacement";
import { floorVariantCount, isRandomFloor } from "./floorVariant";
import { isStoredTurn } from "./furniture";
import { gapOnGround, putInHolders } from "./holderDrops";
import { fitEquipment, type ICurrentItems } from "./itemPlacement";
import { getDefaultSkin, getItemSkin } from "./items";
import { getThingTiles } from "./planThings";
import { pickPlantParts } from "./plantParts";
import type { TPickRandom } from "./randomPicker";
import { getShownPlan } from "./shownDays";
import { getSignText } from "./signText";
import { isInTheWayOf } from "./tileSharing";

// The things are in the order of the drag, because the gap starts at the
// first one (dragGap).
export function equipmentForRegion(
  selectedItem: ISelectedItem,
  highlightedRegion: IDragRegion,
  date: number,
  pickRandom?: TPickRandom,
) {
  const skin = selectedItem.skin ?? getDefaultSkin(selectedItem.id);
  const hasVariant = isRandomFloor(selectedItem.id, skin);
  const plantParts = getItemSkin(selectedItem.id, skin)?.plantParts;
  const turn = isStoredTurn(selectedItem.id, skin, selectedItem.turn)
    ? selectedItem.turn
    : undefined;
  const text = getSignText(selectedItem.id, skin, selectedItem.text);
  const dye = readDye({ equipmentId: selectedItem.id, skin }, selectedItem.dye);

  return getDragTiles(highlightedRegion).map(({ x, y }) => {
    const equipmentToInstall: IInstalledEquipment = {
      dateInstalled: date,
      equipmentId: selectedItem.id,
      skin,
      type: "equipment",
      x,
      y,
    };

    if (pickRandom !== undefined && hasVariant) {
      equipmentToInstall.variant = pickRandom(
        x,
        y,
        "variant",
        floorVariantCount,
      );
    }

    if (pickRandom !== undefined && plantParts !== undefined) {
      equipmentToInstall.parts = pickPlantParts(plantParts, (slot, count) =>
        pickRandom(x, y, slot, count),
      );
    }

    if (turn !== undefined) {
      equipmentToInstall.turn = turn;
    }

    if (text !== undefined) {
      equipmentToInstall.text = text;
    }

    if (dye !== undefined) {
      equipmentToInstall.dye = { ...dye };
    }

    return equipmentToInstall;
  });
}

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

function isTakenInDrag(
  placedInDrag: IPlacedInDrag<IInstalledEquipment>,
  equipmentToInstall: IInstalledEquipment,
  tile: IFarmTile,
) {
  const placed = placedInDrag.at(tile.x, tile.y);

  return placed !== undefined && isInTheWayOf(placed, equipmentToInstall, tile);
}

// The things of a drag on the ground keep the gap of the thing in hand
// (dragGap), and the held things do not (holderDrops). A thing goes down only
// when each tile of its box takes it, also with the things that the drag put
// down before it. freeTiles and blockedTiles are the tiles of the boxes that
// take the new things and that do not, and gapTiles the other tiles where
// the gap puts no thing. The tiles of a held thing are all the tiles of its
// holder.
export function checkEquipmentDrag(
  equipmentToInstallList: readonly IInstalledEquipment[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
) {
  const currentItems = getShownPlan({ ...plan, farmMap });
  const freeTiles = new Map<string, IFarmTile>();
  const blockedTiles = new Map<string, IFarmTile>();
  const { candidates, holders } = putInHolders(
    equipmentToInstallList,
    currentItems,
  );
  const [first] = candidates;
  const { placed, refused, skipped } = placeAlongDrag(candidates, {
    canPlace: (equipmentToInstall, placedInDrag) => {
      const tiles = fitEquipment(
        equipmentToInstall,
        plan,
        currentItems,
        farmMap,
      ).map(({ fits, tile }) => ({
        fits: fits && !isTakenInDrag(placedInDrag, equipmentToInstall, tile),
        tile,
      }));
      const fits = tiles.every((tile) => tile.fits);
      const holder = holders.get(equipmentToInstall);
      const markedTiles =
        holder === undefined
          ? tiles
          : getThingTiles(holder).map((tile) => ({ fits, tile }));

      markedTiles.forEach(({ fits: isFree, tile }) => {
        (isFree ? freeTiles : blockedTiles).set(tileKey(tile), tile);
      });

      return fits;
    },
    gap: gapOnGround(
      first === undefined
        ? undefined
        : getDragGap(first, currentItems.currentEquipment),
      holders,
    ),
    tilesOf: getThingTiles,
  });
  const isMarked = (tile: IFarmTile) =>
    freeTiles.has(tileKey(tile)) || blockedTiles.has(tileKey(tile));

  return {
    blockedTiles: [...blockedTiles.values()],
    freeTiles: [...freeTiles.values()],
    gapTiles: skipped
      .map(({ x, y }) => ({ x, y }))
      .filter((tile) => !isMarked(tile)),
    holders,
    installableEquipment: placed,
    notInstallableEquipment: refused,
  };
}

export function installableEquipmentByTile(
  equipmentToInstallList: IInstalledEquipment[],
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
) {
  const { installableEquipment } = checkEquipmentDrag(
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
