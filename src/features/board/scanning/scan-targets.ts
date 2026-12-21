import type { ScanGroup, ScanPosition } from "./scan-sequence";

const GROUP_ATTRIBUTE = "data-scan-group";
const HIGHLIGHT_ATTRIBUTE = "data-scan-highlighted";
const ITEM_SELECTOR =
  ":is(button, [role='button']):not(:disabled, [aria-disabled='true'])";

/** Spread on an element to scan the enabled buttons inside it as one group. */
export const scanGroupProps = { [GROUP_ATTRIBUTE]: "" } as const;

// Keep the scan order stable when the phrase row changes.
export const scanLastGroupProps = { [GROUP_ATTRIBUTE]: "last" } as const;

/** A scan group of alike controls, such as a row of tiles, highlighted as one outline. */
export const scanRowProps = { [GROUP_ATTRIBUTE]: "row" } as const;

// CSS keeps group highlighting current as buttons are enabled or replaced.
export const SCAN_HIGHLIGHTED_ITEM_SELECTOR = `${ITEM_SELECTOR}:is([${HIGHLIGHT_ATTRIBUTE}], [${HIGHLIGHT_ATTRIBUTE}] *)`;

export const SCAN_HIGHLIGHTED_ROW_SELECTOR = `[${GROUP_ATTRIBUTE}='row'][${HIGHLIGHT_ATTRIBUTE}]`;

export const SCAN_HIGHLIGHTED_EXIT_SELECTOR = `[${HIGHLIGHT_ATTRIBUTE}='exit']`;

// Clipping containers must leave room for the scan outline.
export const SCAN_OUTLINE_WIDTH_PX = 4;
export const SCAN_OUTLINE_OFFSET_PX = 2;
export const SCAN_OUTLINE_REACH_PX =
  SCAN_OUTLINE_WIDTH_PX + SCAN_OUTLINE_OFFSET_PX;

export function listScanGroups(root: HTMLElement): ScanGroup<HTMLElement>[] {
  const groups: ScanGroup<HTMLElement>[] = [];
  const lastGroups: ScanGroup<HTMLElement>[] = [];

  for (const container of root.querySelectorAll<HTMLElement>(
    `[${GROUP_ATTRIBUTE}]`,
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
