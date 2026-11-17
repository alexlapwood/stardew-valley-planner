import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";

import EquipmentMenu from "./EquipmentMenu";

const itemsImage = document.createElement("canvas");

function openSkins(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(".margin-left > .sdv-list-item"),
    (option) => option.dataset.testid,
  );
}

describe("<EquipmentMenu />", () => {
  it("renders correctly", () => {
    const { container } = render(() => (
      <EquipmentMenu
        changeDye={vitest.fn()}
        date={0}
        equipmentIds={["scarecrow", "sprinkler", "fence"]}
        itemsImage={itemsImage}
        selectEquipment={vitest.fn()}
        setOpenDropdownId={vitest.fn()}
        turnEquipment={vitest.fn()}
      />
    ));

    expect(container).toMatchSnapshot();
  });

  it("renders one item for each equipment id", () => {
    const equipmentIds = ["keg", "cask", "loom"];

    const { container } = render(() => (
      <EquipmentMenu
        changeDye={vitest.fn()}
        date={0}
        equipmentIds={equipmentIds}
        itemsImage={itemsImage}
        selectEquipment={vitest.fn()}
        setOpenDropdownId={vitest.fn()}
        turnEquipment={vitest.fn()}
      />
    ));

    expect(container.querySelectorAll(".sdv-list-item")).toHaveLength(
      equipmentIds.length,
    );
  });

  it("opens only the dropdown of the open id", () => {
    const { container } = render(() => (
      <EquipmentMenu
        changeDye={vitest.fn()}
        date={0}
        equipmentIds={["scarecrow", "sprinkler", "fence"]}
        itemsImage={itemsImage}
        openDropdownId="sprinkler"
        selectEquipment={vitest.fn()}
        setOpenDropdownId={vitest.fn()}
        turnEquipment={vitest.fn()}
      />
    ));

    expect(openSkins(container)).toEqual([
      "equipment-sprinkler--sprinkler",
      "equipment-sprinkler--quality_sprinkler",
      "equipment-sprinkler--iridium_sprinkler",
    ]);
  });

  it("opens a dropdown by its item id, and closes it", () => {
    const [openDropdownId, setOpenDropdownId] = createSignal<string>();
    const changeOpenDropdownId = vitest.fn((id: string | undefined) => {
      setOpenDropdownId(id);
    });

    const { container } = render(() => (
      <EquipmentMenu
        changeDye={vitest.fn()}
        date={0}
        equipmentIds={["scarecrow", "sprinkler", "fence"]}
        itemsImage={itemsImage}
        openDropdownId={openDropdownId()}
        selectEquipment={vitest.fn()}
        setOpenDropdownId={changeOpenDropdownId}
        turnEquipment={vitest.fn()}
      />
    ));

    const fenceTrigger = within(
      screen.getByTestId("equipment-fence--wood_fence"),
    ).getByTestId("equipment-dropdown--trigger");

    fireEvent.click(fenceTrigger);

    expect(changeOpenDropdownId).toHaveBeenLastCalledWith("fence");

    fireEvent.click(fenceTrigger);

    expect(changeOpenDropdownId).toHaveBeenLastCalledWith(undefined);
    expect(openSkins(container)).toEqual([]);
  });
});
