import "./SideMenu.css";

import cn from "clsx";
import { createMemo, createSignal, For, Show } from "solid-js";

import type { TItemTabId } from "../../data/itemTabs";
import type { IDyeChoice } from "../../helpers/clothesDye";
import FitSprite from "../FitSprite/FitSprite";
import NameField from "../NameField/NameField";
import Tooltip from "../Tooltip/Tooltip";
import BuildingMenu from "./BuildingMenu/BuildingMenu";
import { searchBuildingRows } from "./buildingRows";
import EquipmentMenu from "./EquipmentMenu/EquipmentMenu";
import { getTabItemIds } from "./itemTabGroups";
import SeedMenu from "./SeedMenu/SeedMenu";
import {
  getCropIdsInSeason,
  getGiantCropIdsInSeason,
  searchCropIds,
  searchGiantCropIds,
  searchItemIds,
  searchTreeRowKeys,
} from "./sideMenuItems";
import { sideMenuTabs, tabIconSize, type TTabId } from "./sideMenuTabs";
import TreeMenu from "./TreeMenu/TreeMenu";

interface IProps {
  date: number;
  itemsImage: CanvasImageSource;
  selectBuilding: (buildingId: string, skin?: string) => void;
  selectCrop: (cropId: string) => void;
  selectEquipment: (
    equipmentId: string,
    skin: string,
    text?: string,
    dye?: IDyeColor,
  ) => void;
  selectItem: (item: ISelectedItem) => void;
  selectTree: (treeId: string) => void;
  selectedItem?: ISelectedItem;
  turnEquipment: () => void;
}

const tabItemIds: Record<TItemTabId, string[]> = {
  decorations: getTabItemIds("decorations"),
  furniture: getTabItemIds("furniture"),
  items: getTabItemIds("items"),
};

// The Items and the Furniture tabs have hundreds of rows, so that the side
// panel opens fast they draw them only when the user opens the tab for the
// first time.
const lateTabIds: ReadonlySet<TTabId> = new Set<TTabId>(["furniture", "items"]);

export default function SideMenu(props: IProps) {
  const [currentTabId, setCurrentTabId] = createSignal(sideMenuTabs[0].id);
  const [searchText, setSearchText] = createSignal("");
  const [openDropdownId, setOpenDropdownId] = createSignal<string>();
  const [dye, setDye] = createSignal<IDyeChoice>();
  const [openedTabIds, setOpenedTabIds] = createSignal<ReadonlySet<TTabId>>(
    new Set([sideMenuTabs[0].id]),
  );

  const isDrawn = (tabId: TTabId) =>
    !lateTabIds.has(tabId) || openedTabIds().has(tabId);

  const openTab = (tabId: TTabId) => {
    setCurrentTabId(tabId);

    if (!openedTabIds().has(tabId)) {
      setOpenedTabIds(new Set([...openedTabIds(), tabId]));
    }
  };

  const isSearching = () => searchText().trim() !== "";

  const cropIds = createMemo(() =>
    searchCropIds(getCropIdsInSeason(props.date), searchText()),
  );

  const giantCropIds = createMemo(() =>
    searchGiantCropIds(getGiantCropIdsInSeason(props.date), searchText()),
  );

  const shownItemIds = createMemo(() => ({
    buildings: new Set(searchBuildingRows(searchText())),
    decorations: new Set(searchItemIds(tabItemIds.decorations, searchText())),
    furniture: new Set(searchItemIds(tabItemIds.furniture, searchText())),
    items: new Set(searchItemIds(tabItemIds.items, searchText())),
    trees: new Set(searchTreeRowKeys(searchText())),
  }));

  const hasNoMatches = (tabId: TTabId) =>
    isSearching() &&
    (tabId === "crops"
      ? cropIds().length === 0 && giantCropIds().length === 0
      : shownItemIds()[tabId].size === 0);

  const renderList = (tabId: TTabId) => {
    if (tabId === "crops") {
      return (
        <SeedMenu
          cropIds={cropIds()}
          date={props.date}
          giantCropIds={giantCropIds()}
          selectCrop={props.selectCrop}
          selectGiantCrop={(id) => {
            props.selectItem({ id, type: "giantCrop" });
          }}
          selectedItem={props.selectedItem}
        />
      );
    }

    if (tabId === "trees") {
      return (
        <TreeMenu
          date={props.date}
          openDropdownId={openDropdownId()}
          search={searchText()}
          selectTree={props.selectTree}
          selectedItem={props.selectedItem}
          setOpenDropdownId={setOpenDropdownId}
          shownRowKeys={shownItemIds().trees}
        />
      );
    }

    if (tabId === "buildings") {
      return (
        <BuildingMenu
          date={props.date}
          search={searchText()}
          selectItem={(item) => {
            if (item.type !== "building") {
              props.selectItem(item);
            } else if (item.skin === undefined) {
              props.selectBuilding(item.id);
            } else {
              props.selectBuilding(item.id, item.skin);
            }
          }}
          selectedItem={props.selectedItem}
          shownKeys={shownItemIds().buildings}
        />
      );
    }

    return (
      <EquipmentMenu
        changeDye={setDye}
        date={props.date}
        dye={dye()}
        equipmentIds={tabItemIds[tabId]}
        itemsImage={props.itemsImage}
        openDropdownId={openDropdownId()}
        search={searchText()}
        selectEquipment={props.selectEquipment}
        selectedItem={props.selectedItem}
        setOpenDropdownId={setOpenDropdownId}
        shownIds={shownItemIds()[tabId]}
        turnEquipment={props.turnEquipment}
      />
    );
  };

  return (
    <div class="SideMenu flex-vertical">
      <div class="SideMenu--tabs" role="tablist">
        <For each={sideMenuTabs}>
          {(tab) => {
            let tabRef: HTMLDivElement | undefined;

            return (
              <>
                <div
                  aria-label={tab.name}
                  aria-selected={tab.id === currentTabId()}
                  class={cn("sdv-tab", {
                    "no-matches": hasNoMatches(tab.id),
                    selected: tab.id === currentTabId(),
                  })}
                  data-testid={`${tab.id}-tab`}
                  onClick={() => {
                    openTab(tab.id);
                  }}
                  ref={tabRef}
                  role="tab"
                >
                  <FitSprite {...tab.icon} size={tabIconSize} />
                </div>
                <Tooltip anchor={() => tabRef} lines={[{ text: tab.name }]} />
              </>
            );
          }}
        </For>
      </div>
      <div class="SideMenu--frame sdv-list">
        <NameField
          changeValue={setSearchText}
          class="SideMenu--search"
          label="Search"
          placeholder="Search"
          testId="side-menu--search"
          value={searchText()}
        />
        <For each={sideMenuTabs}>
          {(tab) => (
            <div
              aria-label={tab.name}
              class={cn("SideMenu--list", {
                hidden: tab.id !== currentTabId(),
              })}
              data-testid={`side-menu--list-${tab.id}`}
              role="tabpanel"
            >
              <Show when={isDrawn(tab.id)}>{renderList(tab.id)}</Show>
            </div>
          )}
        </For>
      </div>
    </div>
  );
}
