import { bushes } from "../data/game/bushes.json";
import { isFlippedAt } from "./tileHash";

export function getBushKind({ size }: Pick<IFarmBush, "size">): IBush {
  return bushes[size];
}

export function getBushFootprint(bush: IFarmBush): IFarmSpot {
  return { height: 1, width: getBushKind(bush).width, x: bush.x, y: bush.y };
}

export function getBushTiles(bush: IFarmBush) {
  return Array.from(
    { length: getBushKind(bush).width },
    (_, dx): IFarmTile => ({ x: bush.x + dx, y: bush.y }),
  );
}

// The bush of the farm map as a thing of the plan, which the game makes with
// the farm, before the first day.
export function toPlanBush(
  { destroyable, noShadow, size, x, y }: IFarmBush,
  dateDestroyed?: number,
): IPlantedBush {
  return {
    ...(dateDestroyed === undefined ? {} : { dateDestroyed }),
    datePlanted: 0,
    destroyable,
    ...(noShadow === true ? { noShadow } : {}),
    size,
    type: "bush",
    x,
    y,
  };
}

// A bush has no day update that takes it away, so the plan ends it only with
// an erase.
export function getBushesLastDay({ dateDestroyed }: IPlantedBush) {
  return dateDestroyed === undefined ? undefined : dateDestroyed - 1;
}

export function isBushHereToday(plantedBush: IPlantedBush, date: number) {
  const lastDay = getBushesLastDay(plantedBush);

  return (
    date >= plantedBush.datePlanted &&
    (lastDay === undefined || date <= lastDay)
  );
}

export const widestBush = Math.max(
  ...Object.values(bushes).map(({ width }) => width),
);

const isBushOnDay =
  (dx: number, date: number) =>
  (farmItem: TFarmItem): farmItem is IPlantedBush =>
    farmItem.type === "bush" &&
    dx < getBushKind(farmItem).width &&
    isBushHereToday(farmItem, date);

// The plan keeps a bush on the first tile of its footprint, so it covers the
// tile from a tile to the left of it. farmItems are the things as they show.
export function findBushOn(
  farmItems: IFarmItems<readonly TFarmItem[]>,
  { x, y }: IFarmTile,
  date: number,
) {
  for (let dx = 0; dx < widestBush; dx += 1) {
    const bush = farmItems[y]?.[x - dx]?.find(isBushOnDay(dx, date));

    if (bush !== undefined) {
      return bush;
    }
  }

  return undefined;
}

export function getBushSprite(bush: Pick<IFarmBush, "size">, season: string) {
  const { offset, seasons, sprite } = getBushKind(bush).sprite;

  return { offset, rect: seasons?.[season] ?? sprite };
}

const bushFlipSeed = 0x6d2b79f5;

// The game flips each bush at random when it makes the farm (SV › Bush).
export function isBushFlipped(tile: IFarmTile) {
  return isFlippedAt(tile, bushFlipSeed);
}
