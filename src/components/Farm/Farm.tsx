import "./Farm.css";

import { createEffect, createUniqueId, on } from "solid-js";

import type { TFarmId } from "../../helpers/farmMapLoader";
import { createRandomPicker } from "../../helpers/randomPicker";
import {
  buildings,
  crops,
  equipment,
  greenhouseRepair,
  houseColorPaints,
  houseUpgrades,
  petBowlPaints,
} from "../../state/farm";
import { createBuildAnimations } from "./Farm.build";
import { drawMap, drawPlan } from "./Farm.canvas";
import { createFarmClock } from "./Farm.clock";
import { applyItem } from "./Farm.edit";
import { createPlanPreview } from "./Farm.planPreview";
import { createFarmPointer } from "./Farm.pointer";
import { createFarmScene } from "./Farm.scene";
import FarmNotice from "./FarmNotice/FarmNotice";

interface IProps {
  currentFarm: TFarmId;
  date: number;
  images: HTMLImageElement[];
  selectedItem?: ISelectedItem;
  disableToolbars?: (disabled: boolean) => void;
  zoom: number;
}

function scrollToFarmhouse(view: HTMLElement, map: IFarmMap) {
  const { farmhouse } = map.spots;

  view.scrollLeft =
    (farmhouse.x + farmhouse.width / 2) * 16 - view.clientWidth / 2;
  view.scrollTop = 16 * 4;
}

export default function Farm(props: IProps) {
  let canvasRef: HTMLCanvasElement | undefined;

  let mapCanvasRef: HTMLCanvasElement | undefined;

  let farmRef: HTMLDivElement | undefined;

  const noticeId = createUniqueId();

  const { farmMap, loadedScene, mapNextChange, mapSlots } = createFarmScene({
    date: () => props.date,
    farmId: () => props.currentFarm,
    images: () => props.images,
  });

  const builds = createBuildAnimations(() => ({
    buildings: buildings(),
    date: props.date,
    houseUpgrades: houseUpgrades(),
  }));

  // The preview and the placement share these picks until the drag puts the
  // things down, so the preview does not flicker and a placed Stepping Stone
  // or cactus looks like the preview.
  const randomPicks = createRandomPicker();

  const {
    getActiveItem,
    highlightedRegion,
    onContextMenu,
    onMouseDown,
    onMouseMove,
    onMouseOut,
    onMouseUp,
    onScroll,
  } = createFarmPointer({
    canvas: () => canvasRef,
    disableToolbars: (disabled) => props.disableToolbars?.(disabled),
    onApply: (item, region) => {
      const map = farmMap();

      if (map === undefined) {
        return;
      }

      const build = applyItem(item, region, {
        date: props.date,
        farmMap: map,
        pickRandom: randomPicks.pick,
      });
      randomPicks.reset();

      if (build !== undefined) {
        builds.start(build, props.date, clock.now());
      }
    },
    scrollView: () => farmRef,
    selectedItem: () => props.selectedItem,
  });

  const { buildingPreview, planNextChange, planNotice } = createPlanPreview({
    date: () => props.date,
    farmMap,
    highlightedRegion,
    selectedItem: getActiveItem,
  });

  const { buildTime, clock, mapTime, planTime } = createFarmClock({
    build: builds.nextChange,
    map: mapNextChange,
    plan: planNextChange,
  });

  createEffect(
    on(farmMap, (map) => {
      if (map !== undefined && farmRef !== undefined) {
        scrollToFarmhouse(farmRef, map);
      }
    }),
  );

  createEffect(() => {
    const currentScene = loadedScene();

    if (mapCanvasRef && currentScene) {
      drawMap(mapCanvasRef, currentScene, mapTime(), mapSlots());
    }
  });

  createEffect(() => {
    const currentScene = loadedScene();

    if (canvasRef && currentScene) {
      drawPlan(canvasRef, {
        buildAnimations: builds.animations(),
        buildingPreview: buildingPreview(),
        buildings: buildings(),
        buildTime: buildTime(),
        crops: crops(),
        date: props.date,
        equipment: equipment(),
        greenhouseRepair: greenhouseRepair(),
        highlightedRegion: highlightedRegion(),
        houseColorPaints: houseColorPaints(),
        houseUpgrades: houseUpgrades(),
        images: props.images,
        petBowlPaints: petBowlPaints(),
        pickRandom: randomPicks.pick,
        scene: currentScene,
        selectedItem: getActiveItem(),
        time: planTime(),
      });
    }
  });

  return (
    <div
      class="Farm"
      onContextMenu={onContextMenu}
      onScroll={onScroll}
      ref={farmRef}
    >
      <div
        class="Farm--canvas-wrapper"
        style={{ transform: `scale(${props.zoom})` }}
      >
        <canvas
          class="Farm--map-canvas"
          height={(farmMap()?.height ?? 0) * 16}
          ref={mapCanvasRef}
          width={(farmMap()?.width ?? 0) * 16}
        />
        <canvas
          aria-describedby={planNotice() === undefined ? undefined : noticeId}
          class="Farm--canvas"
          data-testid="farm-canvas"
          height={(farmMap()?.height ?? 0) * 16}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseOut={onMouseOut}
          onMouseUp={onMouseUp}
          ref={canvasRef}
          width={(farmMap()?.width ?? 0) * 16}
        />
      </div>
      <FarmNotice
        id={noticeId}
        notice={planNotice()}
        view={() => farmRef}
        zoom={props.zoom}
      />
    </div>
  );
}
