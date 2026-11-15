import cn from "clsx";
import { createSignal, For, Show } from "solid-js";

import { trees } from "../../../../data/game/trees.json";
import { atlasSprite } from "../../../../helpers/atlas";
import { createClickAway } from "../../../../helpers/clickAway";
import { getSeasonName } from "../../../../helpers/date";
import { getIncomeTooltip } from "../../../../helpers/income";
import { createEscapeKey } from "../../../../helpers/keyboard";
import { getSaplingCost, getTreeIncome } from "../../../../helpers/treeIncome";
import BigText from "../../../BigText/BigText";
import FitSprite from "../../../FitSprite/FitSprite";
import Sprite from "../../../Sprite/Sprite";
import Tooltip from "../../../Tooltip/Tooltip";
import {
  getMatchingTreeLooks,
  getShownTreeLook,
  getTreeLookName,
  getTreeLooks,
} from "../../sideMenuItems";

interface IProps {
  date: number;
  isHidden?: boolean;
  isOpen: boolean;
  rowKey: string;
  search?: string;
  selectTree: (treeId: string) => void;
  selectedItem?: ISelectedItem;
  setIsOpen: (isOpen: boolean) => void;
}

const iconSize = 16;

const getIcon = (tree: TTree) =>
  tree.type === "wildTree" ? tree.sprites.seed : tree.sprites.sapling;

// The looks of a row grow from 1 seed, so each look shows its full-grown tree
// in the season, shrunk to fit, or its stump in a season that it is a stump.
function getLookIcon(tree: TTree, date: number) {
  if (tree.type !== "wildTree") {
    return tree.sprites.sapling;
  }

  const sprites = tree.sprites.seasons[getSeasonName(date)];

  return sprites?.mature ?? sprites?.stump ?? tree.sprites.seed;
}

export default function TreeMenuItem(props: IProps) {
  let rootRef: HTMLDivElement | undefined;
  let rowRef: HTMLDivElement | undefined;

  const looks = () => getTreeLooks(props.rowKey);
  const hasLooks = () => looks().length > 1;
  const [pickedTreeId, setPickedTreeId] = createSignal<string>();
  const search = () => props.search ?? "";
  const shownTreeId = () =>
    getShownTreeLook(props.rowKey, pickedTreeId() ?? looks()[0], search());
  const shownTree = () => trees[shownTreeId()];

  const isInHand = (treeId: string) =>
    props.selectedItem?.type === "tree" && props.selectedItem.id === treeId;

  // A wild tree gives no fruit, so it has no income.
  const getTooltip = (tree: TTree) =>
    tree.type === "wildTree"
      ? []
      : getIncomeTooltip({
          cost: getSaplingCost(tree),
          income: getTreeIncome(tree, props.date),
          sell: tree.sell,
        });

  const close = () => {
    if (props.isOpen) {
      props.setIsOpen(false);
    }
  };

  const select = (treeId: string) => {
    close();
    setPickedTreeId(treeId);
    props.selectTree(treeId);
  };

  createClickAway(
    () => rootRef,
    () => props.isOpen,
    close,
  );
  createEscapeKey(() => props.isOpen, close);

  return (
    <div classList={{ hidden: props.isHidden === true }} ref={rootRef}>
      <div
        class={cn("sdv-list-item", "flex-horizontal", {
          selected: isInHand(shownTreeId()),
        })}
        data-testid={`tree--${shownTreeId()}`}
        onClick={() => {
          select(shownTreeId());
        }}
        ref={rowRef}
      >
        <div class="sdv-list-item-icon">
          <Sprite {...atlasSprite("trees", getIcon(shownTree()))} />
        </div>
        <div class="TreeMenuItem--name flex">
          <BigText>{shownTree().name}</BigText>
        </div>
        <Show when={hasLooks()}>
          <button
            aria-expanded={props.isOpen}
            aria-label={`Looks for ${shownTree().name}`}
            class={cn("TreeMenuItem--toggle", {
              "sdv-button-down": !props.isOpen,
              "sdv-button-up": props.isOpen,
            })}
            data-testid="tree-dropdown--trigger"
            onClick={(event) => {
              event.stopPropagation();
              props.setIsOpen(!props.isOpen);
            }}
            type="button"
          />
        </Show>
      </div>
      <Tooltip anchor={() => rowRef} lines={getTooltip(shownTree())} />
      <Show when={props.isOpen}>
        <For each={getMatchingTreeLooks(props.rowKey, search())}>
          {(treeId) => (
            <div class="margin-left">
              <div
                class={cn("sdv-list-item", "flex-horizontal", {
                  selected: isInHand(treeId),
                })}
                data-testid={`tree--${treeId}`}
                onClick={() => {
                  select(treeId);
                }}
              >
                <div class="sdv-list-item-icon">
                  <FitSprite
                    {...atlasSprite(
                      "trees",
                      getLookIcon(trees[treeId], props.date),
                    )}
                    size={iconSize}
                  />
                </div>
                <div class="TreeMenuItem--name flex">
                  <BigText>{getTreeLookName(treeId)}</BigText>
                </div>
              </div>
            </div>
          )}
        </For>
      </Show>
    </div>
  );
}
