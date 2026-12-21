import { MESSAGE_FOCUS_SELECTOR } from "../board-focus-targets";
import type { ScanGroup, ScanPosition } from "./scan-sequence";

export const SCAN_ACTIVE_ATTRIBUTE = "data-scan-active";
const GROUP_ATTRIBUTE = "data-scan-group";
const HIGHLIGHT_ATTRIBUTE = "data-scan-highlighted";
const SINGLE_ITEM_ATTRIBUTE = "data-scan-single-item";
const ITEM_SELECTOR =
  ":is(button, [role='button']):not(:disabled, [aria-disabled='true'])";

/** Spread on an element to scan the enabled buttons inside it as one group. */
export const scanGroupProps = { [GROUP_ATTRIBUTE]: "" } as const;

// Scan the message row and suggestions after the grid and phone controls.
export const scanLastGroupProps = { [GROUP_ATTRIBUTE]: "last" } as const;

export const SCAN_GROUP_SELECTOR = `[${GROUP_ATTRIBUTE}]`;
export const SCAN_HIGHLIGHTED_SELECTOR = `[${HIGHLIGHT_ATTRIBUTE}]`;
export const SCAN_HIGHLIGHTED_EXIT_SELECTOR = `[${HIGHLIGHT_ATTRIBUTE}='exit']`;
export const SCAN_HIGHLIGHTED_ITEM_SELECTOR = `${ITEM_SELECTOR}:is(${SCAN_HIGHLIGHTED_SELECTOR}, ${SCAN_HIGHLIGHTED_SELECTOR} *)`;

// Outlines the highlighted target, except a highlighted group with one item:
// one press activates that item, so the item is outlined instead. Suggestions
// mark their count inside a stable scan group, hence the :has().
const SINGLE_ITEM_SELECTOR = `[${SINGLE_ITEM_ATTRIBUTE}]`;
const SINGLE_ITEM_GROUP_SELECTOR = `[${HIGHLIGHT_ATTRIBUTE}='groups']:is(${SINGLE_ITEM_SELECTOR}, :has(${SINGLE_ITEM_SELECTOR}))`;
export const SCAN_OUTLINED_SELECTOR = `:is(${SCAN_HIGHLIGHTED_SELECTOR}:not(${SINGLE_ITEM_GROUP_SELECTOR}), ${SINGLE_ITEM_GROUP_SELECTOR} ${ITEM_SELECTOR})`;

// Clipping containers must leave room for the scan outline.
export const SCAN_OUTLINE_WIDTH_PX = 4;
export const SCAN_OUTLINE_OFFSET_PX = 2;
export const SCAN_OUTLINE_REACH_PX =
  SCAN_OUTLINE_WIDTH_PX + SCAN_OUTLINE_OFFSET_PX;

// The count must match the enabled buttons listScanItems finds in the group,
// or the outline and the scanner disagree about what one press activates.
export function scanItemCountProps(itemCount: number) {
  return { [SINGLE_ITEM_ATTRIBUTE]: itemCount === 1 ? "" : undefined };
}

export function listScanGroups(
  root: HTMLElement,
  startAt?: HTMLElement,
): ScanGroup<HTMLElement>[] {
  const containers = [
    ...root.querySelectorAll<HTMLElement>(`[${GROUP_ATTRIBUTE}='']`),
    ...root.querySelectorAll<HTMLElement>(`[${GROUP_ATTRIBUTE}='last']`),
  ];

  // Rotate before filtering so an empty group yields to the next available one.
  const startIndex = startAt ? containers.indexOf(startAt) : 0;
  if (startIndex > 0) {
    const beforeStart = containers.splice(0, startIndex);
    containers.push(...beforeStart);
  }

  const groups: ScanGroup<HTMLElement>[] = [];
  for (const container of containers) {
    const [firstItem, ...otherItems] = listScanItems(container);
    if (firstItem) {
      groups.push({ container, items: [firstItem, ...otherItems] });
    }
  }

  return groups;
}

function listScanItems(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(ITEM_SELECTOR),
  ).filter((item) => item.checkVisibility({ visibilityProperty: true }));
}

export function isScanTargetAvailable(target: HTMLElement): boolean {
  return (
    target.isConnected &&
    (target.matches(ITEM_SELECTOR) ||
      target.querySelector(ITEM_SELECTOR) !== null)
  );
}

export function highlightScanTarget(
  target: HTMLElement,
  level: ScanPosition<HTMLElement>["level"],
): () => void {
  target.setAttribute(HIGHLIGHT_ATTRIBUTE, level);

  return () => target.removeAttribute(HIGHLIGHT_ATTRIBUTE);
}

export function scrollScanTargetIntoView(target: HTMLElement): void {
  // The message row can be taller than its buttons. In horizontally scrollable
  // rows the first enabled item can be offscreen even when the row is visible.
  const scrollTarget = target.querySelector(MESSAGE_FOCUS_SELECTOR)
    ? target
    : (target.querySelector(ITEM_SELECTOR) ?? target);
  scrollTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
}
