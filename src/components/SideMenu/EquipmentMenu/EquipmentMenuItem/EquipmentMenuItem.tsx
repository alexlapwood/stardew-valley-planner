import cn from "clsx";
import { createSignal, Show } from "solid-js";

import { items } from "../../../../data/game/items.json";
import { createClickAway } from "../../../../helpers/clickAway";
import { getLookCount } from "../../../../helpers/furniture";
import { createEscapeKey } from "../../../../helpers/keyboard";
import { isTextSign } from "../../../../helpers/signText";
import BigText from "../../../BigText/BigText";
import SignTextField from "../../../SignTextField/SignTextField";
import { getMatchingSkins, getShownSkin } from "../../sideMenuItems";
import EquipmentIcon from "./EquipmentIcon/EquipmentIcon";

interface IProps {
  date: number;
  equipmentId: string;
  isHidden?: boolean;
  isOpen: boolean;
  search?: string;
  selectEquipment: (equipmentId: string, skin: string, text?: string) => void;
  selectedItem?: ISelectedItem;
  setIsOpen: (isOpen: boolean) => void;
  turnEquipment: () => void;
}

export default function EquipmentMenuItem(props: IProps) {
  let rootRef: HTMLDivElement | undefined;

  const item = () => items[props.equipmentId];
  const hasSkins = () => item().skinOrder.length > 1;
  const [pickedSkin, setPickedSkin] = createSignal<string>();
  const [signText, setSignText] = createSignal("");
  const currentSkin = () => pickedSkin() ?? item().skinOrder[0];
  const search = () => props.search ?? "";
  const shownSkin = () =>
    getShownSkin(props.equipmentId, currentSkin(), search());

  const isSelected = () =>
    props.selectedItem?.type === "equipment" &&
    props.selectedItem.id === props.equipmentId;

  const isInHand = (skinKey: string) =>
    isSelected() && props.selectedItem?.skin === skinKey;

  const isTextSkin = (skinKey: string) =>
    isTextSign({ equipmentId: props.equipmentId, skin: skinKey });

  const textSkinInHand = () => {
    const skinKey = props.selectedItem?.skin;

    return skinKey !== undefined && isInHand(skinKey) && isTextSkin(skinKey)
      ? skinKey
      : undefined;
  };

  const close = () => {
    if (props.isOpen) {
      props.setIsOpen(false);
    }
  };

  // As the paint keeps its colours, the row keeps the text of the sign for
  // the next time that the user picks it.
  const select = (skinKey: string) => {
    close();
    setPickedSkin(skinKey);

    if (isTextSkin(skinKey)) {
      props.selectEquipment(props.equipmentId, skinKey, signText());
    } else {
      props.selectEquipment(props.equipmentId, skinKey);
    }
  };

  const changeSignText = (skinKey: string, text: string) => {
    setSignText(text);
    props.selectEquipment(props.equipmentId, skinKey, text);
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
        <div class="sdv-list-item-icon">
          <EquipmentIcon
            date={props.date}
            equipmentId={props.equipmentId}
            skin={skin}
            skinKey={skinKey}
            turn={isInHand(skinKey) ? props.selectedItem?.turn : undefined}
          />
        </div>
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

  // The plan does not change the text of a sign that is down, so the text
  // goes in the sign in hand, before it goes down.
  const renderTextOptions = (skinKey: string) => (
    <div class="SignTextMenu" data-testid="sign-text-menu">
      <SignTextField
        changeValue={(text) => {
          changeSignText(skinKey, text);
        }}
        testId={`sign-text--${props.equipmentId}`}
        value={signText()}
      />
    </div>
  );

  return (
    <div classList={{ hidden: props.isHidden === true }} ref={rootRef}>
      {renderPickItem(shownSkin(), true)}
      <Show when={textSkinInHand()}>
        {(skinKey) => renderTextOptions(skinKey())}
      </Show>
      {props.isOpen && renderPicklist()}
    </div>
  );
}
