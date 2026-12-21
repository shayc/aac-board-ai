import type { ScanGroup, ScanPosition } from "./scan-sequence";

const GROUP_ATTRIBUTE = "data-scan-group";
const HIGHLIGHT_ATTRIBUTE = "data-scan-highlighted";
const SINGLE_ACTION_ATTRIBUTE = "data-scan-single";
const ITEM_SELECTOR =
  ":is(button, [role='button']):not(:disabled, [aria-disabled='true'])";

/** Spread on an element to scan the enabled buttons inside it as one group. */
export const scanGroupProps = { [GROUP_ATTRIBUTE]: "" } as const;

// Keep the scan order stable when the phrase row changes.
export const scanLastGroupProps = { [GROUP_ATTRIBUTE]: "last" } as const;

export const SCAN_GROUP_SELECTOR = `[${GROUP_ATTRIBUTE}]`;
export const SCAN_HIGHLIGHT_SELECTOR = `[${HIGHLIGHT_ATTRIBUTE}]`;
export const SCAN_HIGHLIGHTED_EXIT_SELECTOR = `[${HIGHLIGHT_ATTRIBUTE}='exit']`;
export const SCAN_HIGHLIGHTED_ITEM_SELECTOR = `${ITEM_SELECTOR}:is(${SCAN_HIGHLIGHT_SELECTOR}, ${SCAN_HIGHLIGHT_SELECTOR} *)`;

// Suggestions know their action count inside a stable scan group. A single
// action activates immediately, but the exit step always belongs to the row.
const SINGLE_ACTION = `[${SINGLE_ACTION_ATTRIBUTE}]`;
const SINGLE_ACTION_GROUP = `[${HIGHLIGHT_ATTRIBUTE}='groups']:is(${SINGLE_ACTION}, :has(${SINGLE_ACTION}))`;
export const SCAN_OUTLINED_SELECTOR = `:is(${SCAN_HIGHLIGHT_SELECTOR}:not(${SINGLE_ACTION_GROUP}), ${SINGLE_ACTION_GROUP} ${ITEM_SELECTOR})`;

// Clipping containers must leave room for the scan outline.
export const SCAN_OUTLINE_WIDTH_PX = 4;
export const SCAN_OUTLINE_OFFSET_PX = 2;
export const SCAN_OUTLINE_REACH_PX =
  SCAN_OUTLINE_WIDTH_PX + SCAN_OUTLINE_OFFSET_PX;

export function scanActionCountProps(actionCount: number) {
  return { [SINGLE_ACTION_ATTRIBUTE]: actionCount === 1 ? "" : undefined };
}

export function listScanGroups(root: HTMLElement): ScanGroup<HTMLElement>[] {
  const groups: ScanGroup<HTMLElement>[] = [];
  const lastGroups: ScanGroup<HTMLElement>[] = [];

  for (const container of root.querySelectorAll<HTMLElement>(
    SCAN_GROUP_SELECTOR,
  )) {
    const [firstItem, ...otherItems] = listScanItems(container);
    if (firstItem) {
      const target =
        container.getAttribute(GROUP_ATTRIBUTE) === "last"
          ? lastGroups
          : groups;
      target.push({ container, items: [firstItem, ...otherItems] });
    }
  }

  return groups.concat(lastGroups);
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
  const firstItem = target.querySelector(ITEM_SELECTOR) ?? target;
  firstItem.scrollIntoView({ block: "nearest", inline: "nearest" });
}
