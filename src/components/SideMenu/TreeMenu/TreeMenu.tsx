import { For } from "solid-js";

import { treeRowKeys } from "../sideMenuItems";
import TreeMenuItem from "./TreeMenuItem/TreeMenuItem";

interface IProps {
  date: number;
  openDropdownId?: string;
  search?: string;
  selectTree: (treeId: string) => void;
  selectedItem?: ISelectedItem;
  setOpenDropdownId: (dropdownId: string | undefined) => void;
  // A search hides the other rows instead of removing them, so a row keeps
  // its picked look.
  shownRowKeys?: ReadonlySet<string>;
}

// The item rows share the open dropdown, and their ids are item ids, so the
// id of a tree row has its own prefix.
const getDropdownId = (rowKey: string) => `tree--${rowKey}`;

export default function TreeMenu(props: IProps) {
  return (
    <div class="TreeMenu">
      <For each={treeRowKeys}>
        {(rowKey) => (
          <TreeMenuItem
            date={props.date}
            isHidden={props.shownRowKeys?.has(rowKey) === false}
            isOpen={props.openDropdownId === getDropdownId(rowKey)}
            rowKey={rowKey}
            search={props.search}
            selectTree={props.selectTree}
            selectedItem={props.selectedItem}
            setIsOpen={(isOpen) => {
              props.setOpenDropdownId(
                isOpen ? getDropdownId(rowKey) : undefined,
              );
            }}
          />
        )}
      </For>
    </div>
  );
}
