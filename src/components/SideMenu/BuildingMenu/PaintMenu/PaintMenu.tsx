import { For } from "solid-js";

import {
  brushRanges,
  choosePaint,
  defaultBrushColor,
  getBrushSwatch,
  getPaintedSliders,
  getTrackColors,
  paintRegions,
  type TBrushChannel,
  type TPaintChoices,
} from "../../../../helpers/paintBrush";
import ColorSliders, {
  type ISliderChannel,
} from "../../../ColorSliders/ColorSliders";

interface IProps {
  changeChoices: (choices: TPaintChoices) => void;
  choices: TPaintChoices;
}

const channels: readonly ISliderChannel<TBrushChannel>[] = [
  { channel: "hue", letter: "H", name: "hue", ...brushRanges.hue },
  {
    channel: "saturation",
    letter: "S",
    name: "saturation",
    ...brushRanges.saturation,
  },
  {
    channel: "lightness",
    letter: "L",
    name: "lightness",
    ...brushRanges.lightness,
  },
];

// The sliders of each region, as in the game's paint menu (SV ›
// BuildingPaintMenu). A region starts with no paint and the sliders where the
// game starts them, and the first move of a slider paints the region.
export default function PaintMenu(props: IProps) {
  return (
    <div class="PaintMenu" data-testid="paint-menu">
      <For each={paintRegions}>
        {(region) => (
          <ColorSliders
            changeColor={(sliders) => {
              props.changeChoices({
                ...props.choices,
                [region.id]: choosePaint(props.choices[region.id], sliders),
              });
            }}
            channels={channels}
            color={getPaintedSliders(props.choices[region.id])}
            defaultColor={
              props.choices[region.id]?.sliders ?? defaultBrushColor
            }
            getSwatch={getBrushSwatch}
            getTrackColors={getTrackColors}
            id={region.id}
            kind="paint"
            name={region.name}
          />
        )}
      </For>
    </div>
  );
}
