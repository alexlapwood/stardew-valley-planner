// "No dye" and "No paint" keep the sliders where the user put them, so that the
// colour comes back as it was when the box is unticked.
export interface IColorChoice<TColor> {
  isColored: boolean;
  sliders: TColor;
}

export function chooseColor<TColor>(
  choice: IColorChoice<TColor> | undefined,
  sliders: TColor | undefined,
): IColorChoice<TColor> | undefined {
  if (sliders !== undefined) {
    return { isColored: true, sliders };
  }

  return choice === undefined ? undefined : { ...choice, isColored: false };
}

export const getChosenColor = <TColor>(
  choice: IColorChoice<TColor> | undefined,
) => (choice?.isColored === true ? choice.sliders : undefined);
