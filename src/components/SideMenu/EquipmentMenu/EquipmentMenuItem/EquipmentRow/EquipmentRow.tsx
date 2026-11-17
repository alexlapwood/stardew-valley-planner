import cn from "clsx";
import { Show } from "solid-js";

import { items } from "../../../../../data/game/items.json";
import { getLookCount } from "../../../../../helpers/furniture";
import BigText from "../../../../BigText/BigText";
import EquipmentIcon from "../EquipmentIcon/EquipmentIcon";

interface IProps {
  date: number;
  equipmentId: string;
  isInHand: boolean;
  isOpen: boolean;
  isTrigger?: boolean;
  itemsImage: CanvasImageSource;
  select: () => void;
  selectedItem?: ISelectedItem;
  setIsOpen: (isOpen: boolean) => void;
  skinKey: string;
  turn: () => void;
}

export default function EquipmentRow(props: IProps) {
  const item = () => items[props.equipmentId];
  const hasSkins = () => item().skinOrder.length > 1;

  return (
    <Show when={item().skins[props.skinKey]}>
      {(skin) => (
        <div
          class={cn("sdv-list-item", "flex-horizontal", {
            selected: props.isInHand,
          })}
          data-testid={`equipment-${props.equipmentId}--${props.skinKey}`}
          onClick={() => {
            props.select();
          }}
        >
          <div class="sdv-list-item-icon">
            <EquipmentIcon
              date={props.date}
              dye={props.isInHand ? props.selectedItem?.dye : undefined}
              equipmentId={props.equipmentId}
              itemsImage={props.itemsImage}
              skin={skin()}
              skinKey={props.skinKey}
              turn={props.isInHand ? props.selectedItem?.turn : undefined}
            />
          </div>
          <div class="EquipmentMenuItem--name flex">
            <BigText>{skin().name}</BigText>
          </div>

          {props.isTrigger === true && (
            <>
              {getLookCount(props.equipmentId, props.skinKey) > 1 && (
                <button
                  aria-label="Turn"
                  class="EquipmentMenuItem--turn"
                  data-testid={`equipment-turn--${props.equipmentId}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    props.turn();
                  }}
                  type="button"
                >
                  <span aria-hidden="true">⟳</span>
                </button>
              )}
              {hasSkins() && (
                <button
                  aria-expanded={props.isOpen}
                  aria-label={`Skins for ${skin().name}`}
                  class={cn("EquipmentMenuItem--toggle", {
                    "sdv-button-down": !props.isOpen,
                    "sdv-button-up": props.isOpen,
                  })}
                  data-testid="equipment-dropdown--trigger"
                  onClick={(event) => {
                    event.stopPropagation();
                    props.setIsOpen(!props.isOpen);
                  }}
                />
              )}
            </>
          )}
        </div>
      )}
    </Show>
  );
}
