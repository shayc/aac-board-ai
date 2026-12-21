export const PAGE_MARGIN = { xs: 2, sm: 3 } as const;

// The toolbar already leaves space below its controls.
export const HEADER_GAP = { xs: 1, sm: 2 } as const;

// Split the page margin around the grid viewport. On phones, leave 10px
// outside for the phrase outline and scrollbar and 6px inside for tile focus.
export const SCROLL_CLEARANCE = { xs: 1.25, sm: 1.5 } as const;

// Twice the phone's page margin pulls the controls under the grid in toward the
// thumb, about where Safari's toolbar puts its buttons.
export const BOTTOM_CONTROLS_INSET = 2 * PAGE_MARGIN.xs;

export const GRID_PADDING = {
  inline: PAGE_MARGIN,
  block: {
    xs: PAGE_MARGIN.xs - SCROLL_CLEARANCE.xs,
    sm: PAGE_MARGIN.sm - SCROLL_CLEARANCE.sm,
  },
} as const;
