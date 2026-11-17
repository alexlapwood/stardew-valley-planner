import { render } from "@solidjs/testing-library";

import { drawnBox } from "../../../__helpers__/panelIcon";
import { withRealAtlases } from "../../../__mocks__/testAtlasAlpha";
import { crops } from "../../../data/game/crops.json";
import { items } from "../../../data/game/items.json";
import { type IIconLook, toIconLook } from "../../../helpers/iconFit";
import { getItemIconLooks } from "../EquipmentMenu/EquipmentMenuItem/EquipmentIcon/itemIconLooks";
import PanelIcon from "./PanelIcon";

function renderIcon(look: IIconLook, looks?: readonly IIconLook[]) {
  return render(() => <PanelIcon look={look} looks={looks} />).container
    .firstElementChild;
}

function renderSkin(equipmentId: string, skinKey = equipmentId) {
  const icon = items[equipmentId].skins[skinKey]?.icon ?? [0, 0, 0, 0];

  return renderIcon(toIconLook("items", icon), getItemIconLooks(equipmentId));
}

describe("<PanelIcon />", () => {
  withRealAtlases("items", "crops");

  it("keeps a 16 px icon that fills its slot as it was", () => {
    expect(drawnBox(renderSkin("ancient_fruit"), [0, 0, 16, 16])).toEqual([
      0, 0, 16, 16,
    ]);
  });

  it("draws the 2 px of the Tropiclip at their own size, in the middle of the slot", () => {
    expect(drawnBox(renderSkin("tropiclip"), [6, 9, 2, 2])).toEqual([
      7, 7, 2, 2,
    ]);
  });

  it("draws both skins of the Campfire at the same scale and place, so the icon keeps its size when the row shows the other skin", () => {
    const [first, second] = ["campfire_146", "campfire_278"].map((skinKey) =>
      renderSkin("campfire", skinKey)?.firstElementChild?.getAttribute("style"),
    );

    expect(first).toContain("scale(");
    expect(first).toBe(second);
  });

  it("trims a seed from the atlas of the crops and draws its 7 x 8 px at their own size, in the middle of the slot", () => {
    const seed = toIconLook("crops", crops.taro_root.sprites.seed);

    expect(drawnBox(renderIcon(seed), [5, 5, 7, 8])).toEqual([4.5, 4, 7, 8]);
  });

  it("draws the layers of a look in order, each at its place in the look", () => {
    const look = toIconLook(
      "buildings",
      [0, 0, 32, 32],
      [{ atlas: "buildings", dx: 4, dy: 8, rect: [64, 0, 16, 16] }],
    );
    const layers = Array.from(
      renderIcon(look)?.querySelectorAll<HTMLElement>(":scope > div > div") ??
        [],
      (layer) => [
        layer.style.left,
        layer.style.top,
        layer.querySelector<HTMLElement>(".sprite")?.style.backgroundPosition,
      ],
    );

    expect(layers).toEqual([
      ["4px", "8px", "-64px 0px"],
      ["0px", "0px", "0px 0px"],
    ]);
  });
});
