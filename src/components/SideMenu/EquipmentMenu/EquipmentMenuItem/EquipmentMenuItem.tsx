import cn from "clsx";
import { createSignal } from "solid-js";

import { items } from "../../../../data/game/items.json";
import { atlasSprite } from "../../../../helpers/atlas";
import { createClickAway } from "../../../../helpers/clickAway";
import { getSeasonName } from "../../../../helpers/date";
import { getFurnitureLook, getLookCount } from "../../../../helpers/furniture";
import { createEscapeKey } from "../../../../helpers/keyboard";
import BigText from "../../../BigText/BigText";
import FitSprite from "../../../FitSprite/FitSprite";
import Sprite from "../../../Sprite/Sprite";
import { getMatchingSkins, getShownSkin } from "../../sideMenuItems";

interface IProps {
  date: number;
  equipmentId: string;
  isHidden?: boolean;
  isOpen: boolean;
  search?: string;
  selectEquipment: (equipmentId: string, skin: string) => void;
  selectedItem?: ISelectedItem;
  setIsOpen: (isOpen: boolean) => void;
  turnEquipment: () => void;
}

const iconSize = 16;

export default function EquipmentMenuItem(props: IProps) {
  let rootRef: HTMLDivElement | undefined;

  const item = () => items[props.equipmentId];
  const hasSkins = () => item().skinOrder.length > 1;
  const [pickedSkin, setPickedSkin] = createSignal<string>();
  const currentSkin = () => pickedSkin() ?? item().skinOrder[0];
  const search = () => props.search ?? "";
  const shownSkin = () =>
    getShownSkin(props.equipmentId, currentSkin(), search());

  const isSelected = () =>
    props.selectedItem?.type === "equipment" &&
    props.selectedItem.id === props.equipmentId;

  const isInHand = (skinKey: string) =>
    isSelected() && props.selectedItem?.skin === skinKey;

  const close = () => {
    if (props.isOpen) {
      props.setIsOpen(false);
    }
  };

  const select = (skinKey: string) => {
    close();
    setPickedSkin(skinKey);
    props.selectEquipment(props.equipmentId, skinKey);
  };

  // As the arrows of a building row do, the button also picks its row, so the
  // first click on a row that is not in hand already shows the next look.
  const turn = (skinKey: string) => {
    close();

    if (!isInHand(skinKey)) {
      select(skinKey);
    }

    props.turnEquipment();
  };

  const getHandLook = (skinKey: string) => {
    const turnInHand = props.selectedItem?.turn;

    return isInHand(skinKey) && turnInHand !== undefined
      ? getFurnitureLook({
          equipmentId: props.equipmentId,
          skin: skinKey,
          turn: turnInHand,
        })
      : undefined;
  };

  createClickAway(
    () => rootRef,
    () => props.isOpen,
    close,
  );
  createEscapeKey(() => props.isOpen, close);

  const renderPicklist = () =>
    getMatchingSkins(props.equipmentId, search()).map((skin) => (
      <div class="margin-left">{renderPickItem(skin)}</div>
    ));

  // A piece of furniture can be many tiles wide, so it shrinks to fit the icon
  // box, as a building does. The row of the piece in hand shows the look that
  // goes on the farm.
  const renderIcon = (skinKey: string, skin: IItemSkin) => {
    const rect = skin.spritesBySeason?.[getSeasonName(props.date)] ?? skin.icon;

    if (item().kind === "furniture") {
      const handLook = getHandLook(skinKey);

      return (
        <FitSprite
          {...atlasSprite("items", handLook?.sprite ?? rect)}
          flipped={handLook?.flipped}
          size={iconSize}
        />
      );
    }

    const scale = Math.min(1, iconSize / Math.max(rect[2], rect[3]));

    return (
      <div
        style={{
          height: `${iconSize}px`,
          transform: `scale(${scale})`,
          "transform-origin": "top center",
          "white-space": "nowrap",
          width: `${iconSize}px`,
        }}
      >
        <Sprite {...atlasSprite("items", rect)} />
      </div>
    );
  };

  const renderPickItem = (skinKey: string, isTrigger?: boolean) => {
    const skin = item().skins[skinKey];

    if (skin === undefined) {
      return undefined;
    }

    return (
      <div
        class={cn("sdv-list-item", "flex-horizontal", {
          selected: isInHand(skinKey),
        })}
        data-testid={`equipment-${props.equipmentId}--${skinKey}`}
        onClick={() => {
          select(skinKey);
        }}
      >
        <div class="sdv-list-item-icon">{renderIcon(skinKey, skin)}</div>
        <div class="EquipmentMenuItem--name flex">
          <BigText>{skin.name}</BigText>
        </div>

        {isTrigger === true && (
          <>
            {getLookCount(props.equipmentId, skinKey) > 1 && (
              <button
                aria-label="Turn"
                class="EquipmentMenuItem--turn"
                data-testid={`equipment-turn--${props.equipmentId}`}
                onClick={(event) => {
                  event.stopPropagation();
                  turn(skinKey);
                }}
                type="button"
              >
                <span aria-hidden="true">⟳</span>
              </button>
            )}
            {hasSkins() && (
              <button
                aria-expanded={props.isOpen}
                aria-label={`Skins for ${skin.name}`}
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
    );
  };

  return (
    <div classList={{ hidden: props.isHidden === true }} ref={rootRef}>
      {renderPickItem(shownSkin(), true)}
      {props.isOpen && renderPicklist()}
    </div>
  );
}
