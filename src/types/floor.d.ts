interface IFloorCorners<T> {
  ne: T;
  nw: T;
  se: T;
  sw: T;
}

interface IFloorCornerPatch {
  at: [x: number, y: number];
  source: TSpriteRect;
}

interface IFloorSkin {
  block: TSpriteRect;
  connectType: string;
  corners?: IFloorCorners<IFloorCornerPatch>;
  cornerSize: number;
  id: string;
  shadowType: string;
  winterBlock?: TSpriteRect;
}

interface IFloorNeighbours extends ISideValues {
  ne: number;
  nw: number;
  se: number;
  sw: number;
}

interface IFloorCornerRule {
  empty: keyof IFloorNeighbours;
  needs: (keyof IFloorNeighbours)[];
}

interface IFloorShadow {
  offset: TTileOffset;
  opacity: number;
}

interface IFloorDrawing {
  corners: IFloorCorners<IFloorCornerRule>;
  drawGuide: Partial<Record<string, number>>;
  neighbours: IFloorNeighbours;
  shadow: IFloorShadow;
  tileSize: number;
  tilesPerRow: number;
  variants: number[];
}
