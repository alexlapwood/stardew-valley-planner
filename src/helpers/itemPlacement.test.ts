import { testFarmMap } from "../__mocks__/testFarmMap";
import {
  checkCropsToPlant,
  checkEquipmentToInstall,
  destroyCrops,
  destroyEquipment,
  findCropToDestroy,
  findEquipmentToDestroy,
} from "./itemPlacement";
import { getShownDays } from "./shownDays";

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

describe("items on a tree tile", () => {
  const currentCrops: IFarmCrops = { 0: { 0: [appleTree] } };

  it("plants a crop that grows into the planting day of the tree, which ends it then, and not a crop while the tree is there", () => {
    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      [parsnipOn(0), parsnipOn(7), parsnipOn(10), parsnipOn(112)],
      { currentCrops, currentEquipment: {} },
      testFarmMap,
    );

    const [, beforeTree] = plantableCrops;

    expect(plantableCrops).toEqual([parsnipOn(0), parsnipOn(7)]);
    expect(unplantableCrops).toEqual([parsnipOn(10), parsnipOn(112)]);
    expect(
      getShownDays(
        {
          currentCrops: { 0: { 0: [appleTree, beforeTree] } },
          currentEquipment: {},
        },
        beforeTree,
      ),
    ).toEqual({ firstDay: 7, lastDay: 9 });
  });

  it("installs equipment only before the tree, and the tree ends it on the planting day", () => {
    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        [scarecrowOn(0), scarecrowOn(10), scarecrowOn(112)],
        { currentCrops, currentEquipment: {} },
        testFarmMap,
      );

    expect(installableEquipment).toEqual([scarecrowOn(0)]);
    expect(notInstallableEquipment).toEqual([
      scarecrowOn(10),
      scarecrowOn(112),
    ]);
    expect(
      getShownDays(
        { currentCrops, currentEquipment: { 0: { 0: installableEquipment } } },
        installableEquipment[0],
      ),
    ).toEqual({ firstDay: 0, lastDay: 9 });
  });

  it("finds and destroys the tree from its planting day, with no last day", () => {
    expect(findCropToDestroy([appleTree], 9)).toBeUndefined();
    expect(findCropToDestroy([appleTree], 500)).toBe(appleTree);
    expect(destroyCrops([{ ...appleTree }], 500)).toEqual([
      { ...appleTree, dateDestroyed: 500 },
    ]);
  });

  it("does not destroy a tree again after it is destroyed", () => {
    const destroyedTree = { ...appleTree, dateDestroyed: 20 };

    expect(findCropToDestroy([destroyedTree], 20)).toBeUndefined();
    expect(destroyCrops([{ ...destroyedTree }], 30)).toEqual([destroyedTree]);
  });
});

function melonOn(datePlanted: number): IPlantedCrop {
  return { ...parsnipOn(datePlanted), cropId: "melon" };
}

const shownUntil2 = () => ({ firstDay: 0, lastDay: 2 });

function woodFloorOn(dateInstalled: number): IInstalledEquipment {
  return {
    ...scarecrowOn(dateInstalled),
    equipmentId: "flooring",
    skin: "wood_floor",
  };
}

describe("items on a planned building tile", () => {
  const currentBuildings: IPlannedBuilding[] = [
    { buildingId: "barn", dateDestroyed: 30, datePlaced: 10, x: 0, y: 0 },
  ];

  it("plants a crop that grows into the order day of the building, which ends it then (U1), and not a crop while the building is there", () => {
    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      [parsnipOn(0), parsnipOn(7), parsnipOn(12), melonOn(29), melonOn(30)],
      { currentBuildings, currentCrops: {}, currentEquipment: {} },
      testFarmMap,
    );
    const [, beforeBuilding] = plantableCrops;

    expect(plantableCrops).toEqual([parsnipOn(0), parsnipOn(7), melonOn(30)]);
    expect(unplantableCrops).toEqual([parsnipOn(12), melonOn(29)]);
    expect(
      getShownDays(
        {
          currentBuildings,
          currentCrops: { 0: { 0: [beforeBuilding] } },
          currentEquipment: {},
        },
        beforeBuilding,
      ),
    ).toEqual({ firstDay: 7, lastDay: 9 });
  });

  it("installs a thing before the building, which ends it on the order day (U6), not a thing while the building is there, and a floor under the building", () => {
    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        [scarecrowOn(0), scarecrowOn(12), scarecrowOn(30), woodFloorOn(0)],
        { currentBuildings, currentCrops: {}, currentEquipment: {} },
        testFarmMap,
      );
    const [beforeBuilding, , floor] = installableEquipment;
    const after = {
      currentBuildings,
      currentCrops: {},
      currentEquipment: { 0: { 0: [beforeBuilding, floor] } },
    };

    expect(installableEquipment).toEqual([
      scarecrowOn(0),
      scarecrowOn(30),
      woodFloorOn(0),
    ]);
    expect(notInstallableEquipment).toEqual([scarecrowOn(12)]);
    expect([
      getShownDays(after, beforeBuilding).lastDay,
      getShownDays(after, floor).lastDay,
    ]).toEqual([9, undefined]);
  });

  it("installs a thing that a later crop takes away before the building comes", () => {
    const currentCrops = { 0: { 0: [parsnipOn(3)] } };
    const { installableEquipment } = checkEquipmentToInstall(
      [scarecrowOn(0)],
      { currentBuildings, currentCrops, currentEquipment: {} },
      testFarmMap,
    );
    const after = {
      currentBuildings,
      currentCrops,
      currentEquipment: { 0: { 0: installableEquipment } },
    };

    expect(installableEquipment).toEqual([scarecrowOn(0)]);
    expect(getShownDays(after, installableEquipment[0]).lastDay).toBe(2);
  });
});

describe("checkCropsToPlant", () => {
  it("can detect overlapping crops", () => {
    const cropsToPlant: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 1, y: 0 },
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 2, y: 0 },
    ];

    const currentCrops: IFarmCrops = {
      0: {
        0: [{ cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 }],
      },
    };

    const currentEquipment: IFarmEquipment = {};

    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      cropsToPlant,
      { currentCrops, currentEquipment },
      testFarmMap,
    );

    expect(plantableCrops).toHaveLength(2);
    expect(unplantableCrops).toHaveLength(1);
  });

  it("can detect crops that are still growing here", () => {
    const cropsToPlant: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 1, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 2, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 3, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 4, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 5, type: "crop", x: 0, y: 0 },
    ];

    const currentCrops: IFarmCrops = {
      0: {
        0: [{ cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 }],
      },
    };

    const currentEquipment: IFarmEquipment = {};

    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      cropsToPlant,
      { currentCrops, currentEquipment },
      testFarmMap,
    );

    expect(plantableCrops).toHaveLength(2);
    expect(unplantableCrops).toHaveLength(4);
  });

  it("plants crops before a later crop, which ends them on its planting day, and not on that day", () => {
    const cropsToPlant: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 1, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 2, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 3, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 4, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 5, type: "crop", x: 0, y: 0 },
    ];

    const currentCrops: IFarmCrops = {
      0: {
        0: [{ cropId: "parsnip", datePlanted: 5, type: "crop", x: 0, y: 0 }],
      },
    };

    const currentEquipment: IFarmEquipment = {};

    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      cropsToPlant,
      { currentCrops, currentEquipment },
      testFarmMap,
    );
    const laterCrop = currentCrops[0][0][0];
    const [, , earlier] = plantableCrops;

    expect(plantableCrops).toEqual(cropsToPlant.slice(0, 5));
    expect(unplantableCrops).toEqual(cropsToPlant.slice(5));
    expect(
      getShownDays(
        {
          currentCrops: { 0: { 0: [earlier, laterCrop] } },
          currentEquipment,
        },
        earlier,
      ),
    ).toEqual({ firstDay: 2, lastDay: 4 });
  });

  it("doesn't detect crops that were destroyed on the day they were created", () => {
    const cropsToPlant: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 1, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 2, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 3, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 4, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 5, type: "crop", x: 0, y: 0 },
    ];

    const currentCrops: IFarmCrops = {
      0: {
        0: [
          {
            cropId: "parsnip",
            dateDestroyed: 5,
            datePlanted: 5,
            type: "crop",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const currentEquipment: IFarmEquipment = {};

    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      cropsToPlant,
      { currentCrops, currentEquipment },
      testFarmMap,
    );

    expect(plantableCrops).toHaveLength(6);
    expect(unplantableCrops).toHaveLength(0);
  });

  it("can detect overlapping equipment", () => {
    const cropsToPlant: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 1, y: 0 },
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 2, y: 0 },
    ];

    const currentCrops: IFarmCrops = {};

    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 0,
            equipmentId: "scarecrow",
            skin: "scarecrow",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      cropsToPlant,
      { currentCrops, currentEquipment },
      testFarmMap,
    );

    expect(plantableCrops).toHaveLength(2);
    expect(unplantableCrops).toHaveLength(1);
  });

  it("can detect equipment that was installed in the past", () => {
    const cropsToPlant: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 1, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 2, type: "crop", x: 0, y: 0 },
    ];

    const currentCrops: IFarmCrops = {};

    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 0,
            equipmentId: "scarecrow",
            skin: "scarecrow",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      cropsToPlant,
      { currentCrops, currentEquipment },
      testFarmMap,
    );

    expect(plantableCrops).toHaveLength(0);
    expect(unplantableCrops).toHaveLength(3);
  });

  it("plants crops before later equipment, which ends them on its first day, and not on that day", () => {
    const cropsToPlant: IPlantedCrop[] = [
      { cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 1, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 2, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 3, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 4, type: "crop", x: 0, y: 0 },
      { cropId: "parsnip", datePlanted: 5, type: "crop", x: 0, y: 0 },
    ];

    const currentCrops: IFarmCrops = {};

    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 5,
            equipmentId: "scarecrow",
            skin: "scarecrow",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      cropsToPlant,
      { currentCrops, currentEquipment },
      testFarmMap,
    );
    const [, , earlier] = plantableCrops;

    expect(plantableCrops).toEqual(cropsToPlant.slice(0, 5));
    expect(unplantableCrops).toEqual(cropsToPlant.slice(5));
    expect(
      getShownDays(
        { currentCrops: { 0: { 0: [earlier] } }, currentEquipment },
        earlier,
      ),
    ).toEqual({ firstDay: 2, lastDay: 4 });
  });
});

describe("checkEquipmentToInstall", () => {
  it("can detect overlapping crops", () => {
    const equipmentToInstall: IInstalledEquipment[] = [
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 1,
        y: 0,
      },
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 2,
        y: 0,
      },
    ];

    const currentCrops: IFarmCrops = {
      0: {
        0: [{ cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 }],
      },
    };

    const currentEquipment: IFarmEquipment = {};

    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        equipmentToInstall,
        {
          currentCrops,
          currentEquipment,
        },
        testFarmMap,
      );

    expect(installableEquipment).toHaveLength(2);
    expect(notInstallableEquipment).toHaveLength(1);
  });

  it("can detect crops that are still growing here", () => {
    const equipmentToInstall: IInstalledEquipment[] = [
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 1,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 2,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 3,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 4,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 5,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
    ];

    const currentCrops: IFarmCrops = {
      0: {
        0: [{ cropId: "parsnip", datePlanted: 0, type: "crop", x: 0, y: 0 }],
      },
    };

    const currentEquipment: IFarmEquipment = {};

    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        equipmentToInstall,
        {
          currentCrops,
          currentEquipment,
        },
        testFarmMap,
      );

    expect(installableEquipment).toHaveLength(2);
    expect(notInstallableEquipment).toHaveLength(4);
  });

  it("can install equipment before crops are planted", () => {
    const equipmentToInstall: IInstalledEquipment[] = [
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 1,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 2,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 3,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 4,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 5,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
    ];

    const currentCrops: IFarmCrops = {
      0: {
        0: [{ cropId: "parsnip", datePlanted: 5, type: "crop", x: 0, y: 0 }],
      },
    };

    const currentEquipment: IFarmEquipment = {};

    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        equipmentToInstall,
        {
          currentCrops,
          currentEquipment,
        },
        testFarmMap,
      );

    expect(installableEquipment).toHaveLength(5);
    expect(notInstallableEquipment).toHaveLength(1);
  });

  it("can detect overlapping equipment", () => {
    const equipmentToInstall: IInstalledEquipment[] = [
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 1,
        y: 0,
      },
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 2,
        y: 0,
      },
    ];

    const currentCrops: IFarmCrops = {};

    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 0,
            equipmentId: "scarecrow",
            skin: "scarecrow",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        equipmentToInstall,
        {
          currentCrops,
          currentEquipment,
        },
        testFarmMap,
      );

    expect(installableEquipment).toHaveLength(2);
    expect(notInstallableEquipment).toHaveLength(1);
  });

  it("can detect equipment that was installed in the past", () => {
    const equipmentToInstall: IInstalledEquipment[] = [
      {
        dateInstalled: 999,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
    ];

    const currentCrops: IFarmCrops = {};

    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 0,
            equipmentId: "scarecrow",
            skin: "scarecrow",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        equipmentToInstall,
        {
          currentCrops,
          currentEquipment,
        },
        testFarmMap,
      );

    expect(installableEquipment).toHaveLength(0);
    expect(notInstallableEquipment).toHaveLength(1);
  });

  it("can install equipment before other equipment is installed", () => {
    const equipmentToInstall: IInstalledEquipment[] = [
      {
        dateInstalled: 0,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 1,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 2,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 3,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 4,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 5,
        equipmentId: "scarecrow",
        skin: "scarecrow",
        type: "equipment",
        x: 0,
        y: 0,
      },
    ];

    const currentCrops: IFarmCrops = {};

    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 5,
            equipmentId: "scarecrow",
            skin: "scarecrow",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        equipmentToInstall,
        {
          currentCrops,
          currentEquipment,
        },
        testFarmMap,
      );

    expect(installableEquipment).toHaveLength(5);
    expect(notInstallableEquipment).toHaveLength(1);
  });

  it("can detect overlapping flooring", () => {
    const equipmentToInstall: IInstalledEquipment[] = [
      {
        dateInstalled: 0,
        equipmentId: "flooring",
        skin: "wood_floor",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 0,
        equipmentId: "flooring",
        skin: "wood_floor",
        type: "equipment",
        x: 1,
        y: 0,
      },
      {
        dateInstalled: 0,
        equipmentId: "flooring",
        skin: "wood_floor",
        type: "equipment",
        x: 2,
        y: 0,
      },
    ];

    const currentCrops: IFarmCrops = {};

    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 0,
            equipmentId: "flooring",
            skin: "wood_floor",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        equipmentToInstall,
        {
          currentCrops,
          currentEquipment,
        },
        testFarmMap,
      );

    expect(installableEquipment).toHaveLength(2);
    expect(notInstallableEquipment).toHaveLength(1);
  });

  it("does not detect overlapping flooring and equipment", () => {
    const equipmentToInstall: IInstalledEquipment[] = [
      {
        dateInstalled: 0,
        equipmentId: "flooring",
        skin: "wood_floor",
        type: "equipment",
        x: 0,
        y: 0,
      },
      {
        dateInstalled: 0,
        equipmentId: "flooring",
        skin: "wood_floor",
        type: "equipment",
        x: 1,
        y: 0,
      },
      {
        dateInstalled: 0,
        equipmentId: "flooring",
        skin: "wood_floor",
        type: "equipment",
        x: 2,
        y: 0,
      },
    ];

    const currentCrops: IFarmCrops = {};

    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 0,
            equipmentId: "scarecrow",
            skin: "scarecrow",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    const { installableEquipment, notInstallableEquipment } =
      checkEquipmentToInstall(
        equipmentToInstall,
        {
          currentCrops,
          currentEquipment,
        },
        testFarmMap,
      );

    expect(installableEquipment).toHaveLength(3);
    expect(notInstallableEquipment).toHaveLength(0);
  });
});

function itemOn(
  equipmentId: string,
  skin: string,
  { x, y }: IFarmTile,
  dateInstalled: number,
): IInstalledEquipment {
  return { dateInstalled, equipmentId, skin, type: "equipment", x, y };
}

function byTile<T extends TFarmItem>(farmItems: readonly T[]) {
  const byRow: IFarmItems<T[]> = {};

  farmItems.forEach((farmItem) => {
    byRow[farmItem.y] = {
      ...byRow[farmItem.y],
      [farmItem.x]: [...(byRow[farmItem.y]?.[farmItem.x] ?? []), farmItem],
    };
  });

  return byRow;
}

interface IPlanParts {
  buildings?: IPlannedBuilding[];
  crops?: TPlantedItem[];
  equipment?: IInstalledEquipment[];
}

function planOf({ buildings = [], crops = [], equipment = [] }: IPlanParts) {
  return {
    currentBuildings: buildings,
    currentCrops: byTile(crops),
    currentEquipment: byTile(equipment),
  };
}

// The new thing goes into the plan when the check takes it, so that the test
// can read the days that it shows.
function putDown(newThing: TFarmItem, parts: IPlanParts) {
  const plan = planOf(parts);
  const isPlaced =
    newThing.type === "equipment"
      ? checkEquipmentToInstall([newThing], plan, testFarmMap)
          .installableEquipment.length === 1
      : newThing.type === "crop" &&
        checkCropsToPlant([newThing], plan, testFarmMap).plantableCrops
          .length === 1;
  const after = isPlaced
    ? planOf({
        ...parts,
        crops: [
          ...(parts.crops ?? []),
          ...(newThing.type === "equipment" ? [] : [newThing]),
        ],
        equipment: [
          ...(parts.equipment ?? []),
          ...(newThing.type === "equipment" ? [newThing] : []),
        ],
      })
    : plan;

  return { isPlaced, lastDay: getShownDays(after, newThing).lastDay };
}

describe("the click order and the date order", () => {
  const tile = { x: 0, y: 0 };
  const sprinklerOn = (date: number) =>
    itemOn("sprinkler", "sprinkler", tile, date);
  const floorOn = (date: number) =>
    itemOn("flooring", "wood_floor", tile, date);

  it.each([
    ["a sprinkler on an earlier floor", floorOn(0), sprinklerOn(5)],
    ["a floor under a later sprinkler", sprinklerOn(5), floorOn(0)],
    ["a sprinkler before a later floor", floorOn(5), sprinklerOn(0)],
    ["a floor under an earlier sprinkler", sprinklerOn(0), floorOn(5)],
  ])(
    "puts %s down, and ends neither, because they share a tile in the game (🧱, U2)",
    (_, old, added) => {
      const after = planOf({ equipment: [old, added] });

      expect(putDown(added, { equipment: [old] })).toEqual({
        isPlaced: true,
        lastDay: undefined,
      });
      expect(getShownDays(after, old).lastDay).toBeUndefined();
    },
  );

  it("refuses the second of 2 things that cannot share a tile and start on the same day (🚫)", () => {
    const old = scarecrowOn(5);

    expect(putDown(sprinklerOn(5), { equipment: [old] }).isPlaced).toBe(false);
    expect(putDown(parsnipOn(5), { equipment: [old] }).isPlaced).toBe(false);
    expect(putDown(parsnipOn(5), { crops: [parsnipOn(5)] }).isPlaced).toBe(
      false,
    );
  });

  it("puts a floor down before a later Well, which ends it on the order day (U4), and not on the order day or while the Well stands", () => {
    const well: IPlannedBuilding = {
      buildingId: "well",
      datePlaced: 10,
      x: 0,
      y: 0,
    };

    expect(
      [0, 10, 12].map((date) => putDown(floorOn(date), { buildings: [well] })),
    ).toEqual([
      { isPlaced: true, lastDay: 9 },
      { isPlaced: false, lastDay: undefined },
      { isPlaced: false, lastDay: undefined },
    ]);
  });
});

describe("the tile below the door of a planned building", () => {
  // The barn at 10, 30 has the tile below its door at 11, 34.
  const barn: IPlannedBuilding = {
    buildingId: "barn",
    datePlaced: 10,
    x: 10,
    y: 30,
  };
  const door = { x: 11, y: 34 };
  const greenBeanOn = (datePlanted: number): IPlantedCrop => ({
    cropId: "green_bean",
    datePlanted,
    type: "crop",
    ...door,
  });

  it("plants a crop on a trellis before the order day, and the building ends it on that day, because the game needs the tile then (L1)", () => {
    expect(putDown(greenBeanOn(5), { buildings: [barn] })).toEqual({
      isPlaced: true,
      lastDay: 9,
    });
  });

  it("does not plant a crop on a trellis on the order day, and plants it after that day, because the game checks the tile only on that day (U5)", () => {
    expect(putDown(greenBeanOn(10), { buildings: [barn] }).isPlaced).toBe(
      false,
    );
    expect(putDown(greenBeanOn(12), { buildings: [barn] })).toEqual({
      isPlaced: true,
      lastDay: 27,
    });
  });

  it.each([
    ["an item that stops the player", "scarecrow", "scarecrow", 9],
    ["a gate, which the player opens", "fence", "gate", undefined],
    ["a Torch, which the player walks over", "torch", "torch", undefined],
  ])(
    "installs %s before the order day, and ends it on that day only when it stops the player (U5)",
    (_, equipmentId, skin, lastDay) => {
      expect(
        putDown(itemOn(equipmentId, skin, door, 0), { buildings: [barn] }),
      ).toEqual({ isPlaced: true, lastDay });
    },
  );

  it("does not end a crop that the player walks over", () => {
    expect(
      putDown({ ...greenBeanOn(8), cropId: "parsnip" }, { buildings: [barn] }),
    ).toEqual({ isPlaced: true, lastDay: 11 });
  });
});

const chestOn = (x: number, date: number) =>
  itemOn("chest", "chest", { x, y: 32 }, date);

describe("items on the open corner of a Cabin", () => {
  // The Cabin at 10, 30 takes items on its corner at 10, 32, and blocks them
  // on the porch at 11, 32.
  const cabin: IPlannedBuilding = {
    buildingId: "cabin",
    datePlaced: 10,
    x: 10,
    y: 30,
  };

  it.each([
    ["before the Cabin", 0],
    ["while the Cabin stands", 20],
  ])(
    "installs an item %s, and ends neither, because they share the tile in the game (🧱)",
    (_, date) => {
      const chest = chestOn(10, date);

      expect(putDown(chest, { buildings: [cabin] })).toEqual({
        isPlaced: true,
        lastDay: undefined,
      });
      expect(
        getShownDays(planOf({ buildings: [cabin], equipment: [chest] }), cabin)
          .lastDay,
      ).toBeUndefined();
    },
  );

  it("does not install an item on the porch while the Cabin stands", () => {
    expect(putDown(chestOn(11, 20), { buildings: [cabin] }).isPlaced).toBe(
      false,
    );
  });
});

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

// The Oak Table is 2 by 2, so the table at 10, 20 covers x 10-11 and y 20-21,
// with its far tile at 11, 21.
const tableTile = { x: 10, y: 20 };
const farTile = { x: 11, y: 21 };
const tableOn = (date: number, tile = tableTile) =>
  itemOn("oak_table", "oak_table", tile, date);
const farFloorOn = (date: number) =>
  itemOn("flooring", "wood_floor", farTile, date);
const farParsnipOn = (datePlanted: number): IPlantedCrop => ({
  ...parsnipOn(datePlanted),
  ...farTile,
});
const partsWith = (thing: TFarmItem): IPlanParts =>
  thing.type === "equipment" ? { equipment: [thing] } : { crops: [thing] };

// The Cabin at 10, 30 takes items on its corner at 10, 32, and blocks them on
// its porch at 11, 32.
const cornerChairOn = (date: number) =>
  itemOn("oak_chair", "oak_chair", { x: 10, y: 32 }, date);
const porchChairOn = (date: number) =>
  itemOn("oak_chair", "oak_chair", { x: 11, y: 32 }, date);

// The farmhouse at 59, 12 has its deck at x 60-62 and y 15, and its porch
// from 63, 15, which the game marks NoFurniture.
const deckBenchAt = (x: number) =>
  itemOn("birch_bench", "birch_bench", { x, y: 15 }, 0);

describe("a piece of furniture", () => {
  it.each([
    ["a table on an earlier floor", farFloorOn(0), tableOn(5)],
    ["a floor under a later table", tableOn(5), farFloorOn(0)],
    ["a table before a later floor", farFloorOn(5), tableOn(0)],
    ["a floor under an earlier table", tableOn(0), farFloorOn(5)],
  ])(
    "puts %s down on a far tile of the box, and ends neither, because a floor shares a tile with a piece (🧱)",
    (_, old, added) => {
      expect(putDown(added, { equipment: [old] })).toEqual({
        isPlaced: true,
        lastDay: undefined,
      });
      expect(
        getShownDays(planOf({ equipment: [old, added] }), old).lastDay,
      ).toBeUndefined();
    },
  );

  it.each<[string, TFarmItem]>([
    ["a crop", farParsnipOn(5)],
    ["an item", itemOn("keg", "keg", farTile, 5)],
    [
      "a 1 by 1 piece, which cannot go on a table yet",
      itemOn("oak_chair", "oak_chair", farTile, 5),
    ],
    ["a piece whose box overlaps it", tableOn(5, farTile)],
  ])(
    "refuses a table on %s on a far tile of its box, and that thing on the table, on the same start day (🚫)",
    (_, thing) => {
      expect(putDown(tableOn(5), partsWith(thing)).isPlaced).toBe(false);
      expect(putDown(thing, { equipment: [tableOn(5)] }).isPlaced).toBe(false);
    },
  );

  it("refuses a table on a far tile of a tree", () => {
    const tree = { ...appleTree, ...farTile, datePlanted: 0 };

    expect(putDown(tableOn(5), { crops: [tree] }).isPlaced).toBe(false);
  });

  it("puts a table down before a later thing on a far tile of its box, which ends it on its start day (⏳)", () => {
    expect(putDown(tableOn(0), { crops: [farParsnipOn(7)] })).toEqual({
      isPlaced: true,
      lastDay: 6,
    });
    expect(putDown(tableOn(0), { equipment: [tableOn(7, farTile)] })).toEqual({
      isPlaced: true,
      lastDay: 6,
    });
  });

  it("puts a thing down on a far tile before a later table, which ends it on its start day (⏳)", () => {
    expect(putDown(farParsnipOn(0), { equipment: [tableOn(2)] })).toEqual({
      isPlaced: true,
      lastDay: 1,
    });
  });

  it("checks each tile of the box, and gives the tiles that take the table and the tiles that do not", () => {
    const check = checkEquipmentToInstall(
      [tableOn(5)],
      planOf({ crops: [farParsnipOn(5)] }),
      testFarmMap,
    );

    expect(check.notInstallableEquipment).toEqual([tableOn(5)]);
    expect(check.blockedTiles).toEqual([farTile]);
    expect(check.freeTiles).toEqual([
      { x: 10, y: 20 },
      { x: 11, y: 20 },
      { x: 10, y: 21 },
    ]);
  });

  it("refuses a table whose box goes off the map", () => {
    // The test farm is 80 tiles wide.
    expect(putDown(tableOn(0, { x: 79, y: 20 }), {}).isPlaced).toBe(false);
    expect(putDown(tableOn(0, { x: 78, y: 20 }), {}).isPlaced).toBe(true);
  });

  describe("on a Cabin, which takes items and pieces on its open corner", () => {
    const cabin: IPlannedBuilding = {
      buildingId: "cabin",
      datePlaced: 10,
      x: 10,
      y: 30,
    };

    it.each([
      ["before the Cabin", 0],
      ["while the Cabin stands", 20],
    ])(
      "puts a piece down on the open corner %s, and ends neither, because they share the tile in the game (🧱)",
      (_, date) => {
        const chair = cornerChairOn(date);

        expect(putDown(chair, { buildings: [cabin] })).toEqual({
          isPlaced: true,
          lastDay: undefined,
        });
        expect(
          getShownDays(
            planOf({ buildings: [cabin], equipment: [chair] }),
            cabin,
          ).lastDay,
        ).toBeUndefined();
      },
    );

    it("refuses a piece on the porch while the Cabin stands (🚫), and ends an earlier piece there on the order day (⏳)", () => {
      expect(putDown(porchChairOn(20), { buildings: [cabin] }).isPlaced).toBe(
        false,
      );
      expect(putDown(porchChairOn(0), { buildings: [cabin] })).toEqual({
        isPlaced: true,
        lastDay: 9,
      });
    });

    it("refuses a table whose box covers the open corner and a solid tile while the Cabin stands", () => {
      // The table at 9, 31 covers x 9-10 and y 31-32: the corner at 10, 32
      // and the solid tile at 10, 31.
      const check = checkEquipmentToInstall(
        [tableOn(20, { x: 9, y: 31 })],
        planOf({ buildings: [cabin] }),
        testFarmMap,
      );

      expect(check.installableEquipment).toEqual([]);
      expect(check.blockedTiles).toEqual([{ x: 10, y: 31 }]);
    });
  });

  describe("on the deck of the farmhouse", () => {
    it("puts a piece down on the deck, also a 3 by 1 piece that fills it", () => {
      expect(
        putDown(itemOn("oak_chair", "oak_chair", { x: 60, y: 15 }, 0), {})
          .isPlaced,
      ).toBe(true);
      expect(
        putDown(itemOn("doghouse", "doghouse", { x: 60, y: 15 }, 0), {})
          .isPlaced,
      ).toBe(true);
    });

    it("refuses a bench whose box goes from the deck onto the porch, and gives the porch tile", () => {
      const check = checkEquipmentToInstall(
        [deckBenchAt(61), deckBenchAt(62)],
        planOf({}),
        testFarmMap,
      );

      expect(check.installableEquipment).toEqual([deckBenchAt(61)]);
      expect(check.blockedTiles).toEqual([{ x: 63, y: 15 }]);
    });
  });
});

// The Oak Bench at 10, 20 covers x 10-11 at its front, and y 20-21 in its
// side turn.
const benchOn = (date: number, turn?: number): IInstalledEquipment => ({
  ...itemOn("oak_bench", "oak_bench", tableTile, date),
  ...(turn === undefined ? {} : { turn }),
});
const parsnipAt = (tile: IFarmTile, datePlanted: number): IPlantedCrop => ({
  ...parsnipOn(datePlanted),
  ...tile,
});
const belowTile = { x: 10, y: 21 };
const besideTile = { x: 11, y: 20 };

// The Mahogany Dining Table is 4 tiles high in its side turn.
const longTableAt = (y: number) => ({
  ...itemOn("mahogany_dining_table", "mahogany_dining_table", { x: 10, y }, 0),
  turn: 1,
});

describe("a turned piece of furniture", () => {
  it("is refused by a thing on a tile of its turned box, and not by a thing on a tile of its front box only", () => {
    expect(
      putDown(benchOn(5, 1), { crops: [parsnipAt(belowTile, 5)] }).isPlaced,
    ).toBe(false);
    expect(
      putDown(benchOn(5, 1), { crops: [parsnipAt(besideTile, 5)] }).isPlaced,
    ).toBe(true);
    expect(
      putDown(benchOn(5), { crops: [parsnipAt(belowTile, 5)] }).isPlaced,
    ).toBe(true);
  });

  it("gives the tiles of its turned box that take it and that do not", () => {
    const check = checkEquipmentToInstall(
      [benchOn(5, 3)],
      planOf({ crops: [parsnipAt(belowTile, 5)] }),
      testFarmMap,
    );

    expect(check.freeTiles).toEqual([tableTile]);
    expect(check.blockedTiles).toEqual([belowTile]);
  });

  it("refuses a thing on a tile of its turned box, and not on a tile of its front box only", () => {
    const plan = { equipment: [benchOn(5, 1)] };

    expect(putDown(parsnipAt(belowTile, 5), plan).isPlaced).toBe(false);
    expect(putDown(parsnipAt(besideTile, 5), plan).isPlaced).toBe(true);
  });

  it("refuses a long table whose turned box goes off the bottom of the map", () => {
    // The test farm is 65 tiles high.
    expect(putDown(longTableAt(62), {}).isPlaced).toBe(false);
    expect(putDown(longTableAt(61), {}).isPlaced).toBe(true);
  });
});

// The Wrapper and the Aluminum Can are rugs.
const rugOn = (date: number, tile = farTile, rugId = "wrapper") =>
  itemOn(rugId, rugId, tile, date);

function partsOf(things: readonly TFarmItem[]): IPlanParts {
  return {
    crops: things.filter(
      (thing): thing is TPlantedItem => thing.type !== "equipment",
    ),
    equipment: things.filter(
      (thing): thing is IInstalledEquipment => thing.type === "equipment",
    ),
  };
}

const shownAlone = (thing: TFarmItem) =>
  getShownDays(planOf(partsOf([thing])), thing);

describe("a rug", () => {
  it.each<[string, (date: number) => TFarmItem]>([
    ["a floor", farFloorOn],
    ["a chair", (date) => itemOn("oak_chair", "oak_chair", farTile, date)],
    ["a table, on a far tile of its box", (date) => tableOn(date)],
    ["an item", (date) => itemOn("keg", "keg", farTile, date)],
    ["a fence", (date) => itemOn("fence", "wood_fence", farTile, date)],
    ["a crop", farParsnipOn],
  ])(
    "goes under %s, and that thing on the rug, in both click orders and date orders, and ends neither (🧱)",
    (_, thingOn) => {
      [
        [0, 5],
        [5, 0],
        [5, 5],
      ].forEach(([rugDate, thingDate]) => {
        const rug = rugOn(rugDate);
        const thing = thingOn(thingDate);
        const both = planOf(partsOf([rug, thing]));

        expect([
          putDown(rug, partsOf([thing])).isPlaced,
          putDown(thing, partsOf([rug])).isPlaced,
        ]).toEqual([true, true]);
        expect([getShownDays(both, rug), getShownDays(both, thing)]).toEqual([
          shownAlone(rug),
          shownAlone(thing),
        ]);
      });
    },
  );

  it.each(["apple", "tea_bush"])(
    "goes under an earlier or a later %s, and ends neither (🧱)",
    (treeId) => {
      const tree: IPlantedTree = { ...appleTree, ...farTile, treeId };

      expect([
        putDown(rugOn(0), { crops: [tree] }),
        putDown(rugOn(20), { crops: [tree] }),
      ]).toEqual([
        { isPlaced: true, lastDay: undefined },
        { isPlaced: true, lastDay: undefined },
      ]);
      expect(
        getShownDays(planOf({ crops: [tree], equipment: [rugOn(20)] }), tree)
          .lastDay,
      ).toBeUndefined();
    },
  );

  it("refuses a rug on a rug that is there on its start day, in both click orders (🚫)", () => {
    const can = rugOn(5, farTile, "aluminum_can");

    expect([
      putDown(rugOn(5), { equipment: [can] }).isPlaced,
      putDown(can, { equipment: [rugOn(5)] }).isPlaced,
      putDown(rugOn(8), { equipment: [can] }).isPlaced,
    ]).toEqual([false, false, false]);
  });

  it("puts a rug down before a later rug, which ends it on its start day (⏳)", () => {
    expect(
      putDown(rugOn(0), { equipment: [rugOn(5, farTile, "aluminum_can")] }),
    ).toEqual({ isPlaced: true, lastDay: 4 });
  });

  describe("on a planned building", () => {
    // The barn at 10, 30 covers x 10-16 and y 30-33, which are all solid.
    const barn: IPlannedBuilding = {
      buildingId: "barn",
      datePlaced: 10,
      x: 10,
      y: 30,
    };
    const solidTile = { x: 12, y: 31 };

    it.each([
      ["before the barn", 0],
      ["on the order day of the barn", 10],
      ["while the barn stands", 20],
    ])(
      "goes on a solid tile %s, and ends neither, because the barn goes on a rug in the game (🧱)",
      (_, date) => {
        const rug = rugOn(date, solidTile);

        expect(putDown(rug, { buildings: [barn] })).toEqual({
          isPlaced: true,
          lastDay: undefined,
        });
        expect(
          getShownDays(planOf({ buildings: [barn], equipment: [rug] }), barn)
            .lastDay,
        ).toBeUndefined();
      },
    );

    it("goes on the porch of a Cabin while it stands, where a chair cannot go", () => {
      const cabin = { ...barn, buildingId: "cabin" };

      expect([
        putDown(rugOn(20, { x: 11, y: 32 }), { buildings: [cabin] }).isPlaced,
        putDown(porchChairOn(20), { buildings: [cabin] }).isPlaced,
      ]).toEqual([true, false]);
    });
  });

  it("does not go on a solid tile of the farmhouse, which stands from the first day, and goes on its deck", () => {
    expect([
      putDown(rugOn(0, { x: 61, y: 13 }), {}).isPlaced,
      putDown(rugOn(0, { x: 60, y: 15 }), {}).isPlaced,
    ]).toEqual([false, true]);
  });
});
