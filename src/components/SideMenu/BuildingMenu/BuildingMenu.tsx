import cn from "clsx";
import { createSignal, For, Show } from "solid-js";

import {
  getSkinKeys,
  getSkinName,
  hasSkins,
  stepSkin,
} from "../../../helpers/buildingSkins";
import { getBuildingTooltip } from "../../../helpers/buildingTooltip";
import { getSeasonName } from "../../../helpers/date";
import BigText from "../../BigText/BigText";
import Tooltip from "../../Tooltip/Tooltip";
import { buildingRows, type IBuildingRow, paintRow } from "../buildingRows";
import PanelIcon from "../PanelIcon/PanelIcon";
import { getShownBuildingSkin } from "../sideMenuItems";
import { getBuildingLook, getBuildingLooks } from "./buildingIconLooks";
import PaintRow from "./PaintRow/PaintRow";

interface IProps {
  date: number;
  search?: string;
  selectItem: (item: ISelectedItem) => void;
  selectedItem?: ISelectedItem;
  shownKeys?: ReadonlySet<string>;
}

const skinSteps = [
  { label: "Previous look", name: "previous", step: -1 },
  { label: "Next look", name: "next", step: 1 },
] as const;

const hasSkinPicker = ({ buildingId, item }: IBuildingRow) =>
  item?.type === "building" && hasSkins(buildingId);

const getLooks = (row: IBuildingRow) =>
  getBuildingLooks(
    row.buildingId,
    hasSkinPicker(row) ? getSkinKeys(row.buildingId) : [row.lookKey],
  );

export default function BuildingMenu(props: IProps) {
  const [pickedSkins, setPickedSkins] = createSignal<
    Readonly<Partial<Record<string, string>>>
  >({});

  const isSelected = ({ item }: IBuildingRow) =>
    item !== undefined &&
    props.selectedItem?.type === item.type &&
    props.selectedItem.id === item.id;

  const getShownSkin = (row: IBuildingRow) =>
    hasSkinPicker(row)
      ? getShownBuildingSkin(
          row.buildingId,
          pickedSkins()[row.buildingId] ?? row.buildingId,
          props.search ?? "",
        )
      : undefined;

  const getName = (row: IBuildingRow) => {
    const skin = getShownSkin(row);

    return skin === undefined ? row.name : getSkinName(row.buildingId, skin);
  };

  const getTooltip = (row: IBuildingRow) =>
    row.item === undefined
      ? []
      : getBuildingTooltip({ ...row.item, skin: getShownSkin(row) });

  const getLook = (row: IBuildingRow) =>
    getBuildingLook(
      row.buildingId,
      getSeasonName(props.date),
      getShownSkin(row) ?? row.lookKey,
    );

  // As for an item, picking a skin also selects the row, so the next click on
  // the farm uses that skin.
  const select = ({ buildingId, item }: IBuildingRow, skin?: string) => {
    if (item === undefined) {
      return;
    }

    if (skin === undefined) {
      props.selectItem(item);
      return;
    }

    setPickedSkins({ ...pickedSkins(), [buildingId]: skin });
    props.selectItem({ ...item, skin });
  };

  return (
    <div class="BuildingMenu">
      <PaintRow
        isHidden={props.shownKeys?.has(paintRow.key) === false}
        selectItem={props.selectItem}
        selectedItem={props.selectedItem}
      />
      <For each={buildingRows}>
        {(row) => {
          let rowRef: HTMLDivElement | undefined;

          return (
            <div
              classList={{
                hidden: props.shownKeys?.has(row.key) === false,
                "margin-left": row.parentKey !== undefined,
              }}
            >
              <div
                class={cn("sdv-list-item", {
                  "BuildingMenu--label": row.item === undefined,
                  selected: isSelected(row),
                })}
                data-skin={getShownSkin(row)}
                data-testid={row.key}
                onClick={() => {
                  select(row, getShownSkin(row));
                }}
                ref={rowRef}
              >
                <div class="sdv-list-item-icon">
                  <PanelIcon look={getLook(row)} looks={getLooks(row)} />
                </div>
                <div class={hasSkinPicker(row) ? "flex" : undefined}>
                  <BigText>{getName(row)}</BigText>
                </div>
                <Show when={hasSkinPicker(row)}>
                  <For each={skinSteps}>
                    {({ label, name, step }) => (
                      <button
                        aria-label={label}
                        class={cn(
                          "BuildingMenu--skin-button",
                          `sdv-button-${name === "next" ? "right" : "left"}`,
                        )}
                        data-testid={`building-skin--${row.buildingId}--${name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          select(
                            row,
                            stepSkin(
                              row.buildingId,
                              getShownSkin(row) ?? row.buildingId,
                              step,
                            ),
                          );
                        }}
                        type="button"
                      />
                    )}
                  </For>
                </Show>
              </div>
              <Tooltip anchor={() => rowRef} lines={getTooltip(row)} />
            </div>
          );
        }}
      </For>
    </div>
  );
}
