import { For } from "solid-js";

import type { TDyeChoice } from "../../../helpers/clothesDye";
import EquipmentMenuItem from "./EquipmentMenuItem/EquipmentMenuItem";

interface IProps {
  changeDye: (dye?: TDyeChoice) => void;
  date: number;
  dye?: TDyeChoice;
  equipmentIds: string[];
  itemsImage: CanvasImageSource;
  openDropdownId?: string;
  search?: string;
  selectEquipment: (
    equipmentId: string,
    skin: string,
    text?: string,
    dye?: IDyeColor,
  ) => void;
  selectedItem?: ISelectedItem;
  setOpenDropdownId: (equipmentId: string | undefined) => void;
  // A search hides the other rows instead of removing them, so each row keeps
  // its picked skin.
  shownIds?: ReadonlySet<string>;
  turnEquipment: () => void;
}

export default function EquipmentMenu(props: IProps) {
  return (
    <div class="EquipmentMenu">
      <For each={props.equipmentIds}>
        {(equipmentId) => (
          <EquipmentMenuItem
            changeDye={props.changeDye}
            date={props.date}
            dye={props.dye}
            equipmentId={equipmentId}
            isHidden={props.shownIds?.has(equipmentId) === false}
            isOpen={props.openDropdownId === equipmentId}
            itemsImage={props.itemsImage}
            search={props.search}
            selectEquipment={props.selectEquipment}
            selectedItem={props.selectedItem}
            setIsOpen={(isOpen) => {
              props.setOpenDropdownId(isOpen ? equipmentId : undefined);
            }}
            turnEquipment={props.turnEquipment}
          />
        )}
      </For>
    </div>
  );
}
