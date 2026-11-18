import { capitalise, withArticle } from "./buildingReasons";
import { formatShortDate } from "./date";
import type { IEndCause } from "./endCauses";
import type { IEraseEnd } from "./eraseEnds";
import { getStartDay, type TPlanThing } from "./planThings";
import type { IEarlyEnd } from "./shownDays";
import {
  describeHolderGoes,
  getHolderWord,
  getKind,
  getKindWords,
  getName,
  kindWords,
} from "./thingWords";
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

function groupLabels(labels: readonly Omit<IEndGroup, "count">[]) {
  const groups = new Map<string, IEndGroup>();

  labels.forEach(({ day, icon, name }) => {
    const key = `${day} ${icon} ${name}`;
    const group = groups.get(key);

    if (group === undefined) {
      groups.set(key, { count: 1, day, icon, name });
    } else {
      group.count += 1;
    }
  });

  return [...groups.values()].toSorted((a, b) => a.day - b.day);
}

const groupEnds = (earlyEnds: readonly IEarlyEnd[]) =>
  groupLabels(
    earlyEnds.map(({ cause }) => ({ ...getGroupLabel(cause), day: cause.day })),
  );

const nameOf = (thing: TPlanThing) => getName(thing, getStartDay(thing));

// The things of a drag are all of the thing in hand, but the Bush row puts
// back the map bushes of all sizes (bushReturn), and a group does not know
// which of them it has. So a drag of more than 1 name counts the kind. A bush
// name ("… Bush") takes a plural so that it agrees with the "bushes" of a
// drag of more sizes; the other names stay as the game writes them
// (2 Parsnip).
function countNewThings(newThings: readonly TPlanThing[]) {
  const [firstThing] = newThings;
  const name = nameOf(firstThing);
  const { one, plural } = getKindWords(newThings);

  if (newThings.some((thing) => nameOf(thing) !== name)) {
    return (count: number) => `${count} ${count === 1 ? one : plural}`;
  }

  const isBush = getKind(firstThing) === "bush";

  return (count: number) =>
    `${count} ${count === 1 || !isBush ? name : `${name}es`}`;
}

function limitGroupLines(lines: readonly ITooltipLine[]): ITooltipLine[] {
  const more = lines.length - groupLineLimit;

  return [
    ...lines.slice(0, groupLineLimit),
    ...(more > 0 ? [{ text: `+ ${more} more` }] : []),
  ];
}

function describeGroupLines(
  groups: readonly IEndGroup[],
  things: readonly TPlanThing[],
  viewDate: number,
): ITooltipLine[] {
  const countThings = countNewThings(things);

  return limitGroupLines(
    groups.map(({ count, day, icon, name }) => ({
      icon,
      text: `${name} · ${formatShortDate(day, viewDate)} · ${countThings(count)}`,
    })),
  );
}

// A group counts the new things that end, not their tiles: a held thing ends
// on all the tiles of its holder.
function describeGroups(
  newThings: readonly TPlanThing[],
  earlyEnds: readonly IEarlyEnd[],
  viewDate: number,
): ITooltipLine[] {
  const { plural } = getKindWords(newThings);
  const ending = earlyEnds.length;

  return [
    {
      icon: "⏳",
      text: `${ending} of ${newThings.length} ${plural} ${ending === 1 ? "ends" : "end"} early`,
    },
    ...describeGroupLines(groupEnds(earlyEnds), newThings, viewDate),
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

const removedIcon = "🗑️";

// Each thing of a line has its own holder, so a line of more than 1 thing
// names the holders in the plural.
function describeRemovalCause(
  { holder, reason }: IEraseEnd,
  count: number,
): ITooltipLine {
  const one = count === 1;
  const change =
    reason === "holder"
      ? `${getHolderWord(holder, count)} ${one ? "goes" : "go"}`
      : `${one ? "tree stays" : "trees stay"} small`;

  return {
    icon: kindWords[getKind(holder)].icon,
    text: `${one ? "Its" : "Their"} ${change}`,
  };
}

interface IRemovalGroup {
  count: number;
  end: IEraseEnd;
}

function groupRemovals(ends: readonly IEraseEnd[]) {
  const groups = new Map<string, IRemovalGroup>();

  ends.forEach((end) => {
    const { icon, text } = describeRemovalCause(end, 1);
    const key = `${icon} ${text}`;
    const group = groups.get(key);

    if (group === undefined) {
      groups.set(key, { count: 1, end });
    } else {
      group.count += 1;
    }
  });

  return [...groups.values()];
}

// ends are the ends that an erase gives the things that it does not take, on
// their start day (eraseEnds). An end on its own start day takes a thing out
// of the plan (keptEnds), so the notice says that it is removed, and gives no
// day. They are things of the plan, not the thing in hand, so the line of 1
// thing names it.
export function describeEraseEnds(ends: readonly IEraseEnd[]): ITooltipLine[] {
  if (ends.length === 0) {
    return [];
  }

  if (ends.length === 1) {
    const [end] = ends;
    const named = capitalise(withArticle(nameOf(end.thing)));

    return [
      { icon: removedIcon, text: `${named} is removed` },
      describeRemovalCause(end, 1),
    ];
  }

  const things = ends.map(({ thing }) => thing);
  const countThings = countNewThings(things);

  return [
    {
      icon: removedIcon,
      text: `${ends.length} ${getKindWords(things).plural} are removed`,
    },
    ...limitGroupLines(
      groupRemovals(ends).map(({ count, end }) => {
        const { icon, text } = describeRemovalCause(end, count);

        return { icon, text: `${text} · ${countThings(count)}` };
      }),
    ),
  ];
}
