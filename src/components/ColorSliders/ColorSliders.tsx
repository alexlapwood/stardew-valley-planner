import "./ColorSliders.css";

import { For } from "solid-js";

import { getTrackGradient } from "../../helpers/sliderTracks";
import BigText from "../BigText/BigText";

export interface ISliderChannel<TChannel extends string> {
  channel: TChannel;
  letter: string;
  max: number;
  min: number;
  name: string;
}

type TSliderColor<TChannel extends string> = Record<TChannel, number>;

interface IProps<TChannel extends string> {
  changeColor: (color?: TSliderColor<TChannel>) => void;
  channels: readonly ISliderChannel<TChannel>[];
  color?: TSliderColor<TChannel>;
  defaultColor: TSliderColor<TChannel>;
  getSwatch: (color: TSliderColor<TChannel>) => string;
  getTrackColors: (
    channel: TChannel,
    color: TSliderColor<TChannel>,
  ) => readonly string[];
  id: string;
  kind: "dye" | "paint";
  name: string;
}

export default function ColorSliders<TChannel extends string>(
  props: IProps<TChannel>,
) {
  const shownColor = () => props.color ?? props.defaultColor;
  const hasColor = () => props.color !== undefined;

  return (
    <div
      aria-label={props.name}
      class="ColorSliders"
      data-testid={`${props.kind}-region--${props.id}`}
      role="group"
    >
      <div class="ColorSliders--heading">
        <div class="flex">
          <BigText>{props.name}</BigText>
        </div>
        <div
          class="ColorSliders--swatch"
          classList={{ hidden: !hasColor() }}
          data-testid={`${props.kind}-swatch--${props.id}`}
          style={{ "background-color": props.getSwatch(shownColor()) }}
        />
        <label class="ColorSliders--none">
          <input
            aria-label={`${props.name}: no ${props.kind}`}
            checked={!hasColor()}
            data-testid={`${props.kind}-no-${props.kind}--${props.id}`}
            onChange={(event) => {
              props.changeColor(
                event.currentTarget.checked ? undefined : shownColor(),
              );
            }}
            type="checkbox"
          />
          <BigText>{`No ${props.kind}`}</BigText>
        </label>
      </div>
      <For each={props.channels}>
        {({ channel, letter, max, min, name }) => (
          <div class="ColorSliders--slider-row">
            <div aria-hidden="true" class="ColorSliders--letter">
              <BigText>{letter}</BigText>
            </div>
            <input
              aria-label={`${props.name} ${name}`}
              class="ColorSliders--slider"
              data-testid={`${props.kind}-slider--${props.id}--${channel}`}
              max={max}
              min={min}
              onInput={(event) => {
                props.changeColor({
                  ...shownColor(),
                  [channel]: Number(event.currentTarget.value),
                });
              }}
              step="1"
              style={{
                "--track": getTrackGradient(
                  props.getTrackColors(channel, shownColor()),
                ),
              }}
              type="range"
              value={shownColor()[channel]}
            />
          </div>
        )}
      </For>
    </div>
  );
}
