import { type ISortedDraw, type ISortedRun, sortDraws } from "./renderSorted";

function draw(name: string, layer: ISortedDraw["layer"], depth: number) {
  return { depth, draw: () => undefined, layer, name };
}

function namesOf(draws: readonly ISortedDraw[]) {
  return draws.map((sortedDraw) =>
    "name" in sortedDraw && typeof sortedDraw.name === "string"
      ? sortedDraw.name
      : undefined,
  );
}

// Each draw of the run names the blades that it draws.
function namedRun(depths: readonly number[]) {
  const drawn: string[] = [];
  const run: ISortedRun = {
    depths,
    drawRange: (start, end) => {
      drawn.push(`blades ${start}-${end}`);
    },
  };

  return { drawn, run };
}

function orderOf(draws: readonly ISortedDraw[], drawn: string[]) {
  const order: (string | undefined)[] = [];

  draws.forEach((sortedDraw) => {
    const before = drawn.length;

    sortedDraw.draw();
    order.push(
      ...(drawn.length > before ? drawn.slice(before) : namesOf([sortedDraw])),
    );
  });

  return order;
}

describe("sortDraws", () => {
  it("draws from the least depth to the most", () => {
    expect(
      namesOf(
        sortDraws([
          draw("item at 58", "item", 58),
          draw("front of row 1", "front", 32),
          draw("building at 48", "building", 48),
        ]),
      ),
    ).toEqual(["front of row 1", "building at 48", "item at 58"]);
  });

  it("puts a Front row over the items of its row and under the items of the next row", () => {
    expect(
      namesOf(
        sortDraws([
          draw("keg in row 6", "item", 106),
          draw("front of row 5", "front", 96),
          draw("chair in row 5", "item", 94),
        ]),
      ),
    ).toEqual(["chair in row 5", "front of row 5", "keg in row 6"]);
  });

  it("puts the items first at 1 depth, then the held things, the buildings and the Front tiles", () => {
    expect(
      namesOf(
        sortDraws([
          draw("front", "front", 80),
          draw("fence torch", "held", 80),
          draw("building", "building", 80),
          draw("small tree", "item", 80),
        ]),
      ),
    ).toEqual(["small tree", "fence torch", "building", "front"]);
  });

  it("puts a thing on a table over the Front row and the building of the bottom line of the table, as the game sorts it past that line", () => {
    expect(
      namesOf(
        sortDraws([
          draw("front of row 4", "front", 80),
          draw("held at 80.25", "held", 80.25),
          draw("building of row 4", "building", 80),
          draw("table in row 4", "item", 78),
          draw("item in row 5", "item", 90),
        ]),
      ),
    ).toEqual([
      "table in row 4",
      "building of row 4",
      "front of row 4",
      "held at 80.25",
      "item in row 5",
    ]);
  });

  it("keeps the order of draws of 1 depth and layer", () => {
    expect(
      namesOf(
        sortDraws([
          draw("first", "item", 46),
          draw("second", "item", 46),
          draw("third", "item", 46),
        ]),
      ),
    ).toEqual(["first", "second", "third"]);
  });

  it("puts a draw under or over the other draws of its depth and layer, and not past another depth", () => {
    expect(
      namesOf(
        sortDraws([
          draw("item at 30", "item", 30),
          { ...draw("over at 40", "item", 40), place: "over" },
          draw("item at 40", "item", 40),
          { ...draw("under at 40", "item", 40), place: "under" },
          draw("building at 40", "building", 40),
        ]),
      ),
    ).toEqual([
      "item at 30",
      "under at 40",
      "item at 40",
      "over at 40",
      "building at 40",
    ]);
  });

  it("draws a run in pieces between the other draws, by the depth of each of its draws", () => {
    const { drawn, run } = namedRun([3, 4, 9, 10.5, 12, 30]);
    const sorted = sortDraws(
      [draw("item at 10", "item", 10), draw("item at 20", "item", 20)],
      run,
    );

    expect(orderOf(sorted, drawn)).toEqual([
      "blades 0-3",
      "item at 10",
      "blades 3-5",
      "item at 20",
      "blades 5-6",
    ]);
  });

  it("draws a run with no other draws in 1 piece, and an empty run in none", () => {
    const { drawn, run } = namedRun([1, 2, 3]);
    const empty = namedRun([]);

    expect(orderOf(sortDraws([], run), drawn)).toEqual(["blades 0-3"]);
    expect(
      orderOf(sortDraws([draw("item", "item", 5)], empty.run), empty.drawn),
    ).toEqual(["item"]);
  });

  it("draws the part of a run at the depth of a draw after that draw", () => {
    const { drawn, run } = namedRun([10, 10]);

    expect(
      orderOf(sortDraws([draw("item at 10", "item", 10)], run), drawn),
    ).toEqual(["item at 10", "blades 0-2"]);
  });
});
