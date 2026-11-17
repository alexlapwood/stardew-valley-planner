import { type Accessor, createMemo } from "solid-js";

import { noChange } from "../../helpers/mapFrames";
import {
  buildings,
  crops,
  equipment,
  greenhouseRepair,
  houseColorPaints,
  houseUpgrades,
  petBowlPaints,
} from "../../state/farm";
import { getPlanNextChange } from "./Farm.buildings";
import { getPlanNotice } from "./Farm.notice";
import { getBuildingPreview, type IPreviewState } from "./Farm.preview";
import type { IRegion } from "./Farm.region";

interface IPlanPreviewOptions {
  date: Accessor<number>;
  farmMap: Accessor<IFarmMap | undefined>;
  highlightedRegion: Accessor<IRegion | undefined>;
  selectedItem: Accessor<ISelectedItem | undefined>;
}

export function createPlanPreview(options: IPlanPreviewOptions) {
  const previewState = (): IPreviewState | undefined => {
    const map = options.farmMap();

    return map === undefined
      ? undefined
      : {
          currentItems: {
            currentBuildings: buildings(),
            currentCrops: crops(),
            currentEquipment: equipment(),
            currentGreenhouseRepair: greenhouseRepair(),
            currentHouseColorPaints: houseColorPaints(),
            currentHouseUpgrades: houseUpgrades(),
            currentPetBowlPaints: petBowlPaints(),
          },
          date: options.date(),
          farmMap: map,
          highlightedRegion: options.highlightedRegion(),
          selectedItem: options.selectedItem(),
        };
  };

  const buildingPreview = createMemo(() => {
    const state = previewState();

    return state === undefined ? undefined : getBuildingPreview(state);
  });

  const planNextChange = createMemo(() => {
    const state = previewState();

    return state === undefined
      ? noChange
      : getPlanNextChange(state, buildingPreview());
  });

  const planNotice = createMemo(() => {
    const state = previewState();

    return state === undefined
      ? undefined
      : getPlanNotice(state, buildingPreview());
  });

  return { buildingPreview, planNextChange, planNotice };
}
