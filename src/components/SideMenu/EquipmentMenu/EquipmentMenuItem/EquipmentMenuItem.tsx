import { createSignal, Match, Switch } from "solid-js";

import { items } from "../../../../data/game/items.json";
import { createClickAway } from "../../../../helpers/clickAway";
import {
  getHandDye,
  type IDyeChoice,
  isDyeable,
} from "../../../../helpers/clothesDye";
import { createEscapeKey } from "../../../../helpers/keyboard";
import { isTextSign } from "../../../../helpers/signText";
import SignTextField from "../../../SignTextField/SignTextField";
import { getMatchingSkins, getShownSkin } from "../../sideMenuItems";
import DyeMenu from "./DyeMenu/DyeMenu";
import EquipmentRow from "./EquipmentRow/EquipmentRow";

interface IProps {
  changeDye: (dye?: IDyeChoice) => void;
  date: number;
  dye?: IDyeChoice;
  equipmentId: string;
  isHidden?: boolean;
  isOpen: boolean;
  itemsImage: CanvasImageSource;
  search?: string;
  selectEquipment: (
    equipmentId: string,
    skin: string,
    text?: string,
    dye?: IDyeColor,
  ) => void;
  selectedItem?: ISelectedItem;
  setIsOpen: (isOpen: boolean) => void;
  turnEquipment: () => void;
}

export default function EquipmentMenuItem(props: IProps) {
  let rootRef: HTMLDivElement | undefined;

  const item = () => items[props.equipmentId];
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

  const isDyeableSkin = (skinKey: string) =>
    isDyeable({ equipmentId: props.equipmentId, skin: skinKey });

  const skinInHandThat = (isGood: (skinKey: string) => boolean) => {
    const skinKey = props.selectedItem?.skin;

    return skinKey !== undefined && isInHand(skinKey) && isGood(skinKey)
      ? skinKey
      : undefined;
  };

  const close = () => {
    if (props.isOpen) {
      props.setIsOpen(false);
    }
  };

  const selectDyed = (skinKey: string, dye: IDyeChoice | undefined) => {
    const colour = getHandDye(dye);

    if (colour === undefined) {
      props.selectEquipment(props.equipmentId, skinKey);
    } else {
      props.selectEquipment(props.equipmentId, skinKey, undefined, colour);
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
      selectDyed(skinKey, isDyeableSkin(skinKey) ? props.dye : undefined);
    }
  };

  const changeSignText = (skinKey: string, text: string) => {
    setSignText(text);
    props.selectEquipment(props.equipmentId, skinKey, text);
  };

  const changeDye = (skinKey: string, dye?: IDyeChoice) => {
    props.changeDye(dye);
    selectDyed(skinKey, dye);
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

  const renderPickItem = (skinKey: string, isTrigger?: boolean) => (
    <EquipmentRow
      date={props.date}
      equipmentId={props.equipmentId}
      isInHand={isInHand(skinKey)}
      isOpen={props.isOpen}
      isTrigger={isTrigger}
      itemsImage={props.itemsImage}
      select={() => {
        select(skinKey);
      }}
      selectedItem={props.selectedItem}
      setIsOpen={props.setIsOpen}
      skinKey={skinKey}
      turn={() => {
        turn(skinKey);
      }}
    />
  );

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

  const renderDyeOptions = (skinKey: () => string) => (
    <DyeMenu
      changeDye={(dye) => {
        changeDye(skinKey(), dye);
      }}
      dye={props.dye}
      equipmentId={props.equipmentId}
      skinKey={skinKey()}
    />
  );

  return (
    <div classList={{ hidden: props.isHidden === true }} ref={rootRef}>
      {renderPickItem(shownSkin(), true)}
      <Switch>
        <Match when={skinInHandThat(isTextSkin)}>
          {(skinKey) => renderTextOptions(skinKey())}
        </Match>
        <Match when={skinInHandThat(isDyeableSkin)}>{renderDyeOptions}</Match>
      </Switch>
      {props.isOpen && renderPicklist()}
    </div>
  );
}
