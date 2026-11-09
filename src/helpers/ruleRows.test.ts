import { decodeRulePlanes, decodeRuleRows, ruleAlphabet } from "./ruleRows";

describe("decodeRuleRows", () => {
  it("reads one alphabet digit of flags for each tile", () => {
    expect([...decodeRuleRows(["0av", "w-_"], 3, 2)]).toEqual([
      0, 10, 31, 32, 62, 63,
    ]);
  });

  it("gives each character its place in the alphabet", () => {
    expect([...decodeRuleRows([ruleAlphabet], 64, 1)]).toEqual(
      Array.from({ length: 64 }, (_, value) => value),
    );
  });

  it.each([
    ["a row too many", ["00", "00", "00"], "3 rows, not 2"],
    ["a short row", ["00", "0"], "Rules row 1 has 1 tiles, not 2"],
    ["an unknown character", ["00", "0!"], 'bad value "!" at 1, 1'],
  ])("throws on %s", (_, rows, message) => {
    expect(() => decodeRuleRows(rows, 2, 2)).toThrow(message);
  });
});

describe("decodeRulePlanes", () => {
  it("reads 1 plane as the flags of each tile", () => {
    expect([...decodeRulePlanes([["0av", "w-_"]], 3, 2)]).toEqual([
      0, 10, 31, 32, 62, 63,
    ]);
  });

  it("puts plane k at bits 6k to 6k + 5", () => {
    expect([...decodeRulePlanes([["1_0"], ["010"], ["00_"]], 3, 1)]).toEqual([
      1,
      63 + 64,
      63 * 64 * 64,
    ]);
  });

  it("reads 5 planes, which fill 30 bits", () => {
    const planes = Array.from({ length: 5 }, () => ["_"]);

    expect([...decodeRulePlanes(planes, 1, 1)]).toEqual([2 ** 30 - 1]);
  });

  it.each([
    ["no planes", [], "0 planes, not 1 to 5"],
    [
      "6 planes",
      Array.from({ length: 6 }, () => ["0"]),
      "6 planes, not 1 to 5",
    ],
    ["a plane with a row too many", [["0"], ["0", "0"]], "2 rows, not 1"],
    [
      "an unknown character in a plane",
      [["0"], ["!"]],
      'bad value "!" at 0, 0',
    ],
  ])("throws on %s", (_, planes, message) => {
    expect(() => decodeRulePlanes(planes, 1, 1)).toThrow(message);
  });
});
