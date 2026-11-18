import { For, Show } from "solid-js";

import { bushRow, getTreeRowKeys } from "../treeRows";
import BushRow from "./BushRow/BushRow";
import TreeMenuItem from "./TreeMenuItem/TreeMenuItem";

interface IProps {
  date: number;
  hasBushRow?: boolean;
  openDropdownId?: string;
  search?: string;
  selectBush?: () => void;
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
  const isHidden = (rowKey: string) =>
    props.shownRowKeys?.has(rowKey) === false;

  return (
    <div class="TreeMenu">
      <For each={getTreeRowKeys(props.hasBushRow === true)}>
        {(rowKey) => (
          <Show
            fallback={
              <TreeMenuItem
                date={props.date}
                isHidden={isHidden(rowKey)}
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
            }
            when={rowKey === bushRow.key}
          >
            <BushRow
              date={props.date}
              isHidden={isHidden(rowKey)}
              selectBush={() => {
                props.selectBush?.();
              }}
              selectedItem={props.selectedItem}
            />
          </Show>
        )}
      </For>
    </div>
  );
}
