// A giant crop of Data/GiantCrops, which the player puts down as 1 thing with
// a footprint of size tiles, kept on its top-left tile (SV › GiantCrop). crop
// is the crop that it grows from, which the Qi Fruit does not have in the
// crops. tileRule is the farm rule flag of the tiles that take it. The sprite
// draws at offset pixels from the top-left of the footprint, and sortY is as
// in ISortedSpritePiece (SV › GiantCrop.draw).
interface IGiantCrop {
  crop?: string;
  fromItemId: string;
  gameId: string;
  icon: TSpriteRect;
  name: string;
  offset: IPixelOffset;
  seasons: string[];
  size: { height: number; width: number };
  sortY: number;
  sprite: TSpriteRect;
  tileRule: TTileRuleFlag;
}
