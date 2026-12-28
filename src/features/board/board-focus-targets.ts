const MESSAGE_ATTRIBUTE = "data-board-message";
const SUGGESTION_ATTRIBUTE = "data-board-suggestion";
const GRID_TAB_STOP_ATTRIBUTE = "data-board-grid-tab-stop";

export const messageFocusProps = { [MESSAGE_ATTRIBUTE]: "" } as const;
export const suggestionFocusProps = { [SUGGESTION_ATTRIBUTE]: "" } as const;
export const gridTabStopProps = { [GRID_TAB_STOP_ATTRIBUTE]: "" } as const;

export const MESSAGE_FOCUS_SELECTOR = `[${MESSAGE_ATTRIBUTE}]`;
export const SUGGESTION_FOCUS_SELECTOR = `[${SUGGESTION_ATTRIBUTE}]`;
export const GRID_TAB_STOP_SELECTOR = `[${GRID_TAB_STOP_ATTRIBUTE}]`;

export function scrollBoardTargetIntoView(target: Element) {
  // Nearest can leave both ends of a long suggestion outside the row.
  const row = target.parentElement;
  const isWidePhrase =
    target.matches(SUGGESTION_FOCUS_SELECTOR) &&
    row &&
    target.clientWidth > row.clientWidth;
  target.scrollIntoView({
    block: "nearest",
    inline: isWidePhrase ? "start" : "nearest",
  });
}
