import { getBoxSize, isFurnitureItem } from "./furniture";
import type { IGapPattern } from "./gapPattern";
import { getItemSkin } from "./items";
import { getRangePattern, type TRangeKind } from "./rangePattern";

// rangeKey names the range of the thing, so that the things of the plan with
// the same range keep the new things away. A piece of furniture has no
// range.
export interface IItemGap {
  pattern: IGapPattern;
  rangeKey?: string;
}

type TBoxedItem = Pick<IInstalledEquipment, "equipmentId" | "skin" | "turn">;

const rangeKinds: readonly TRangeKind[] = ["waterRange", "crowRange"];

function findRange({ equipmentId, skin }: TBoxedItem) {
  const itemSkin = getItemSkin(equipmentId, skin);

  for (const kind of rangeKinds) {
    const range = itemSkin?.[kind];

    if (range !== undefined) {
      return { kind, range, rangeKey: `${kind} ${JSON.stringify(range)}` };
    }
  }

  return undefined;
}

const rangeKeys = new Map<string, string | undefined>();

export function getRangeKey(thing: TBoxedItem) {
  const key = `${thing.equipmentId} ${thing.skin}`;

  if (!rangeKeys.has(key)) {
    rangeKeys.set(key, findRange(thing)?.rangeKey);
  }

  return rangeKeys.get(key);
}

function getRangeGap(thing: TBoxedItem): IItemGap | undefined {
  const found = findRange(thing);
  const pattern = found && getRangePattern(found.kind, found.range);

  return found === undefined || pattern === undefined
    ? undefined
    : { pattern, rangeKey: found.rangeKey };
}

// A piece of furniture keeps its box clear, in its turn. A thing with a
// water or a crow range keeps the pattern of its range. All other things go
// on each tile.
function getBoxGap(thing: TBoxedItem): IItemGap {
  const { height, width } = getBoxSize(thing);

  return { pattern: { across: width, down: height, shift: 0 } };
}

export function getItemGap(thing: TBoxedItem): IItemGap | undefined {
  const gap = isFurnitureItem(thing.equipmentId)
    ? getBoxGap(thing)
    : getRangeGap(thing);

  return gap === undefined || gap.pattern.across * gap.pattern.down === 1
    ? undefined
    : gap;
}
