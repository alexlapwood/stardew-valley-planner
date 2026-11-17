import { items } from "../../../../../data/game/items.json";
import { type IIconLook, toIconLook } from "../../../../../helpers/iconFit";

// The row shows the icon at the front of a skin that turns, so turns[0] is
// not one of its looks.
export function getItemIconLooks(equipmentId: string): IIconLook[] {
  const { skinOrder, skins } = items[equipmentId];

  return skinOrder
    .flatMap((skinKey) => {
      const skin = skins[skinKey];

      return skin === undefined
        ? []
        : [
            skin.icon,
            ...Object.values(skin.spritesBySeason ?? {}),
            ...(skin.turns ?? []).slice(1).map(({ sprite }) => sprite),
          ];
    })
    .flatMap((rect) => (rect === undefined ? [] : [toIconLook("items", rect)]));
}
