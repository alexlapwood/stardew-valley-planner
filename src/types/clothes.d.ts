interface IShirtSleeve {
  colour: TRgba;
  dye?: true;
}

interface IItemShirt {
  mask: TSpriteRect;
  plain: TSpriteRect;
  sleeves?: IShirtSleeve[];
}

interface IItemPants {
  frames: TSpriteRect[];
  icon: TSpriteRect;
}

interface IItemBoots {
  shoes: TRgba[];
}
