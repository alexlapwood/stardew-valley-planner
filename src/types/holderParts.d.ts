// The point of a torch on a sprinkler, from the top-left corner of its tile.
// An under torch draws under the part (SV › Object.draw).
interface ISprinklerTorch {
  offset: TPixelOffset;
  under?: true;
}

// A part draws the sprite after its icon, at offset from the top-left corner
// of the tile (SV › Object.draw). torch is where the torch goes with the part,
// when it does not go at the torch point of the sprinkler. waterRange is the
// range with the part, when the part changes it
// (SV › Object.GetModifiedRadiusForSprinkler).
interface ISprinklerPart {
  offset: TPixelOffset;
  sprite: TSpriteRect;
  torch?: ISprinklerTorch;
  waterRange?: IItemRange;
}

// A sprinkler holds 1 of its parts, by item id, and a torch beside it
// (SV › Object.performObjectDropInAction).
interface IItemSprinkler {
  parts: Partial<Record<string, ISprinklerPart>>;
  torch: ISprinklerTorch;
}

// The point of the torch on a fence, from the top-left corner of its tile. A
// fence at the end of a line has the dx of xBySum for its neighbour sum
// (SV › Fence.draw).
interface IFenceTorch {
  offset: TPixelOffset;
  xBySum: Partial<Record<string, number>>;
}

// A torch that a sprinkler or a fence holds draws the bottom half of its
// sprite and a small flame, each at its offset from the point that the holder
// gives, and a torch on the ground from the top-left corner of its tile. The
// flame has flameScale pixels for each pixel of its frames
// (SV › Torch.drawBasicTorch, Torch.draw).
interface IHeldTorch {
  flame: IItemFlame;
  flameAlpha: number;
  flameScale: number;
  stick: TSpriteRect;
  stickOffset: TPixelOffset;
}
