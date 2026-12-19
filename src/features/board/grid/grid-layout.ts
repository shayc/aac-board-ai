import { GRID_PADDING } from "../board-spacing";

// Container-query thresholds require literal lengths for the theme's spacing unit.
const GRID_SPACING_UNIT_PX = 8;
const GRID_GAP_PX = spacingUnitsToPx(1);
const GRID_GAP = formatPx(GRID_GAP_PX);

// Narrower than the height so wide boards fit more columns before scrolling.
export const MIN_CELL_WIDTH_PX = 88;
// A tile's symbol and label need the extra height.
const MIN_CELL_HEIGHT_PX = 96;

export type GridSpacing = keyof typeof GRID_PADDING.inline;

const OVERFLOW_HINT_PX: Record<GridSpacing, number> = { xs: 8, sm: 16 };

const AXES = {
  inline: {
    containerFeature: "min-width",
    viewportSize: "100cqi",
    cellSizeProperty: "--grid-cell-width",
    minCellSizePx: MIN_CELL_WIDTH_PX,
    paddingPx: {
      xs: spacingUnitsToPx(GRID_PADDING.inline.xs),
      sm: spacingUnitsToPx(GRID_PADDING.inline.sm),
    },
    paddingProperty: "px",
    extentProperty: "minWidth",
  },
  block: {
    containerFeature: "min-height",
    viewportSize: "100cqb",
    cellSizeProperty: "--grid-cell-height",
    minCellSizePx: MIN_CELL_HEIGHT_PX,
    paddingPx: {
      xs: spacingUnitsToPx(GRID_PADDING.block.xs),
      sm: spacingUnitsToPx(GRID_PADDING.block.sm),
    },
    paddingProperty: "py",
    // A definite height keeps content-sized rows from displacing the overflow hint.
    extentProperty: "height",
  },
} as const;

// Keep normal targets on square and tall grids. Wide, shallow grids can trade
// height for an extra row without squeezing the columns.
const SHORT_GRID = "@container (height < 360px) and (aspect-ratio >= 3/2)";
const COMPACT_ROWS = {
  ...AXES.block,
  minCellSizePx: 72,
  paddingPx: { xs: 8, sm: 8 },
} as const;

type GridAxis = (typeof AXES)[keyof typeof AXES] | typeof COMPACT_ROWS;

const GRID_CELL_WIDTH = `var(${AXES.inline.cellSizeProperty})`;
const GRID_CELL_HEIGHT = `var(${AXES.block.cellSizeProperty})`;

export const gridCellSx = {
  flex: 1,
  minWidth: GRID_CELL_WIDTH,
  minHeight: GRID_CELL_HEIGHT,
  scrollSnapAlign: "none start",
} as const;

// Keep row and cell snap axes separate to prevent Safari focus from shifting columns.
export const gridRowSx = {
  flex: 1,
  minHeight: GRID_CELL_HEIGHT,
  gap: GRID_GAP,
  scrollSnapAlign: "start none",
} as const;

export function gridViewportSx(spacing: GridSpacing) {
  return {
    containerType: "size",
    height: "100%",
    overflow: "auto",
    scrollSnapType: "both proximity",
    // Padding wider than the hint makes keyboard focus scroll the whole tile into view.
    scrollPaddingInline: formatPx(scrollingInsetPx(AXES.inline, spacing) / 2),
    scrollPaddingBlock: formatPx(scrollingInsetPx(AXES.block, spacing) / 2),
    [SHORT_GRID]: {
      scrollPaddingBlock: formatPx(scrollingInsetPx(COMPACT_ROWS, "xs") / 2),
    },
  };
}

interface GridDimensions {
  rowCount: number;
  columnCount: number;
  spacing: GridSpacing;
}

export function gridContentSx({
  rowCount,
  columnCount,
  spacing,
}: GridDimensions) {
  return {
    gap: GRID_GAP,
    ...buildAxisRules({ axis: AXES.inline, spacing, trackCount: columnCount }),
    ...buildAxisRules({ axis: AXES.block, spacing, trackCount: rowCount }),
    [SHORT_GRID]: buildAxisRules({
      axis: COMPACT_ROWS,
      spacing: "xs",
      trackCount: rowCount,
    }),
  };
}

interface AxisLayout {
  axis: GridAxis;
  spacing: GridSpacing;
  trackCount: number;
}

type AxisRules = Record<string, string | Record<string, string>>;

function buildAxisRules(layout: AxisLayout): AxisRules {
  const { axis, spacing, trackCount } = layout;
  const paddingPx = axis.paddingPx[spacing];
  const gapsAndPaddingPx = (trackCount - 1) * GRID_GAP_PX + 2 * paddingPx;

  const rules: AxisRules = {
    [axis.paddingProperty]: formatPx(paddingPx),
    [axis.extentProperty]: `calc(${trackCount} * var(${axis.cellSizeProperty}) + ${formatPx(gapsAndPaddingPx)})`,
    ...buildTrackFit(layout, 1).cellSizeRule,
  };

  for (let visibleTracks = 2; visibleTracks <= trackCount; visibleTracks++) {
    const { minViewportSizePx, cellSizeRule } = buildTrackFit(
      layout,
      visibleTracks,
    );

    rules[
      `@container (${axis.containerFeature}: ${formatPx(minViewportSizePx)})`
    ] = cellSizeRule;
  }

  return rules;
}

function buildTrackFit(
  { axis, spacing, trackCount }: AxisLayout,
  visibleTracks: number,
) {
  const isScrollable = visibleTracks < trackCount;
  const insetPx = isScrollable
    ? scrollingInsetPx(axis, spacing)
    : 2 * axis.paddingPx[spacing];
  const gapsAndInsetPx = (visibleTracks - 1) * GRID_GAP_PX + insetPx;
  const fittedCellSize = `calc((${axis.viewportSize} - ${formatPx(gapsAndInsetPx)}) / ${visibleTracks})`;

  return {
    minViewportSizePx: visibleTracks * axis.minCellSizePx + gapsAndInsetPx,
    cellSizeRule: {
      [axis.cellSizeProperty]: `max(${formatPx(axis.minCellSizePx)}, ${fittedCellSize})`,
    },
  };
}

function scrollingInsetPx(axis: GridAxis, spacing: GridSpacing): number {
  return axis.paddingPx[spacing] + GRID_GAP_PX + OVERFLOW_HINT_PX[spacing];
}

function spacingUnitsToPx(units: number): number {
  return units * GRID_SPACING_UNIT_PX;
}

function formatPx(value: number): string {
  return `${value}px`;
}
