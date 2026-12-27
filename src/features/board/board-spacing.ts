export const PAGE_MARGIN = { xs: 2, sm: 3 } as const;

// The toolbar already leaves space below its controls.
export const HEADER_GAP = { xs: 1, sm: 2 } as const;

export const SCROLL_CLEARANCE = { xs: 0.5, sm: 1 } as const;

// The board leaves clearance outside the scrollport for focus outlines.
// The grid supplies the rest of the page margin inside it.
export const GRID_PADDING = {
  inline: PAGE_MARGIN,
  block: {
    xs: PAGE_MARGIN.xs - SCROLL_CLEARANCE.xs,
    sm: PAGE_MARGIN.sm - SCROLL_CLEARANCE.sm,
  },
} as const;
