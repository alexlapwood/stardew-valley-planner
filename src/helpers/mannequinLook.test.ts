import { items } from "../data/game/items.json";
import {
  getCurseAct,
  getNextCurseStart,
  getUpdateTime,
} from "./mannequinCurse";
import { getMannequinEyesPiece } from "./mannequinLook";

// The top-left pixel of the tile at 10, 20 is 160, 320, and the look of 16 by
// 32 pixels has its top 1 tile higher, at 304.
const tile = { x: 10, y: 20 };
const cursedIds = ["cursed_mannequin_f", "cursed_mannequin_m"];
const plainIds = ["mannequin_f", "mannequin_m"];

function thing(
  equipmentId: string,
  more: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId,
    skin: items[equipmentId].skinOrder[0],
    type: "equipment",
    ...tile,
    ...more,
  };
}

const inTurn = (equipmentId: string, turn: number) =>
  thing(equipmentId, turn === 0 ? {} : { turn });

const curseOf = (equipmentId: string) =>
  items[equipmentId].skins[items[equipmentId].skinOrder[0]]?.curse;

const eyesTime = getUpdateTime(getNextCurseStart(tile, 0));

const frameAt = (time: number) =>
  curseOf("cursed_mannequin_m")?.eyeFrames[Math.floor(time / 60) % 27] ?? [];

describe("the eyes of a cursed mannequin", () => {
  it("are on the 2 cursed mannequins only, with the 27 frames of 60 ms and 5 by 3 pixels of the game (SV › Objects.Mannequin.draw)", () => {
    const curse = curseOf("cursed_mannequin_m");

    expect(curseOf("cursed_mannequin_f")).toEqual(curse);
    expect(plainIds.map(curseOf)).toEqual([undefined, undefined]);
    expect(curse?.eyeFrameMs).toBe(60);
    expect(curse?.eyeFrames.map((frame) => frame.slice(2))).toEqual(
      Array.from({ length: 27 }, () => [5, 3]),
    );
  });

  it.each([
    [0, "front", { x: 165, y: 310 }, 5],
    [1, "left", { x: 166, y: 309 }, 2],
    [3, "right", { x: 168, y: 309 }, 2],
  ])(
    "draws turn %s (%s) with its eyes where the game puts them: 20 world pixels right and 40 up from the tile, 4 or 12 more right and 4 more up from a side",
    (turn, _, offset, width) => {
      const [x, y, , height] = frameAt(eyesTime);

      cursedIds.forEach((equipmentId) => {
        expect(
          getMannequinEyesPiece(inTurn(equipmentId, turn), eyesTime),
        ).toEqual({ offset, sprite: [x, y, width, height] });
      });
    },
  );

  it("shows no eyes in the back turn, as the game does", () => {
    cursedIds.forEach((equipmentId) => {
      expect(
        getMannequinEyesPiece(inTurn(equipmentId, 2), eyesTime),
      ).toBeUndefined();
    });
  });

  it("shows the eyes only while they show in the game, and none on a still map", () => {
    const act = getCurseAct(tile, eyesTime);
    const end = getUpdateTime(act?.end ?? 0);
    const cursed = inTurn("cursed_mannequin_m", 0);

    expect(getMannequinEyesPiece(cursed, eyesTime - 1)).toBeUndefined();
    expect(getMannequinEyesPiece(cursed, end - 1)).toBeDefined();
    expect(getMannequinEyesPiece(cursed, end)).toBeUndefined();
    expect(getMannequinEyesPiece(cursed, undefined)).toBeUndefined();
    expect(end - eyesTime).toBe(2600);
  });

  it("takes the frame from the time of the map clock, so the eyes of all cursed mannequins move together", () => {
    const times = Array.from({ length: 40 }, (_, i) => eyesTime + i * 60);

    cursedIds.forEach((equipmentId) => {
      expect(
        times.map(
          (time) => getMannequinEyesPiece(inTurn(equipmentId, 0), time)?.sprite,
        ),
      ).toEqual(times.map((time) => [...frameAt(time).slice(0, 2), 5, 3]));
    });
  });

  it("shows no eyes on a mannequin that is not cursed, in any turn", () => {
    plainIds.forEach((equipmentId) => {
      [0, 1, 2, 3].forEach((turn) => {
        expect(
          getMannequinEyesPiece(inTurn(equipmentId, turn), eyesTime),
        ).toBeUndefined();
      });
    });
  });
});
