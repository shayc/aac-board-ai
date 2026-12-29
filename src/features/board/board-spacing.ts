export const PAGE_MARGIN = { xs: 2, sm: 3 } as const;

// The toolbar already leaves space below its controls.
export const HEADER_GAP = { xs: 1, sm: 2 } as const;
export const SUGGESTION_SCROLL_GAP = 0.25;

// Keep enough room inside the scrollport for the full scan outline.
export const GRID_PADDING = { inline: PAGE_MARGIN, block: 0.75 } as const;

export const GRID_BOTTOM_CLEARANCE = {
  xs: PAGE_MARGIN.xs - GRID_PADDING.block,
  sm: PAGE_MARGIN.sm - GRID_PADDING.block,
} as const;
