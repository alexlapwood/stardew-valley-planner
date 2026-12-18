export type TRgb = [red: number, green: number, blue: number];

// SV › Utility.PRISMATIC_COLORS: Color.Red, 2 colours of its own, Color.Lime,
// Color.Cyan and Color.Violet.
const prismaticColours: readonly TRgb[] = [
  [255, 0, 0],
  [255, 120, 0],
  [255, 217, 0],
  [0, 255, 0],
  [0, 255, 255],
  [238, 130, 238],
];

const colourMs = 1500;
const maxByte = 255;

// The game gives a new colour on each of its frames. The map draws a new
// colour each 100 ms, when a torch flame also changes frame, so a plan with
// both draws no extra frames.
export const prismaticFrameMs = 100;

const framesPerCycle = (colourMs * prismaticColours.length) / prismaticFrameMs;

const float = Math.fround;

// SV › Utility.Lerp
const lerp = (from: number, to: number, t: number) =>
  float(from + float(t * float(to - from)));

const toUnit = (channel: number) => float(channel / maxByte);

// SV › Utility.GetPrismaticColor with no offset and a speed of 1: each colour
// for 1.5 s, mixed into the next. The game does the maths in 32-bit floats and
// cuts each channel to a whole byte, so this does the same. time is the game
// time in milliseconds.
export function getPrismaticColour(time: number): TRgb {
  const steps = float(float(time) / colourMs);
  const index = Math.trunc(steps) % prismaticColours.length;
  const from = prismaticColours[index];
  const to = prismaticColours[(index + 1) % prismaticColours.length];
  const t = steps % 1;
  const mix = (channel: 0 | 1 | 2) =>
    Math.trunc(
      float(lerp(toUnit(from[channel]), toUnit(to[channel]), t) * maxByte),
    );

  return [mix(0), mix(1), mix(2)];
}

// The colours repeat each 9 s, so the frames go round a loop of 90.
export const getPrismaticFrame = (time: number) =>
  Math.floor(time / prismaticFrameMs) % framesPerCycle;

export const getFrameColour = (frame: number) =>
  getPrismaticColour(frame * prismaticFrameMs);

export const getPrismaticTint = (time = 0) =>
  getFrameColour(getPrismaticFrame(time));
