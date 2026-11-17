// Where a mannequin draws its hat in a turn. look is the look of the hat: 0
// front, 1 right, 2 left, 3 back, each 20 pixels below the one before it in
// the atlas, from the sprite of the hat. offset is from the top-left of the
// sprite of the turn (SV › FarmerRenderer.drawHairAndAccesories).
interface IHatPlace {
  look: number;
  offset: TPixelOffset;
}

// Where a cursed mannequin draws its eyes in a turn. offset is from the
// top-left of the sprite of the turn, and width is the pixels of each frame
// that show, from its left (SV › Objects.Mannequin.draw).
interface IEyesPlace {
  offset: TPixelOffset;
  width: number;
}

// A cursed mannequin now and then shows its eyes, which play their frames in a
// loop (SV › Objects.Mannequin.draw).
interface IItemCurse {
  eyeFrameMs: number;
  eyeFrames: TSpriteRect[];
}

type TKeyPixel = [x: number, y: number, key: number];

interface IMannequinClothes {
  arms: TSpriteRect;
  armsKeys: TKeyPixel[];
  body: TSpriteRect;
  bodyKeys: TKeyPixel[];
  pants: { flipped?: true; frame: number; offset: TPixelOffset };
  shirt: { look: number; offset: TPixelOffset };
  stand: TSpriteRect;
}
