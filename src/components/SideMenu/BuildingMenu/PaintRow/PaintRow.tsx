import cn from "clsx";
import { createSignal, Show } from "solid-js";

import {
  type TPaintChoices,
  toBrushColors,
} from "../../../../helpers/paintBrush";
import BigText from "../../../BigText/BigText";
import { paintRow } from "../../buildingRows";
import PaintMenu from "../PaintMenu/PaintMenu";

interface IProps {
  isHidden: boolean;
  selectItem: (item: ISelectedItem) => void;
  selectedItem?: ISelectedItem;
}

const paintItem: ISelectedItem = { id: paintRow.key, type: "paint" };

export default function PaintRow(props: IProps) {
  const [choices, setChoices] = createSignal<TPaintChoices>({});

  const isSelected = () => props.selectedItem?.type === paintItem.type;

  const selectPaint = (newChoices = choices()) => {
    setChoices(newChoices);
    props.selectItem({ ...paintItem, colors: toBrushColors(newChoices) });
  };

  return (
    <div classList={{ hidden: props.isHidden }}>
      <div
        class={cn("sdv-list-item", { selected: isSelected() })}
        data-testid={paintRow.key}
        onClick={() => {
          selectPaint();
        }}
      >
        <div class="sdv-list-item-icon">
          <span aria-hidden="true" class="BuildingMenu--paint-icon">
            🎨
          </span>
        </div>
        <div>
          <BigText>{paintRow.name}</BigText>
        </div>
      </div>
      <Show when={isSelected()}>
        <PaintMenu changeChoices={selectPaint} choices={choices()} />
      </Show>
    </div>
  );
}
