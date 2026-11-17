import type { TRgb } from "./prismaticColour";
import { toCssRgb } from "./sliderTracks";

export interface IDyeSliders {
  hue: number;
  saturation: number;
  value: number;
}

export type TDyeChannel = keyof IDyeSliders;

export const dyeSliderRange = { max: 100, min: 0 };

const maxByte = 255;
const fullTurn = 360;
const sectorDegrees = 60;
const trackChunks = 24;
const hueTrackShade = 0.9;

const toByte = (share: number) =>
  Math.min(Math.max(Math.trunc(share * maxByte), 0), maxByte);

// As in SV › Menus.ColorPicker.HsvToRgb, which uses 64-bit floats, a hue of
// 360 steps back 1 degree, not round to 0.
export function hsvToRgb(hue: number, saturation: number, value: number): TRgb {
  let degrees = hue;

  while (degrees >= fullTurn) {
    degrees -= 1;
  }

  if (value <= 0) {
    return [0, 0, 0];
  }

  if (saturation <= 0) {
    const grey = toByte(value);

    return [grey, grey, grey];
  }

  const sector = degrees / sectorDegrees;
  const index = Math.floor(sector);
  const fraction = sector - index;
  const low = value * (1 - saturation);
  const falling = value * (1 - saturation * fraction);
  const rising = value * (1 - saturation * (1 - fraction));
  const sectors: readonly TRgb[] = [
    [value, rising, low],
    [falling, value, low],
    [low, value, rising],
    [low, falling, value],
    [rising, low, value],
    [value, low, falling],
  ];
  const [red, green, blue] = sectors.at(index) ?? [value, value, value];

  return [toByte(red), toByte(green), toByte(blue)];
}

const toDegrees = (hue: number) => (hue / dyeSliderRange.max) * fullTurn;

const toShare = (place: number) => place / dyeSliderRange.max;

export const getDyeRgb = ({ hue, saturation, value }: IDyeSliders) =>
  hsvToRgb(toDegrees(hue), toShare(saturation), toShare(value));

export const getDyeSwatch = (sliders: IDyeSliders) =>
  toCssRgb(getDyeRgb(sliders));

const float = Math.fround;

// 32-bit floats, as in SV › Menus.ColorPicker.RGBtoHSV, so that the sliders
// start where the game starts them.
function getDegrees([red, green, blue]: TRgb, max: number, range: number) {
  if (range === 0) {
    return 0;
  }

  const sector =
    red === max
      ? float((green - blue) / range)
      : green === max
        ? float(2 + float((blue - red) / range))
        : float(4 + float((red - green) / range));
  const degrees = float(sector * sectorDegrees);

  return degrees < 0 ? float(degrees + fullTurn) : degrees;
}

export function getDyeSliders(colour: TRgb): IDyeSliders {
  const max = Math.max(...colour);
  const range = max - Math.min(...colour);

  if (max === 0) {
    return { hue: 0, saturation: 0, value: 0 };
  }

  return {
    hue: Math.trunc(
      float(float(getDegrees(colour, max, range) / fullTurn) * 100),
    ),
    saturation: Math.trunc(float(float(range / max) * 100)),
    value: Math.trunc(float(float(max / maxByte) * 100)),
  };
}

// The hue track is shaded, as in SV › Menus.ColorPicker.draw.
export function getDyeTrackColours(
  channel: TDyeChannel,
  { hue, saturation, value }: IDyeSliders,
) {
  return Array.from({ length: trackChunks }, (_, chunk) => {
    const share = chunk / trackChunks;

    if (channel === "hue") {
      return toCssRgb(hsvToRgb(share * fullTurn, hueTrackShade, hueTrackShade));
    }

    return toCssRgb(
      channel === "saturation"
        ? hsvToRgb(toDegrees(hue), share, toShare(value))
        : hsvToRgb(toDegrees(hue), toShare(saturation), share),
    );
  });
}
