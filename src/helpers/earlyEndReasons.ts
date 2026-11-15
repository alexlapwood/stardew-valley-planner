import { capitalise, withArticle } from "./buildingReasons";
import { formatShortDate } from "./date";
import type { IEndCause } from "./endCauses";
import { getStartDay, type TPlanThing } from "./planThings";
import type { IEarlyEnd } from "./shownDays";
import { describeHolderGoes, getKind, getName, kindWords } from "./thingWords";
import type { ITooltipLine } from "./tooltip";

interface IEndGroup {
  count: number;
  day: number;
  icon: string;
  name: string;
}

const endedBuildingIcon = "🏚️";
const doorIcon = "🚪";
const groupLineLimit = 3;

function describeCause({ day, reason, thing }: IEndCause): ITooltipLine {
  const named = capitalise(withArticle(getName(thing, day)));
  const { icon } = kindWords[getKind(thing)];

  if (reason === "holder") {
    return describeHolderGoes(thing);
  }

  if (reason === "door") {
    return { icon: doorIcon, text: `${named} needs the tile below its door` };
  }

  if (reason === "spacing") {
    return { icon, text: `${named} is planted too close` };
  }

  if (reason === "cut") {
    return { icon, text: `${named} cuts the grass` };
  }

  return { icon, text: `${named} is here` };
}

function describeEnd(
  newThing: TPlanThing,
  { cause }: IEarlyEnd,
  viewDate: number,
): ITooltipLine[] {
  const kind = getKind(newThing);

  return [
    {
      icon: kind === "building" ? endedBuildingIcon : kindWords[kind].icon,
      text: `Ends on ${formatShortDate(cause.day, viewDate)}`,
    },
    describeCause(cause),
  ];
}

function getGroupLabel({ day, reason, thing }: IEndCause) {
  const name = getName(thing, day);

  if (reason === "holder") {
    const { icon, text } = describeHolderGoes(thing);

    return { icon, name: text };
  }

  return reason === "door"
    ? { icon: doorIcon, name: `${name} door` }
    : { icon: kindWords[getKind(thing)].icon, name };
}

function groupEnds(earlyEnds: readonly IEarlyEnd[]) {
  const groups = new Map<string, IEndGroup>();

  earlyEnds.forEach(({ cause }) => {
    const { icon, name } = getGroupLabel(cause);
    const key = `${cause.day} ${icon} ${name}`;
    const group = groups.get(key);

    if (group === undefined) {
      groups.set(key, { count: 1, day: cause.day, icon, name });
    } else {
      group.count += 1;
    }
  });

  return [...groups.values()].toSorted((a, b) => a.day - b.day);
}

// A group counts the new things that end, not their tiles: a held thing ends
// on all the tiles of its holder. The things of a drag are all of the thing
// in hand, so they have the name of the first one.
function describeGroups(
  newThings: readonly TPlanThing[],
  earlyEnds: readonly IEarlyEnd[],
  viewDate: number,
): ITooltipLine[] {
  const groups = groupEnds(earlyEnds);
  const [firstThing] = newThings;
  const { plural } = kindWords[getKind(firstThing)];
  const thingName = getName(firstThing, getStartDay(firstThing));
  const ending = earlyEnds.length;
  const more = groups.length - groupLineLimit;

  return [
    {
      icon: "⏳",
      text: `${ending} of ${newThings.length} ${plural} ${ending === 1 ? "ends" : "end"} early`,
    },
    ...groups.slice(0, groupLineLimit).map(({ count, day, icon, name }) => ({
      icon,
      text: `${name} · ${formatShortDate(day, viewDate)} · ${count} ${thingName}`,
    })),
    ...(more > 0 ? [{ text: `+ ${more} more` }] : []),
  ];
}

// newThings are the things that a click puts down, and earlyEnds are the ends
// of the ones that a later thing ends (⏳). A thing is gone after its first
// cause, so 1 thing gives only that cause.
export function describeEarlyEnds(
  newThings: readonly TPlanThing[],
  earlyEnds: readonly IEarlyEnd[],
  viewDate: number,
): ITooltipLine[] {
  if (earlyEnds.length === 0) {
    return [];
  }

  return newThings.length === 1
    ? describeEnd(newThings[0], earlyEnds[0], viewDate)
    : describeGroups(newThings, earlyEnds, viewDate);
}
