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

// The sign is 1 by 1 at 11, 20, and the drag goes along the row from 10 to
// 12, over the sign. With no press, the hand is on the tile under the cursor,
// as a click is.
const signTile = { x: 11, y: 20 };
const row: IRegion = { x1: 12, x2: 10, y1: 20, y2: 20 };
const click = cursorOn(signTile);
const date = 5;
const pickRandom: TPickRandom = () => 0;
const woodFloor: ISelectedItem = {
  id: "flooring",
  skin: "wood_floor",
  type: "equipment",
};

const sign = thing("sign", signTile, 0);
const textSign = thing("sign", signTile, 0, { skin: "text_sign" });
const floorUnder = thing("flooring", signTile, 0);
const wineOn = (dateInstalled: number) =>
  thing("wine", signTile, dateInstalled, { slot: "held" });

const handOn = (currentItems: ICurrentItems, region: IRegion) =>
  getHand(
    {
      currentItems,
      date,
      farmMap: testFarmMap,
      highlightedRegion: region,
      pickRandom,
      selectedItem: woodFloor,
    },
    undefined,
  );

// What Farm.edit puts in the plan on the release of the press.
const putOn = (currentItems: ICurrentItems, region: IRegion) =>
  installableEquipmentByTile(
    equipmentForRegion(woodFloor, region, date, pickRandom),
    currentItems,
    testFarmMap,
  );

const slotsOnSignTile = (equipment: IFarmEquipment) =>
  (equipment[signTile.y]?.[signTile.x] ?? []).map(
    ({ slot }) => slot ?? "under",
  );

describe("a floor in hand over a sign", () => {
  it.each<[string, ICurrentItems, IRegion, string[]]>([
    ["a drag with no floor under the sign", planOf(sign), row, ["under"]],
    [
      "a drag with a floor under the sign",
      planOf(sign, floorUnder),
      row,
      ["held"],
    ],
    ["a click with no floor under the sign", planOf(sign), click, ["held"]],
    [
      "a click with a floor under the sign",
      planOf(sign, floorUnder),
      click,
      ["held"],
    ],
    [
      "a drag with a floor under the sign and a thing in its slot",
      planOf(sign, floorUnder, wineOn(3)),
      row,
      [],
    ],
    ["a drag over a Text Sign", planOf(textSign), row, ["under"]],
    ["a click on a Text Sign", planOf(textSign), click, ["under"]],
  ])("shows what %s puts down", (_, currentItems, region, slots) => {
    const hand = handOn(currentItems, region);

    expect(hand.equipment).toEqual(putOn(currentItems, region));
    expect(slotsOnSignTile(hand.equipment)).toEqual(slots);
  });

  it("shows a red sign tile for a drag with a floor under the sign and a thing in its slot (🚫)", () => {
    const preview = handOn(
      planOf(sign, floorUnder, wineOn(3)),
      row,
    ).itemPreview;

    expect(preview?.refusedTiles).toEqual([signTile]);
    expect(preview?.placedTiles).not.toContainEqual(signTile);
  });

  it("shows an amber sign tile for a drag with a floor under the sign and a later thing in its slot (⏳)", () => {
    const preview = handOn(
      planOf(sign, floorUnder, wineOn(7)),
      row,
    ).itemPreview;

    expect(preview?.earlyEnds).toMatchObject([
      { cause: { day: 7, reason: "tile" }, tiles: [signTile] },
    ]);
  });
});
