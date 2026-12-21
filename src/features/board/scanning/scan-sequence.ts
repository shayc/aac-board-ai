import { assertNever } from "@shared/utils/assert-never";

export interface ScanGroup<Target> {
  container: Target;
  items: readonly [Target, ...Target[]];
}

interface LevelPosition<Target> {
  container: Target;
  completedPasses: number;
}

// The exit step lets users leave an accidentally selected group.
export type ScanPosition<Target> =
  | (LevelPosition<Target> & { level: "groups"; passStart: Target })
  | (LevelPosition<Target> & { level: "items"; item: Target })
  | (LevelPosition<Target> & { level: "exit" });

type ScanSelectOutcome<Target> =
  | { kind: "moved"; position: ScanPosition<Target> | null }
  | { kind: "activated"; target: Target; position: ScanPosition<Target> };

export function startScan<Target>(
  groups: readonly ScanGroup<Target>[],
  preferredContainer?: Target,
): ScanPosition<Target> | null {
  const group = findStartGroup(groups, preferredContainer);

  return group ? groupPosition(group) : null;
}

export function advanceScan<Target>(
  groups: readonly ScanGroup<Target>[],
  position: ScanPosition<Target> | null,
  maxPasses: number,
): ScanPosition<Target> | null {
  const index = groups.findIndex(
    (group) => group.container === position?.container,
  );
  const group = groups[index];
  const nextGroup = groups[index + 1] ?? groups[0];
  if (!position || !group || !nextGroup) {
    return startScan(groups);
  }

  const { completedPasses } = position;
  switch (position.level) {
    case "groups": {
      // Count a full pass from the selected group, even when it is the last row.
      const start = findStartGroup(groups, position.passStart);
      const completed = completedPasses + (nextGroup === start ? 1 : 0);
      return completed >= maxPasses
        ? null
        : groupPosition(nextGroup, completed, start?.container);
    }
    case "items": {
      const itemIndex = group.items.indexOf(position.item);
      if (itemIndex === -1) {
        return groupPosition(group);
      }
      const item = group.items[itemIndex + 1];
      return item === undefined
        ? { level: "exit", container: group.container, completedPasses }
        : { ...position, item };
    }
    case "exit":
      return completedPasses + 1 >= maxPasses
        ? groupPosition(nextGroup)
        : itemPosition(group, completedPasses + 1);
    default:
      return assertNever(position);
  }
}

export function selectScan<Target>(
  groups: readonly ScanGroup<Target>[],
  position: ScanPosition<Target> | null,
): ScanSelectOutcome<Target> {
  const group = groups.find((group) => group.container === position?.container);
  if (!position || !group) {
    return { kind: "moved", position: startScan(groups) };
  }

  const resume = groupPosition(group);
  switch (position.level) {
    case "groups":
      return group.items.length === 1
        ? { kind: "activated", target: group.items[0], position: resume }
        : { kind: "moved", position: itemPosition(group) };
    case "items":
      return group.items.includes(position.item)
        ? { kind: "activated", target: position.item, position: resume }
        : { kind: "moved", position: resume };
    case "exit":
      return { kind: "moved", position: resume };
    default:
      return assertNever(position);
  }
}

function findStartGroup<Target>(
  groups: readonly ScanGroup<Target>[],
  preferredContainer?: Target,
): ScanGroup<Target> | undefined {
  return (
    groups.find((group) => group.container === preferredContainer) ?? groups[0]
  );
}

function groupPosition<Target>(
  group: ScanGroup<Target>,
  completedPasses = 0,
  passStart = group.container,
): ScanPosition<Target> {
  return {
    level: "groups",
    container: group.container,
    completedPasses,
    passStart,
  };
}

function itemPosition<Target>(
  group: ScanGroup<Target>,
  completedPasses = 0,
): ScanPosition<Target> {
  return {
    level: "items",
    container: group.container,
    item: group.items[0],
    completedPasses,
  };
}
