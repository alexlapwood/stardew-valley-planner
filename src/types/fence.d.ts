// A fence that is not a gate holds 1 torch
// (SV › Fence.performObjectDropInAction).
interface IFenceSkin {
  block: TSpriteRect;
  gate: boolean;
  torch?: IFenceTorch;
}

interface IGatePart {
  closed: TSpriteRect;
  offset: TTileOffset;
  open: TSpriteRect;
}

interface IFenceDrawing {
  cellHeight: number;
  cellOffset: TTileOffset;
  cellWidth: number;
  columns: number;
  drawGuide: Partial<Record<string, number>>;
  gate: {
    otherCell: number;
    partsBySum: Partial<Record<string, IGatePart[]>>;
  };
  neighbours: ISideValues;
}
