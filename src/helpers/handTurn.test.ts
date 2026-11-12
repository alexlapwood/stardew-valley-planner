import { pickEquipment, turnItemInHand } from "./handTurn";

// The game has no row whose skins have a different number of looks, so the
// test row "test_seat" has a skin of 4 looks, a skin of 2 looks and a skin
// that does not turn.
vi.mock("../data/game/items.json", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../data/game/items.json")>();
  const look: IItemTurn = {
    size: { height: 1, width: 1 },
    sprite: [0, 0, 16, 32],
  };
  const front: IItemSkin = {
    icon: [0, 0, 16, 16],
    itemId: "test_seat",
    name: "Test Seat",
    ...look,
  };
  const seat: IItem = {
    kind: "furniture",
    name: "Test Seat",
    skinOrder: ["four_looks", "two_looks", "one_look"],
    skins: {
      four_looks: { ...front, turns: [look, look, look, look] },
      one_look: front,
      two_looks: { ...front, turns: [look, look] },
    },
  };

  return { ...original, items: { ...original.items, test_seat: seat } };
});

const chair: ISelectedItem = {
  id: "oak_chair",
  skin: "oak_chair",
  type: "equipment",
};

const turnTimes = (item: ISelectedItem, times: number) =>
  Array.from({ length: times }).reduce<ISelectedItem | undefined>(
    (turned) => turnItemInHand(turned),
    item,
  );

describe("turnItemInHand", () => {
  it("turns the piece in hand to its next look, and from the last look back to the front, which has no turn", () => {
    expect([1, 2, 3, 4].map((times) => turnTimes(chair, times))).toEqual([
      { ...chair, turn: 1 },
      { ...chair, turn: 2 },
      { ...chair, turn: 3 },
      chair,
    ]);
    expect(turnTimes(chair, 4)).not.toHaveProperty("turn");
  });

  it("turns a long table between its 2 looks", () => {
    const table: ISelectedItem = {
      id: "mahogany_dining_table",
      skin: "mahogany_dining_table",
      type: "equipment",
    };

    expect(turnItemInHand(table)).toEqual({ ...table, turn: 1 });
    expect(turnTimes(table, 2)).toEqual(table);
  });

  it("turns a mannequin through its 4 facings in the game order, front, left, back, right, and back to the front", () => {
    const mannequin: ISelectedItem = {
      id: "mannequin_m",
      skin: "mannequin_m",
      type: "equipment",
    };

    expect([1, 2, 3, 4].map((times) => turnTimes(mannequin, times))).toEqual([
      { ...mannequin, turn: 1 },
      { ...mannequin, turn: 2 },
      { ...mannequin, turn: 3 },
      mannequin,
    ]);
  });

  it("turns the default skin when the hand has no skin", () => {
    expect(turnItemInHand({ id: "oak_bench", type: "equipment" })).toEqual({
      id: "oak_bench",
      turn: 1,
      type: "equipment",
    });
  });

  it("does not change a piece that does not turn, a thing that is not an item, or an empty hand", () => {
    const table: ISelectedItem = {
      id: "oak_table",
      skin: "oak_table",
      type: "equipment",
    };
    const parsnip: ISelectedItem = { id: "parsnip", type: "crop" };

    expect(turnItemInHand(table)).toBe(table);
    expect(turnItemInHand(parsnip)).toBe(parsnip);
    expect(turnItemInHand(undefined)).toBeUndefined();
  });
});

describe("pickEquipment", () => {
  it("picks a row at the front", () => {
    expect(pickEquipment(undefined, "oak_chair", "oak_chair")).toEqual(chair);
  });

  it("keeps the turn for a pick of the same skin or of another skin of the row that has the look", () => {
    const sideChair: ISelectedItem = {
      id: "dining_chair",
      skin: "dining_chair_67",
      turn: 3,
      type: "equipment",
    };

    expect(pickEquipment(sideChair, "dining_chair", "dining_chair_67")).toEqual(
      sideChair,
    );
    expect(pickEquipment(sideChair, "dining_chair", "dining_chair_70")).toEqual(
      { ...sideChair, skin: "dining_chair_70" },
    );
  });

  it("goes to the front for a pick of another skin of the row that does not have the look", () => {
    const backSeat: ISelectedItem = {
      id: "test_seat",
      skin: "four_looks",
      turn: 2,
      type: "equipment",
    };

    expect(pickEquipment(backSeat, "test_seat", "two_looks")).toEqual({
      id: "test_seat",
      skin: "two_looks",
      type: "equipment",
    });
    expect(pickEquipment(backSeat, "test_seat", "one_look")).toEqual({
      id: "test_seat",
      skin: "one_look",
      type: "equipment",
    });
    expect(
      pickEquipment({ ...backSeat, turn: 1 }, "test_seat", "two_looks"),
    ).toEqual({ ...backSeat, skin: "two_looks", turn: 1 });
  });

  it("goes to the front for a pick of another row, also when that row has the look", () => {
    const sideBench: ISelectedItem = {
      id: "oak_bench",
      skin: "oak_bench",
      turn: 1,
      type: "equipment",
    };

    expect(pickEquipment(sideBench, "oak_chair", "oak_chair")).toEqual(chair);
    expect(
      pickEquipment({ id: "pick-axe", type: "tool" }, "oak_chair", "oak_chair"),
    ).toEqual(chair);
  });

  it("puts the text of a Text Sign in hand, and no text for empty text", () => {
    const textSign: ISelectedItem = {
      id: "sign",
      skin: "text_sign",
      type: "equipment",
    };

    expect(pickEquipment(undefined, "sign", "text_sign", "Melons")).toEqual({
      ...textSign,
      text: "Melons",
    });
    expect(pickEquipment(undefined, "sign", "text_sign", "")).toEqual(textSign);
    expect(
      turnItemInHand(pickEquipment(undefined, "sign", "text_sign", "Melons")),
    ).toEqual({ ...textSign, text: "Melons" });
  });
});
