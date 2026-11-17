import { type Accessor, createMemo, createResource } from "solid-js";

import { getSeasonName } from "../../helpers/date";
import {
  loadFarmScene,
  peekFarmScene,
  type TFarmId,
} from "../../helpers/farmMapLoader";
import { noChange } from "../../helpers/mapFrames";
import { getMapSlots, type IMapSlots } from "../../helpers/mapSlots";
import { getMapNextChange } from "./Farm.canvas";

interface IFarmSceneOptions {
  date: Accessor<number>;
  farmId: Accessor<TFarmId>;
  images: Accessor<HTMLImageElement[]>;
}

interface ISceneKey {
  farmId: string;
  season: string;
}

async function loadScene({ farmId, season }: ISceneKey) {
  try {
    return await loadFarmScene(farmId, season);
  } catch (error) {
    console.error(
      `Could not load the ${farmId} farm map for ${season}.`,
      error,
    );
    throw error;
  }
}

export function createFarmScene(options: IFarmSceneOptions) {
  const season = createMemo(() => getSeasonName(options.date()));

  // A scene that is already loaded comes back at once, so that a farm or season
  // seen before draws with no empty frame.
  const [scene] = createResource(
    (): ISceneKey => ({
      farmId: options.farmId(),
      season: season(),
    }),
    (key) => peekFarmScene(key.farmId, key.season) ?? loadScene(key),
  );

  const loadedScene = () => (scene.error === undefined ? scene() : undefined);

  const farmMap = createMemo(() => loadedScene()?.map);

  const mapSlots = createMemo((): IMapSlots => {
    const currentScene = loadedScene();

    return currentScene === undefined
      ? {}
      : getMapSlots(currentScene, options.images());
  });

  const mapNextChange = createMemo(() => {
    const map = farmMap();

    return map === undefined ? noChange : getMapNextChange(map, mapSlots());
  });

  return { farmMap, loadedScene, mapNextChange, mapSlots };
}
