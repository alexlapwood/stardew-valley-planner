import { fireEvent, render, screen } from "@solidjs/testing-library";

import { readTooltip } from "../../../__helpers__/tooltip";
import { atlasUrls } from "../../../helpers/atlas";
import { getCropIdsInSeason, getGiantCropIdsInSeason } from "../sideMenuItems";
import SeedMenu from "./SeedMenu";

const cropIds = getCropIdsInSeason(0);

function tooltip(cropId: string, date: number) {
  render(() => (
    <SeedMenu cropIds={[cropId]} date={date} selectCrop={vitest.fn()} />
  ));

  return readTooltip(screen.getByTestId(`seed--${cropId}`));
}

function rowIds(date: number) {
  const { container } = render(() => (
    <SeedMenu
      cropIds={getCropIdsInSeason(date)}
      date={date}
      giantCropIds={getGiantCropIdsInSeason(date)}
      selectCrop={vitest.fn()}
      selectGiantCrop={vitest.fn()}
    />
  ));

  return Array.from(
    container.querySelectorAll<HTMLElement>(".sdv-list-item"),
    (row) => row.dataset.testid,
  );
}

describe("<SeedMenu />", () => {
  it("renders correctly", () => {
    const { container } = render(() => (
      <SeedMenu cropIds={cropIds} date={0} selectCrop={vitest.fn()} />
    ));

    expect(container).toMatchSnapshot();
  });

  it("updates the selected plant when a plant is clicked", () => {
    const selectCropMock = vitest.fn();

    render(() => (
      <SeedMenu cropIds={cropIds} date={0} selectCrop={selectCropMock} />
    ));

    fireEvent.click(screen.getByTestId("seed--green_bean"));

    expect(selectCropMock).toHaveBeenCalledWith("green_bean");
  });

  describe("giant crops", () => {
    const fall = 28 * 2;

    it("shows the giant crops of the season A-Z with the seeds, with their icons", () => {
      const ids = rowIds(fall);
      const pumpkin = ids.indexOf("giant-crop--giant_pumpkin");
      const giantIds = ids.filter((id) => id?.startsWith("giant-") === true);

      expect(ids.slice(pumpkin - 1, pumpkin + 3)).toEqual([
        "seed--fiber",
        "giant-crop--giant_pumpkin",
        "giant-crop--giant_qi_fruit",
        "seed--grape",
      ]);
      expect(giantIds).toHaveLength(2);
      expect(
        screen
          .getByTestId("giant-crop--giant_pumpkin")
          .querySelector(".sdv-list-item-icon .sprite")
          ?.getAttribute("style"),
      ).toContain(atlasUrls.giantCrops);
    });

    it("picks the giant crop when its row is clicked, and marks it as picked", () => {
      const selectGiantCrop = vitest.fn();

      render(() => (
        <SeedMenu
          cropIds={[]}
          date={fall}
          giantCropIds={["giant_pumpkin"]}
          selectCrop={vitest.fn()}
          selectGiantCrop={selectGiantCrop}
          selectedItem={{ id: "giant_pumpkin", type: "giantCrop" }}
        />
      ));

      const row = screen.getByTestId("giant-crop--giant_pumpkin");

      fireEvent.click(row);

      expect(selectGiantCrop).toHaveBeenCalledExactlyOnceWith("giant_pumpkin");
      expect(row.classList.contains("selected")).toBe(true);
    });
  });

  describe("tooltip", () => {
    it.each([
      [
        "parsnip",
        0,
        "Cost: 20g\nSell: 35g\nIncome: 210g\nIncome/day: 7.5g\nProfit: 90g\nProfit/day: 3.21g",
      ],
      [
        "strawberry",
        0,
        "Cost: 100g\nSell: 120g\nIncome: 600g\nIncome/day: 21.43g\nProfit: 500g\nProfit/day: 17.86g",
      ],
      [
        "blueberry",
        28,
        "Cost: 80g\nSell: 50g\nIncome: 600g\nIncome/day: 21.43g\nProfit: 520g\nProfit/day: 18.57g",
      ],
    ])(
      "shows cost, sell, income and profit for %s on day %i",
      (cropId, date, expected) => {
        expect(tooltip(cropId, date)).toBe(expected);
      },
    );

    it("shows no profit when the seed has no gold price", () => {
      expect(tooltip("ancient_fruit", 0)).toBe(
        "Sell: 550g\nIncome: 4400g\nIncome/day: 52.38g",
      );
    });

    it("shows no profit when the seed is only a trade", () => {
      expect(tooltip("carrot", 0)).not.toContain("Profit");
    });
  });

  describe("Crops that don't regrow", () => {
    it("calculates the profit correctly", () => {
      render(() => (
        <SeedMenu cropIds={cropIds} date={0} selectCrop={vitest.fn()} />
      ));

      const tooltip = readTooltip(screen.getByTestId("seed--parsnip"));

      expect(tooltip).toMatchSnapshot();
    });

    it("calculates the profit correctly for year 2", () => {
      render(() => (
        <SeedMenu cropIds={cropIds} date={28 * 4} selectCrop={vitest.fn()} />
      ));

      const tooltip = readTooltip(screen.getByTestId("seed--parsnip"));

      expect(tooltip).toMatchSnapshot();
    });

    it("calculates the profit correctly for crops planted just before they go out of season", () => {
      render(() => (
        <SeedMenu cropIds={cropIds} date={23} selectCrop={vitest.fn()} />
      ));

      const tooltip = readTooltip(screen.getByTestId("seed--parsnip"));

      expect(tooltip).toMatchSnapshot();
    });

    it("calculates the profit correctly for crops planted out of season", () => {
      render(() => (
        <SeedMenu cropIds={cropIds} date={24} selectCrop={vitest.fn()} />
      ));

      const tooltip = readTooltip(screen.getByTestId("seed--parsnip"));

      expect(tooltip).toMatchSnapshot();
    });
  });

  describe("Crops that don regrow", () => {
    it("calculates the profit correctly", () => {
      render(() => (
        <SeedMenu cropIds={cropIds} date={0} selectCrop={vitest.fn()} />
      ));

      const tooltip = readTooltip(screen.getByTestId("seed--green_bean"));

      expect(tooltip).toMatchSnapshot();
    });

    it("calculates the profit correctly for crops planted just before they go out of season", () => {
      render(() => (
        <SeedMenu cropIds={cropIds} date={23} selectCrop={vitest.fn()} />
      ));

      const tooltip = readTooltip(screen.getByTestId("seed--green_bean"));
      expect(tooltip).toMatchSnapshot();
    });

    it("calculates the profit correctly for crops planted out of season", () => {
      render(() => (
        <SeedMenu cropIds={cropIds} date={24} selectCrop={vitest.fn()} />
      ));

      const tooltip = readTooltip(screen.getByTestId("seed--green_bean"));

      expect(tooltip).toMatchSnapshot();
    });
  });
});
