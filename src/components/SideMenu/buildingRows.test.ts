import { searchBuildingRows } from "./buildingRows";

describe("searchBuildingRows", () => {
  it("finds a building row by the name of any of its skins", () => {
    expect(searchBuildingRows("rustic")).toEqual(["building--cabin"]);
    expect(searchBuildingRows("stone pet")).toEqual(["building--pet_bowl"]);
  });
});
