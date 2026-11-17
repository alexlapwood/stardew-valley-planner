interface IPaintRange {
  max: number;
  min: number;
}

// The mask has a pixel of exactly maskColor where the region takes paint.
interface IPaintRegion {
  id: string;
  lightness: IPaintRange;
  maskColor: [red: number, green: number, blue: number];
  name: string;
}

// minHouseLevel is the level that the house or the cabin needs before it
// takes paint (SV › Building.CanBePainted).
interface IBuildingPaint {
  hue: IPaintRange;
  key: string;
  minHouseLevel?: number;
  regions: IPaintRegion[];
  saturation: IPaintRange;
}

// The game has no skin id for the look with no skin, so the planner uses the
// id of the building for it.
interface IPlannedPaint {
  datePainted: number;
  skin: string;
}

// The values of the game's paint sliders (SV › BuildingPaintColor).
// lightness is in the range of the region in the building's paint data.
interface IPaintColor {
  hue: number;
  lightness: number;
  saturation: number;
}

// The keys are the region ids of the building's paint data. A region with no
// colour has no paint, as with the game's default button.
type TPaintColors = Partial<Record<string, IPaintColor>>;

// The colours that the building has from datePainted.
interface IPlannedColorPaint {
  colors: TPaintColors;
  datePainted: number;
}

// lightness is the place of the slider from 0 to 100, because each building
// has its own lightness range for a region, as the game does for a saved
// colour (SV › BuildingPaintMenu.receiveLeftClick).
interface IBrushColor {
  hue: number;
  lightness: number;
  saturation: number;
}

type TBrushColors = Partial<Record<string, IBrushColor>>;
