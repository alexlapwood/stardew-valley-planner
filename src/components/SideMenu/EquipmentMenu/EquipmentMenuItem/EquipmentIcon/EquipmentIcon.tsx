import { Show } from "solid-js";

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

// The row of a thing that is turned in hand, such as a mannequin, shows the
// look that goes on the farm.
export default function EquipmentIcon(props: IProps) {
  const look = () =>
    props.turn === undefined
      ? undefined
      : getFurnitureLook({
          equipmentId: props.equipmentId,
          skin: props.skinKey,
          turn: props.turn,
        });
  const rect = () =>
    look()?.sprite ??
    props.skin.spritesBySeason?.[getSeasonName(props.date)] ??
    props.skin.icon;
  const isTinted = () =>
    props.dye !== undefined || props.skin.prismatic === true;

  return (
    <PanelIcon
      flipped={look()?.flipped}
      look={toIconLook("items", rect())}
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
