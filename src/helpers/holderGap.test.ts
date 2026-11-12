import { testFarmMap } from "../__mocks__/testFarmMap";
import { planOf, thing } from "../__mocks__/testHolders";
import type { IDragRegion } from "./dragPlacement";
import {
  equipmentForRegion,
  installableEquipmentByTile,
} from "./equipmentPlacement";
import { forEachFarmItem } from "./farm";
import type { ICurrentItems } from "./itemPlacement";
import { previewItems } from "./itemPreview";

// The drags go along row 20 from x 10, and the signs are 1 by 1.
const row = 20;
const date = 5;
const dragTo = (x: number): IDragRegion => ({
  x1: x,
  x2: 10,
  y1: row,
  y2: row,
});
const signsOn = (...xs: number[]) =>
  planOf(...xs.map((x) => thing("sign", { x, y: row }, 0)));
const fourSigns = signsOn(10, 11, 12, 13);
const heldOn = (equipmentId: string, x: number) =>
  thing(equipmentId, { x, y: row }, date, { slot: "held" });
const onGround = (equipmentId: string, x: number) =>
  thing(equipmentId, { x, y: row }, date);

const previewDrag = (
  equipmentId: string,
  plan: ICurrentItems,
  region: IDragRegion,
) =>
  previewItems({
    currentItems: plan,
    date,
    farmMap: testFarmMap,
    region,
    selectedItem: { id: equipmentId, type: "equipment" },
  });

function putDown(
  equipmentId: string,
  plan: ICurrentItems,
  region: IDragRegion,
) {
  const placed: IInstalledEquipment[] = [];

  forEachFarmItem(
    installableEquipmentByTile(
      equipmentForRegion({ id: equipmentId, type: "equipment" }, region, date),
      plan,
      testFarmMap,
    ),
    (installed) => {
      placed.push(installed);
    },
  );

  return placed.toSorted((a, b) => a.x - b.x);
}

describe("a big piece dragged over a row of signs", () => {
  it.each(["oak_table", "oak_bench"])(
    "puts a piece of %s in each of 4 signs, with no gap",
    (equipmentId) => {
      const preview = previewDrag(equipmentId, fourSigns, dragTo(13));

      expect(preview?.placed).toEqual(
        [10, 11, 12, 13].map((x) => heldOn(equipmentId, x)),
      );
      expect(preview?.placedTiles).toEqual(
        [10, 11, 12, 13].map((x) => ({ x, y: row })),
      );
      expect(preview?.gapTiles).toEqual([]);
    },
  );

  it("keeps the gap of its box on the ground", () => {
    expect(previewDrag("oak_bench", signsOn(), dragTo(15))?.placed).toEqual(
      [10, 12, 14].map((x) => onGround("oak_bench", x)),
    );
  });

  it("keeps the gap of its box between the pieces on the ground after the signs", () => {
    expect(previewDrag("oak_bench", fourSigns, dragTo(15))?.placed).toEqual([
      ...[10, 11, 12, 13].map((x) => heldOn("oak_bench", x)),
      onGround("oak_bench", 14),
    ]);
  });

  it("puts down the pieces that the preview shows", () => {
    expect(putDown("oak_table", fourSigns, dragTo(15))).toEqual(
      previewDrag("oak_table", fourSigns, dragTo(15))?.placed,
    );
  });
});
