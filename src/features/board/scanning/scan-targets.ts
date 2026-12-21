import type { ScanGroup, ScanPosition } from "./scan-sequence";

const GROUP_ATTRIBUTE = "data-scan-group";
const HIGHLIGHT_ATTRIBUTE = "data-scan-highlighted";
const SINGLE_ITEM_ATTRIBUTE = "data-scan-single-item";
const ITEM_SELECTOR =
  ":is(button, [role='button']):not(:disabled, [aria-disabled='true'])";

/** Spread on an element to scan the enabled buttons inside it as one group. */
export const scanGroupProps = { [GROUP_ATTRIBUTE]: "" } as const;

// Keep the scan order stable when the phrase row changes.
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
