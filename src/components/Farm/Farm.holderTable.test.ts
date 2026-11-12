import { testFarmMap } from "../../__mocks__/testFarmMap";
import { cursorOn, planOf, thing } from "../../__mocks__/testHolders";
import {
  equipmentForRegion,
  installableEquipmentByTile,
} from "../../helpers/equipmentPlacement";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import type { TPickRandom } from "../../helpers/randomPicker";
import { getHand } from "./Farm.hand";
import type { IRegion } from "./Farm.region";

// The Oak End Table is 1 by 1 at 11, 20, and the drag goes along the row
// from 10 to 12, over the table. With no press, the hand is on the tile under
// the cursor, as a click is.
const tableTile = { x: 11, y: 20 };
const row: IRegion = { x1: 12, x2: 10, y1: 20, y2: 20 };
const click = cursorOn(tableTile);
const date = 5;
const pickRandom: TPickRandom = () => 0;

const table = thing("oak_end_table", tableTile, 0);
const floorUnder = thing("flooring", tableTile, 0);
const inHand = (id: string, skin: string): ISelectedItem => ({
  id,
  skin,
  type: "equipment",
});

const handOn = (
  selectedItem: ISelectedItem,
  currentItems: ICurrentItems,
  region: IRegion,
) =>
  getHand(
    {
      currentItems,
      date,
      farmMap: testFarmMap,
      highlightedRegion: region,
      pickRandom,
      selectedItem,
    },
    undefined,
  );

// What Farm.edit puts in the plan on the release of the press.
const putOn = (
  selectedItem: ISelectedItem,
  currentItems: ICurrentItems,
  region: IRegion,
) =>
  installableEquipmentByTile(
    equipmentForRegion(selectedItem, region, date, pickRandom),
    currentItems,
    testFarmMap,
  );

const slotsOnTableTile = (equipment: IFarmEquipment) =>
  (equipment[tableTile.y]?.[tableTile.x] ?? []).map(
    ({ slot }) => slot ?? "under",
  );

describe("a thing of the ground in hand over a table", () => {
  it.each<[string, ISelectedItem, ICurrentItems, IRegion, string[]]>([
    [
      "a click of a torch",
      inHand("torch", "torch"),
      planOf(table),
      click,
      ["held"],
    ],
    [
      "a click of a sprinkler",
      inHand("sprinkler", "quality_sprinkler"),
      planOf(table),
      click,
      ["held"],
    ],
    [
      "a click of a fence",
      inHand("fence", "stone_fence"),
      planOf(table),
      click,
      ["held"],
    ],
    [
      "a click of a floor",
      inHand("flooring", "wood_floor"),
      planOf(table),
      click,
      ["held"],
    ],
    [
      "a drag of a floor with no floor under the table",
      inHand("flooring", "wood_floor"),
      planOf(table),
      row,
      ["under"],
    ],
    [
      "a drag of a floor with a floor under the table",
      inHand("flooring", "wood_floor"),
      planOf(table, floorUnder),
      row,
      ["held"],
    ],
    [
      "a drag of torches",
      inHand("torch", "torch"),
      planOf(table),
      row,
      ["held"],
    ],
    ["a click of a keg", inHand("keg", "keg"), planOf(table), click, []],
  ])(
    "shows what %s puts down",
    (_, selectedItem, currentItems, region, slots) => {
      const hand = handOn(selectedItem, currentItems, region);

      expect(hand.equipment).toEqual(putOn(selectedItem, currentItems, region));
      expect(slotsOnTableTile(hand.equipment)).toEqual(slots);
    },
  );

  it("shows a green table tile for a torch and a red one for a keg (🚫)", () => {
    const torch = handOn(inHand("torch", "torch"), planOf(table), click);
    const keg = handOn(inHand("keg", "keg"), planOf(table), click);

    expect(torch.itemPreview?.placedTiles).toEqual([tableTile]);
    expect(torch.itemPreview?.refusedTiles).toEqual([]);
    expect(keg.itemPreview?.placedTiles).toEqual([]);
    expect(keg.itemPreview?.refusedTiles).toEqual([tableTile]);
  });
});
