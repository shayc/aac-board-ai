export const COMPACT_ROW_HEIGHT_PX = 80;
export const SUGGESTION_ROW_HEIGHT_PX = 48;

// Keep space for the default phrases when actions share a narrow tablet row.
export const NARROW_TABLET = "@media (600px <= width < 700px)";

// Reduce the row margins before shrinking all controls to keep a full symbol in view.
export const TIGHT_LANDSCAPE_MARGINS =
  "@media (orientation: landscape) and (width < 488px)";
export const NARROW_LANDSCAPE =
  "@media (orientation: landscape) and (width < 440px)";
export const narrowControlSx = { width: 48, height: 48, minWidth: 48 };

// Leave room for the 6px scan outline and the bar's border on every side.
export const BACKSPACE_INSET_PX = 8;
