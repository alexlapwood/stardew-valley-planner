import "./StardewValleySeasonalPlanner.css";

import {
  type Component,
  createEffect,
  createResource,
  createSignal,
  type JSX,
  on,
  onMount,
  Show,
} from "solid-js";

import DatePicker from "../../components/DatePicker/DatePicker";
import Farm from "../../components/Farm/Farm";
import Header from "../../components/Header/Header";
import NoWebGpu from "../../components/NoWebGpu/NoWebGpu";
import PlanView from "../../components/PlanView/PlanView";
import { isInSeasonInHand } from "../../components/SideMenu/cropRows";
import SideMenu from "../../components/SideMenu/SideMenu";
import Toolbar from "../../components/Toolbar/Toolbar";
import { gpuState, startGpu } from "../../gpu/gpuDevice";
import { findAtlas } from "../../helpers/atlas";
import { hasCuttableBushes } from "../../helpers/bushReturn";
import { loadFarmMap } from "../../helpers/farmMapLoader";
import { pickEquipment, turnItemInHand } from "../../helpers/handTurn";
import {
  date,
  openPlanFile,
  planStore,
  savePlanFile,
  setDate,
} from "../../state/farm";
import { loadImages } from "./loadImages";
import { loadPlans } from "./loadPlans";

interface Props extends JSX.HTMLAttributes<HTMLDivElement> {}

const [windowWidth, setWindowWidth] = createSignal(window.innerWidth);
const [windowHeight, setWindowHeight] = createSignal(window.innerHeight);

function onResize() {
  setWindowWidth(window.innerWidth);
  setWindowHeight(window.innerHeight);
}

window.addEventListener("resize", onResize);

document.addEventListener("DOMContentLoaded", onResize);

const plannerHeight = () => (800 * windowHeight()) / windowWidth();
const plannerScale = () => windowWidth() / 800;

const isGpuMissing = () => gpuState().status === "missing";

export const StardewValleySeasonalPlanner: Component<Props> = ({
  class: className,
  ...attributes
}) => {
  document.title = "Stardew Valley Seasonal Planner";

  const [images, setImages] = createSignal<HTMLImageElement[]>([]);
  const [isLoading, setIsLoading] = createSignal(true);
  const [loadingMessage, setLoadingMessage] = createSignal("loading...");
  const [selectedItem, setSelectedItem] = createSignal<ISelectedItem>();
  const [toolbarsDisabled, setToolbarsDisabled] = createSignal(false);
  const [farmMap] = createResource(
    () => planStore.planInfo()?.farm,
    loadFarmMap,
  );
  const hasBushRow = () =>
    farmMap.error === undefined && hasCuttableBushes(farmMap());

  createEffect(
    on(hasBushRow, (hasRow) => {
      if (!hasRow && selectedItem()?.type === "bush") {
        setSelectedItem(undefined);
      }
    }),
  );

  function changeDate(date: number) {
    const currentItem = selectedItem();

    setDate(date);

    if (currentItem !== undefined && !isInSeasonInHand(currentItem, date)) {
      setSelectedItem(undefined);
    }
  }

  async function showImages() {
    setImages(await loadImages());
  }

  async function loadPage() {
    const [imagesResult, plansResult] = await Promise.allSettled([
      showImages(),
      loadPlans(),
      startGpu(),
    ]);

    // A reload does not give the browser WebGPU, so this message goes before
    // the load errors.
    if (isGpuMissing()) {
      setIsLoading(false);
      return;
    }

    if (imagesResult.status === "rejected") {
      console.error("Could not load the images.", imagesResult.reason);
      setLoadingMessage("Could not load the images. Reload the page.");
      return;
    }

    if (plansResult.status === "rejected") {
      console.error("Could not load the plans.", plansResult.reason);
      setLoadingMessage("Could not load the plans. Reload the page.");
      return;
    }

    setIsLoading(false);
  }

  onMount(() => {
    void loadPage();
  });

  return (
    <Show fallback={<div>{loadingMessage()}</div>} when={!isLoading()}>
      <div
        class={`pageStardewValleySeasonalPlanner ${className}`}
        style={{
          height: plannerHeight() + "px",
          transform: "scale(" + plannerScale() + ")",
        }}
        {...attributes}
      >
        <Show fallback={<NoWebGpu />} when={!isGpuMissing()}>
          <PlanView images={images()} openFile={openPlanFile} store={planStore}>
            {(plan, openNewPlan) => (
              <div class="flex-vertical" style={{ height: "100%" }}>
                <Header
                  changePlan={(id) => {
                    void planStore.openPlan(id);
                  }}
                  deletePlan={(id) => {
                    void planStore.deletePlan(id);
                  }}
                  newPlan={openNewPlan}
                  openFile={openPlanFile}
                  plan={plan()}
                  plans={planStore.plans()}
                  renamePlan={(id, name) => {
                    void planStore.renamePlan(id, name);
                  }}
                  saveFile={savePlanFile}
                />
                <div class="flex-horizontal flex overflow-hidden">
                  <div class="flex-vertical flex overflow-hidden">
                    <div class="relative flex overflow-hidden">
                      <Farm
                        currentFarm={plan().farm}
                        date={date()}
                        disableToolbars={(disabled: boolean) => {
                          setToolbarsDisabled(disabled);
                        }}
                        images={images()}
                        selectedItem={selectedItem()}
                        zoom={1}
                      />
                      <Toolbar
                        images={images()}
                        isDisabled={toolbarsDisabled()}
                        selectTool={(toolId: string) => {
                          setSelectedItem({ id: toolId, type: "tool" });
                        }}
                        selectedItem={selectedItem()}
                      />
                      <DatePicker
                        changeDate={changeDate}
                        date={date()}
                        isDisabled={toolbarsDisabled()}
                      />
                    </div>
                  </div>
                  <div style={{ width: "200px" }}>
                    <SideMenu
                      date={date()}
                      hasBushRow={hasBushRow()}
                      itemsImage={findAtlas(images(), "items")}
                      selectBuilding={(buildingId: string, skin?: string) => {
                        setSelectedItem({
                          id: buildingId,
                          skin,
                          type: "building",
                        });
                      }}
                      selectCrop={(cropId: string) => {
                        setSelectedItem({ id: cropId, type: "crop" });
                      }}
                      selectEquipment={(
                        id: string,
                        skin: string,
                        text?: string,
                        dye?: IDyeColor,
                      ) => {
                        setSelectedItem(
                          pickEquipment(selectedItem(), id, skin, text, dye),
                        );
                      }}
                      selectItem={(item: ISelectedItem) => {
                        setSelectedItem(item);
                      }}
                      selectTree={(treeId: string) => {
                        setSelectedItem({ id: treeId, type: "tree" });
                      }}
                      selectedItem={selectedItem()}
                      turnEquipment={() => {
                        setSelectedItem(turnItemInHand);
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </PlanView>
        </Show>
      </div>
    </Show>
  );
};
