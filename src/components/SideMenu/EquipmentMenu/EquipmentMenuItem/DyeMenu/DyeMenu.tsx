import {
  chooseDye,
  getUndyedSliders,
  type IDyeChoice,
} from "../../../../../helpers/clothesDye";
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
  changeDye: (dye?: IDyeChoice) => void;
  dye?: IDyeChoice;
  equipmentId: string;
  skinKey: string;
}

const dyeChannels: readonly ISliderChannel<TDyeChannel>[] = [
  { channel: "hue", letter: "H", name: "hue", ...dyeSliderRange },
  { channel: "saturation", letter: "S", name: "saturation", ...dyeSliderRange },
  { channel: "value", letter: "V", name: "value", ...dyeSliderRange },
];

// The sliders start at the colour of the piece, as the dye pots do, until the
// user moves them.
export default function DyeMenu(props: IProps) {
  return (
    <div class="DyeMenu" data-testid="dye-menu">
      <ColorSliders
        changeColor={(sliders) => {
          props.changeDye(chooseDye(props.dye, sliders));
        }}
        channels={dyeChannels}
        color={props.dye?.isDyed === true ? props.dye.sliders : undefined}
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
