import {
  getUndyedSliders,
  type TDyeChoice,
} from "../../../../../helpers/clothesDye";
import {
  chooseColor,
  getChosenColor,
} from "../../../../../helpers/colorChoice";
import {
  dyeSliderRange,
  getDyeSwatch,
  getDyeTrackColours,
  type TDyeChannel,
} from "../../../../../helpers/dyePots";
import ColorSliders, {
  type ISliderChannel,
} from "../../../../ColorSliders/ColorSliders";

interface IProps {
  changeDye: (dye?: TDyeChoice) => void;
  dye?: TDyeChoice;
  equipmentId: string;
  skinKey: string;
}

const dyeChannels: readonly ISliderChannel<TDyeChannel>[] = [
  { channel: "hue", letter: "H", name: "hue", ...dyeSliderRange },
  { channel: "saturation", letter: "S", name: "saturation", ...dyeSliderRange },
  { channel: "value", letter: "V", name: "value", ...dyeSliderRange },
];

export default function DyeMenu(props: IProps) {
  return (
    <div class="DyeMenu" data-testid="dye-menu">
      <ColorSliders
        changeColor={(sliders) => {
          props.changeDye(chooseColor(props.dye, sliders));
        }}
        channels={dyeChannels}
        color={getChosenColor(props.dye)}
        defaultColor={
          props.dye?.sliders ??
          getUndyedSliders({
            equipmentId: props.equipmentId,
            skin: props.skinKey,
          })
        }
        getSwatch={getDyeSwatch}
        getTrackColors={getDyeTrackColours}
        id={props.equipmentId}
        kind="dye"
        name="Dye"
      />
    </div>
  );
}
