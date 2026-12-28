import { assertNever } from "@shared/utils/assert-never";
import { scrollBoardTargetIntoView } from "../board-focus-targets";
import type { ScanGroup, ScanPosition } from "./scan-sequence";

const GROUP_ATTRIBUTE = "data-scan-group";
const HIGHLIGHT_ATTRIBUTE = "data-scan-highlighted";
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

// Clipping containers must leave room for the scan outline.
export const SCAN_OUTLINE_WIDTH_PX = 4;
export const SCAN_OUTLINE_OFFSET_PX = 2;
export const SCAN_OUTLINE_REACH_PX =
  SCAN_OUTLINE_WIDTH_PX + SCAN_OUTLINE_OFFSET_PX;

export function listScanGroups(root: HTMLElement): ScanGroup<HTMLElement>[] {
  const containers = [
    ...root.querySelectorAll<HTMLElement>(`[${GROUP_ATTRIBUTE}='']`),
    ...root.querySelectorAll<HTMLElement>(`[${GROUP_ATTRIBUTE}='last']`),
  ];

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
  ).filter(
    (item) =>
      // A separate Delete or suggestions group can share the same visual row.
      item.closest(SCAN_GROUP_SELECTOR) === container &&
      item.checkVisibility({ visibilityProperty: true }),
  );
}

export function clearScanHighlight(scope: HTMLElement) {
  for (const target of scope.querySelectorAll(SCAN_HIGHLIGHTED_SELECTOR)) {
    target.removeAttribute(HIGHLIGHT_ATTRIBUTE);
  }
}

export function trackScanTarget(
  scope: HTMLElement,
  position: ScanPosition<HTMLElement>,
  onUnavailable: () => void,
): () => void {
  function refresh() {
    const items = listScanItems(position.container);
    const highlighted = findScanTarget(position, items);
    if (!highlighted) {
      onUnavailable();
      return;
    }

    clearScanHighlight(scope);
    // Outlining a shared row would also enclose controls that scan separately.
    const targets =
      highlighted === position.container &&
      highlighted.querySelector(SCAN_GROUP_SELECTOR)
        ? items
        : [highlighted];
    for (const target of targets) {
      target.setAttribute(HIGHLIGHT_ATTRIBUTE, position.level);
    }
    scrollBoardTargetIntoView(highlighted);
    // A wide group can be in view while its first enabled item is scrolled out.
    if (highlighted === position.container && items[0]) {
      scrollBoardTargetIntoView(items[0]);
    }
  }

  refresh();
  // A selection, a new board or new suggestions can change the available items.
  const observer = new MutationObserver(refresh);
  observer.observe(scope, {
    childList: true,
    subtree: true,
    attributeFilter: ["disabled", "aria-disabled"],
  });

  return () => observer.disconnect();
}

function findScanTarget(
  position: ScanPosition<HTMLElement>,
  items: readonly HTMLElement[],
): HTMLElement | undefined {
  switch (position.level) {
    case "groups":
      return items.length > 1 ? position.container : items[0];
    case "items":
      return items.find((item) => item === position.item);
    case "exit":
      return items.length > 0 ? position.container : undefined;
    default:
      return assertNever(position);
  }
}
