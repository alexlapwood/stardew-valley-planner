import {
  destroyCrops,
  destroyEquipment,
  findCropToDestroy,
  findEquipmentToDestroy,
} from "./itemErase";

const appleTree: IPlantedTree = {
  datePlanted: 10,
  treeId: "apple",
  type: "tree",
  x: 0,
  y: 0,
};

function parsnipOn(datePlanted: number): IPlantedCrop {
  return { cropId: "parsnip", datePlanted, type: "crop", x: 0, y: 0 };
}

function scarecrowOn(dateInstalled: number): IInstalledEquipment {
  return {
    dateInstalled,
    equipmentId: "scarecrow",
    skin: "scarecrow",
    type: "equipment",
    x: 0,
    y: 0,
  };
}

const shownUntil2 = () => ({ firstDay: 0, lastDay: 2 });

function woodFloorOn(dateInstalled: number): IInstalledEquipment {
  return {
    ...scarecrowOn(dateInstalled),
    equipmentId: "flooring",
    skin: "wood_floor",
  };
}

describe("findCropToDestroy", () => {
  it("can find crops planted today", () => {
    const plantedCrops: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
    ];

    const hasCropToDestroy = findCropToDestroy(plantedCrops, 0);

    expect(hasCropToDestroy).toBeTruthy();
  });

  it("can find crops on their last day", () => {
    const plantedCrops: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
    ];

    const hasCropToDestroy = findCropToDestroy(plantedCrops, 3);

    expect(hasCropToDestroy).toBeTruthy();
  });

  it("does not include crops that haven't been planted yet", () => {
    const plantedCrops: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 1, type: "crop", x: 0, y: 0 },
    ];

    const hasCropToDestroy = findCropToDestroy(plantedCrops, 0);

    expect(hasCropToDestroy).toBeFalsy();
  });

  it("does not include crops that have died", () => {
    const plantedCrops: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
    ];

    const hasCropToDestroy = findCropToDestroy(plantedCrops, 4);

    expect(hasCropToDestroy).toBeFalsy();
  });
});

describe("findEquipmentToDestroy", () => {
  it("can find equipment installed today", () => {
    const installedEquipment: IInstalledEquipment[] = [
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
    ];

    const hasEquipmentToDestroy = findEquipmentToDestroy(installedEquipment, 0);

    expect(hasEquipmentToDestroy).toBeTruthy();
  });

  it("does not include equipment that hasn't been installed yet", () => {
    const installedEquipment: IInstalledEquipment[] = [];

    const hasEquipmentToDestroy = findEquipmentToDestroy(installedEquipment, 0);

    expect(hasEquipmentToDestroy).toBeFalsy();
  });

  it("does not include equipment that has been removed", () => {
    const installedEquipment: IInstalledEquipment[] = [
      {
        dateDestroyed: 3,
        dateInstalled: 1,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
    ];

    const hasEquipmentToDestroy = findEquipmentToDestroy(installedEquipment, 3);

    expect(hasEquipmentToDestroy).toBeFalsy();
  });

  it("does include equipment that will be removed tomorrow", () => {
    const installedEquipment: IInstalledEquipment[] = [
      {
        dateDestroyed: 3,
        dateInstalled: 1,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
    ];

    const hasEquipmentToDestroy = findEquipmentToDestroy(installedEquipment, 2);

    expect(hasEquipmentToDestroy).toBeTruthy();
  });

  it("finds only the equipment that shows on the date", () => {
    expect(
      findEquipmentToDestroy([scarecrowOn(0)], 3, shownUntil2),
    ).toBeUndefined();
    expect(findEquipmentToDestroy([scarecrowOn(0)], 2, shownUntil2)).toEqual(
      scarecrowOn(0),
    );
  });
});

describe("an erase on the first day of a thing", () => {
  it("takes the crop, the tree or the item out of the plan", () => {
    expect(destroyCrops([parsnipOn(5), appleTree], 5)).toEqual([appleTree]);
    expect(destroyCrops([appleTree], 10)).toEqual([]);
    expect(destroyEquipment([scarecrowOn(5), woodFloorOn(5)], 5)).toEqual([]);
  });

  it("ends the thing on the date of an erase on a later day, and leaves the list that it gets as it is", () => {
    const tileItems = [scarecrowOn(2), woodFloorOn(4)];

    expect(destroyEquipment(tileItems, 5)).toEqual([
      { ...scarecrowOn(2), dateDestroyed: 5 },
      { ...woodFloorOn(4), dateDestroyed: 5 },
    ]);
    expect(tileItems).toEqual([scarecrowOn(2), woodFloorOn(4)]);
  });

  it("leaves a thing that does not show on the date", () => {
    expect(destroyEquipment([scarecrowOn(0)], 3, shownUntil2)).toEqual([
      scarecrowOn(0),
    ]);
  });
});
