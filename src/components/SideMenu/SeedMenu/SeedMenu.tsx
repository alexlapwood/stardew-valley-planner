import cn from "clsx";
import { For } from "solid-js";

import { crops } from "../../../data/game/crops.json";
import { giantCrops } from "../../../data/game/giantCrops.json";
import { getSeedCost } from "../../../helpers/crop";
import { getCropIncome, getCropProfit } from "../../../helpers/cropIncome";
import { toIconLook } from "../../../helpers/iconFit";
import { getIncomeTooltip } from "../../../helpers/income";
import BigText from "../../BigText/BigText";
import Tooltip from "../../Tooltip/Tooltip";
import PanelIcon from "../PanelIcon/PanelIcon";
import { getCropRows, type ICropRow } from "../sideMenuItems";

interface IProps {
  cropIds: string[];
  date: number;
  giantCropIds?: readonly string[];
  selectCrop: (cropId: string) => void;
  selectGiantCrop?: (giantCropId: string) => void;
  selectedItem?: ISelectedItem;
}

export default function SeedMenu(props: IProps) {
  const getTooltip = (crop: ICrop) =>
    getIncomeTooltip({
      cost: getSeedCost(crop),
      income: getCropIncome(crop, props.date),
      profit: getCropProfit(crop, props.date),
      sell: crop.sell,
    });

  const rows = () => getCropRows(props.cropIds, props.giantCropIds ?? []);

  const isSelected = ({ id, type }: ICropRow) =>
    props.selectedItem !== undefined &&
    props.selectedItem.type === type &&
    props.selectedItem.id === id;

  const renderSeed = (row: ICropRow) => {
    let rowRef: HTMLDivElement | undefined;

    return (
      <>
        <div
          class={cn("sdv-list-item", { selected: isSelected(row) })}
          data-testid={`seed--${row.id}`}
          onClick={() => {
            props.selectCrop(row.id);
          }}
          ref={rowRef}
        >
          <div class="sdv-list-item-icon">
            <PanelIcon look={toIconLook("crops", crops[row.id].sprites.seed)} />
          </div>
          <div>
            <BigText>{crops[row.id].name}</BigText>
          </div>
        </div>
        <Tooltip anchor={() => rowRef} lines={getTooltip(crops[row.id])} />
      </>
    );
  };

  const renderGiantCrop = (row: ICropRow) => (
    <div
      class={cn("sdv-list-item", { selected: isSelected(row) })}
      data-testid={`giant-crop--${row.id}`}
      onClick={() => {
        props.selectGiantCrop?.(row.id);
      }}
    >
      <div class="sdv-list-item-icon">
        <PanelIcon look={toIconLook("giantCrops", giantCrops[row.id].icon)} />
      </div>
      <div>
        <BigText>{giantCrops[row.id].name}</BigText>
      </div>
    </div>
  );

  return (
    <div class="SeedMenu">
      <For each={rows()}>
        {(row) =>
          row.type === "crop" ? renderSeed(row) : renderGiantCrop(row)
        }
      </For>
    </div>
  );
}
