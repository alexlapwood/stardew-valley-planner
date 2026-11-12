import { getBoxSize } from "./furniture";
import { getItemSkin } from "./items";

// The places that a table draws what it holds from, from the centre of its
// box (SV › Furniture.draw). The game draws at 4 screen pixels for each
// sprite pixel, so an object at 85 screen pixels up is 21.25 sprite pixels
// up. A piece of furniture has the bottom of its sprite 4 pixels up, and the
// planner draws the piece in a box of 1 tile, so the box is 20 pixels up.
const objectFromCentre = { high: -21.25, low: -8, x: -8 };
const furnitureBoxFromCentre = { high: -20, low: -12, x: -8 };
const shadowCentreFromObject = { x: 8, y: 13.25 };

const tileSize = 16;

export function getTable({
  equipmentId,
  skin,
}: Pick<IInstalledEquipment, "equipmentId" | "skin">) {
  return getItemSkin(equipmentId, skin)?.table;
}

function getBoxCentre(holder: IInstalledEquipment) {
  const { height, width } = getBoxSize(holder);

  return {
    x: holder.x * tileSize + (width * tileSize) / 2,
    y: holder.y * tileSize + (height * tileSize) / 2,
  };
}

const isLow = (holder: IInstalledEquipment) =>
  getTable(holder)?.heldLow === true;

// The canvas has 1 pixel for each sprite pixel, so the places round to whole
// pixels. The shadow goes with its centre on the place that the game gives.
export function getHeldObjectPlace(holder: IInstalledEquipment) {
  const centre = getBoxCentre(holder);
  const object = {
    x: centre.x + objectFromCentre.x,
    y:
      centre.y + (isLow(holder) ? objectFromCentre.low : objectFromCentre.high),
  };
  const shadow = getTable(holder)?.heldShadow;

  return {
    object: { x: Math.round(object.x), y: Math.round(object.y) },
    shadow:
      shadow === undefined
        ? undefined
        : {
            offset: {
              x: Math.round(
                object.x + shadowCentreFromObject.x - Math.floor(shadow[2] / 2),
              ),
              y: Math.round(
                object.y + shadowCentreFromObject.y - Math.floor(shadow[3] / 2),
              ),
            },
            sprite: shadow,
          },
  };
}

// The top-left pixel of the box of 1 tile that a held piece of furniture
// draws in.
export function getHeldFurnitureBox(holder: IInstalledEquipment) {
  const centre = getBoxCentre(holder);

  return {
    x: centre.x + furnitureBoxFromCentre.x,
    y:
      centre.y +
      (isLow(holder)
        ? furnitureBoxFromCentre.low
        : furnitureBoxFromCentre.high),
  };
}
