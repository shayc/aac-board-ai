import { assertNever } from "@shared/utils/assert-never";

export interface ScanGroup<Target> {
  container: Target;
  items: readonly [Target, ...Target[]];
}

interface ScanPasses<Target> {
  /** The group where counting began. Groups must be listed from here. */
  start: Target;
  completed: number;
}

interface LevelPosition<Target> {
  container: Target;
  passes: ScanPasses<Target>;
}

// The exit step lets users leave an accidentally selected group.
export type ScanPosition<Target> =
  | (LevelPosition<Target> & { level: "groups" })
  | (LevelPosition<Target> & { level: "items"; item: Target })
  | (LevelPosition<Target> & { level: "exit" });

type ScanSelectOutcome<Target> =
  | { kind: "moved"; position: ScanPosition<Target> | null }
  | { kind: "activated"; target: Target; position: ScanPosition<Target> };

export function startScan<Target>(
  groups: readonly ScanGroup<Target>[],
): ScanPosition<Target> | null {
  const firstGroup = groups[0];

  return firstGroup ? startPassesAt(firstGroup) : null;
}

export function advanceScan<Target>(
  groups: readonly ScanGroup<Target>[],
  position: ScanPosition<Target> | null,
  maxPasses: number,
): ScanPosition<Target> | null {
  const groupIndex = findGroupIndex(groups, position);
  const group = groups[groupIndex];
  if (!position || !group) {
    return startScan(groups);
  }

  const { passes } = position;
  switch (position.level) {
    case "groups":
      return nextGroupPosition(groups, groupIndex, passes, maxPasses);
    case "items":
      return nextItemPosition(group, position.item, passes);
    case "exit": {
      const completed = passes.completed + 1;
      if (completed < maxPasses) {
        return itemPosition(group, group.items[0], { ...passes, completed });
      }

      return nextGroupPosition(
        groups,
        groupIndex,
        { ...passes, completed: 0 },
        maxPasses,
      );
    }
    default:
      return assertNever(position);
  }
}

export function selectScan<Target>(
  groups: readonly ScanGroup<Target>[],
  position: ScanPosition<Target> | null,
): ScanSelectOutcome<Target> {
  const group = groups[findGroupIndex(groups, position)];
  if (!position || !group) {
    return { kind: "moved", position: startScan(groups) };
  }

  const firstItem = group.items[0];
  const passes = { ...position.passes, completed: 0 };
  switch (position.level) {
    case "groups":
      if (group.items.length === 1) {
        return activate(group, firstItem);
      }
      break;
    case "items":
      if (group.items.includes(position.item)) {
        return activate(group, position.item);
      }
      break;
    case "exit":
      return { kind: "moved", position: groupPosition(group, passes) };
    default:
      return assertNever(position);
  }

  return { kind: "moved", position: itemPosition(group, firstItem, passes) };
}

/** Stays at the group so its items can be selected again. */
function activate<Target>(
  group: ScanGroup<Target>,
  target: Target,
): ScanSelectOutcome<Target> {
  return { kind: "activated", target, position: startPassesAt(group) };
}

function startPassesAt<Target>(group: ScanGroup<Target>): ScanPosition<Target> {
  return groupPosition(group, { start: group.container, completed: 0 });
}

function nextGroupPosition<Target>(
  groups: readonly ScanGroup<Target>[],
  groupIndex: number,
  passes: ScanPasses<Target>,
  maxPasses: number,
): ScanPosition<Target> | null {
  const nextIndex = (groupIndex + 1) % groups.length;
  const hasCompletedPass = nextIndex === 0;
  const completed = passes.completed + (hasCompletedPass ? 1 : 0);

  const nextGroup = groups[nextIndex];
  if (!nextGroup || completed >= maxPasses) {
    return null;
  }

  return groupPosition(nextGroup, { ...passes, completed });
}

function nextItemPosition<Target>(
  group: ScanGroup<Target>,
  item: Target,
  passes: ScanPasses<Target>,
): ScanPosition<Target> {
  // An item that is gone has index -1, so the scan continues at the first item.
  const nextItem = group.items[group.items.indexOf(item) + 1];
  if (nextItem === undefined) {
    return { level: "exit", container: group.container, passes };
  }

  return itemPosition(group, nextItem, passes);
}

function findGroupIndex<Target>(
  groups: readonly ScanGroup<Target>[],
  position: ScanPosition<Target> | null,
): number {
  return position
    ? groups.findIndex((group) => group.container === position.container)
    : -1;
}

function groupPosition<Target>(
  group: ScanGroup<Target>,
  passes: ScanPasses<Target>,
): ScanPosition<Target> {
  return { level: "groups", container: group.container, passes };
}

function itemPosition<Target>(
  group: ScanGroup<Target>,
  item: Target,
  passes: ScanPasses<Target>,
): ScanPosition<Target> {
  return { level: "items", container: group.container, item, passes };
}
