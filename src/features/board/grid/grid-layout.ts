import type { Theme } from "@mui/material/styles";
import { shortLandscape } from "@shared/theme/short-landscape";
import { GRID_PADDING } from "../board-spacing";
import { SCAN_OUTLINE_REACH_PX } from "../scanning/scan-targets";

// Container-query thresholds require literal lengths for the theme's spacing unit.
const GRID_SPACING_UNIT_PX = 8;
const GRID_GAP_PX = spacingUnitsToPx(1);
const GRID_GAP = formatPx(GRID_GAP_PX);

// Narrower than the height so wide boards fit more columns before scrolling.
const MIN_CELL_WIDTH_PX = 88;
// A tile's symbol and label need the extra height.
const MIN_CELL_HEIGHT_PX = 96;
const COMPACT_CELL_PX = 48;
const COMPACT_GAP_PX = 6;

type Breakpoint = "xs" | "sm";

const OVERFLOW_HINT_PX: Record<Breakpoint, number> = { xs: 8, sm: 16 };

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

type GridAxis = (typeof AXES)[keyof typeof AXES];

const GRID_CELL_WIDTH = `var(${AXES.inline.cellSizeProperty})`;
const GRID_CELL_HEIGHT = `var(${AXES.block.cellSizeProperty})`;

// Keep row and cell snap axes separate to prevent Safari focus from shifting columns.
export const gridRowSx = {
  flex: 1,
  minHeight: GRID_CELL_HEIGHT,
  gap: GRID_GAP,
  scrollSnapAlign: "start none",
} as const;

export function gridCellSx(theme: Theme) {
  return {
    flex: 1,
    minWidth: GRID_CELL_WIDTH,
    minHeight: GRID_CELL_HEIGHT,
    scrollSnapAlign: "none start",
    "&:empty": {
      backgroundColor: theme.vars.palette.action.hover,
      borderRadius: theme.vars.shape.borderRadiusSm,
    },
  };
}

export function gridViewportSx(theme: Theme) {
  return {
    containerType: "size",
    height: "100%",
    overflow: "auto",
    scrollSnapType: "both proximity",
    [theme.breakpoints.down("sm")]: buildScrollPadding("xs"),
    [theme.breakpoints.up("sm")]: buildScrollPadding("sm"),
    [shortLandscape(theme)]: { scrollPadding: formatPx(SCAN_OUTLINE_REACH_PX) },
  };
}

// Padding wider than the hint makes keyboard focus scroll the whole tile into view.
function buildScrollPadding(breakpoint: Breakpoint) {
  return {
    scrollPaddingInline: formatPx(
      scrollingInsetPx(AXES.inline, breakpoint) / 2,
    ),
    scrollPaddingBlock: formatPx(scrollingInsetPx(AXES.block, breakpoint) / 2),
  };
}

interface GridDimensions {
  rowCount: number;
  columnCount: number;
  compact?: boolean;
}

export function gridContentSx(
  theme: Theme,
  { rowCount, columnCount, compact }: GridDimensions,
) {
  if (compact) {
    const gap = formatPx(COMPACT_GAP_PX);
    return {
      "--grid-cell-width": formatPx(COMPACT_CELL_PX),
      "--grid-cell-height": formatPx(COMPACT_CELL_PX),
      p: formatPx(SCAN_OUTLINE_REACH_PX),
      gap,
      height: "100%",
      minHeight: compactExtent(rowCount),
      minWidth: compactExtent(columnCount),
      "& [role=row]": { gap },
    };
  }

  function buildBreakpointRules(breakpoint: Breakpoint) {
    return {
      ...buildAxisRules({
        axis: AXES.inline,
        breakpoint,
        trackCount: columnCount,
      }),
      ...buildAxisRules({ axis: AXES.block, breakpoint, trackCount: rowCount }),
    };
  }

  return {
    gap: GRID_GAP,
    [theme.breakpoints.down("sm")]: buildBreakpointRules("xs"),
    [theme.breakpoints.up("sm")]: buildBreakpointRules("sm"),
  };
}

function compactExtent(count: number) {
  return (
    count * COMPACT_CELL_PX +
    (count - 1) * COMPACT_GAP_PX +
    2 * SCAN_OUTLINE_REACH_PX
  );
}

interface AxisLayout {
  axis: GridAxis;
  breakpoint: Breakpoint;
  trackCount: number;
}

type AxisRules = Record<string, string | Record<string, string>>;

function buildAxisRules(layout: AxisLayout): AxisRules {
  const { axis, breakpoint, trackCount } = layout;
  const paddingPx = axis.paddingPx[breakpoint];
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
  { axis, breakpoint, trackCount }: AxisLayout,
  visibleTracks: number,
) {
  const isScrollable = visibleTracks < trackCount;
  const insetPx = isScrollable
    ? scrollingInsetPx(axis, breakpoint)
    : 2 * axis.paddingPx[breakpoint];
  const gapsAndInsetPx = (visibleTracks - 1) * GRID_GAP_PX + insetPx;
  const fittedCellSize = `calc((${axis.viewportSize} - ${formatPx(gapsAndInsetPx)}) / ${visibleTracks})`;

  return {
    minViewportSizePx: visibleTracks * axis.minCellSizePx + gapsAndInsetPx,
    cellSizeRule: {
      [axis.cellSizeProperty]: `max(${formatPx(axis.minCellSizePx)}, ${fittedCellSize})`,
    },
  };
}

function scrollingInsetPx(axis: GridAxis, breakpoint: Breakpoint): number {
  return (
    axis.paddingPx[breakpoint] + GRID_GAP_PX + OVERFLOW_HINT_PX[breakpoint]
  );
}

function spacingUnitsToPx(units: number): number {
  return units * GRID_SPACING_UNIT_PX;
}

function formatPx(value: number): string {
  return `${value}px`;
}
