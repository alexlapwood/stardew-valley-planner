import { createMemo, Show } from "solid-js";

import { getSeasonName } from "../../../../../helpers/date";
import { getFurnitureLook } from "../../../../../helpers/furniture";
import { toIconLook } from "../../../../../helpers/iconFit";
import PanelIcon from "../../../PanelIcon/PanelIcon";
import TintedIcon from "../TintedIcon/TintedIcon";
import { getItemIconLooks } from "./itemIconLooks";

// turn is the turn of the thing in hand, on the row of its own skin.
interface IProps {
  date: number;
  dye?: IDyeColor;
  equipmentId: string;
  itemsImage: CanvasImageSource;
  skin: IItemSkin;
  skinKey: string;
  turn?: number;
}

export default function EquipmentIcon(props: IProps) {
  const turnLook = () =>
    props.turn === undefined
      ? undefined
      : getFurnitureLook({
          equipmentId: props.equipmentId,
          skin: props.skinKey,
          turn: props.turn,
        });
  // A seasonal row reads the date, so these memos keep the look of the season
  // and the panel does not fit the icon again on each new day.
  const rect = createMemo(
    () =>
      turnLook()?.sprite ??
      props.skin.spritesBySeason?.[getSeasonName(props.date)] ??
      props.skin.icon,
  );
  const look = createMemo(() => toIconLook("items", rect()));
  const isTinted = () =>
    props.dye !== undefined || props.skin.prismatic === true;

  return (
    <PanelIcon
      flipped={turnLook()?.flipped}
      look={look()}
      looks={getItemIconLooks(props.equipmentId)}
    >
      <Show when={isTinted()}>
        <TintedIcon
          itemsImage={props.itemsImage}
          sprite={rect()}
          thing={{
            dye: props.dye,
            equipmentId: props.equipmentId,
            skin: props.skinKey,
          }}
        />
      </Show>
    </PanelIcon>
  );
}
