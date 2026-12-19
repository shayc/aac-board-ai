import { buttonClasses } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { buttonFeedbackTransition } from "@shared/theme/button-feedback";
import type { CSSProperties } from "react";
import { SYMBOL_LABEL_FONT_SIZE_PROPERTY } from "../aac-symbol";

// The button's content box excludes its border and horizontal padding.
const SHORT_TILE = "@container (height < 160px)";

type TileColorStyle = CSSProperties & {
  "--tile-background-color"?: string;
  "--tile-border-color"?: string;
  "--tile-brightness"?: number;
};

interface TileColorOptions {
  backgroundColor: string | undefined;
  borderColor: string | undefined;
  isBorderVisible: boolean;
  saturation: number;
  brightness: number;
}

export function tileColorStyle({
  backgroundColor,
  borderColor,
  isBorderVisible,
  saturation,
  brightness,
}: TileColorOptions): TileColorStyle {
  const visibleBorderColor = isBorderVisible ? borderColor : undefined;

  return {
    "--tile-background-color":
      backgroundColor &&
      scaleChroma(flattenOntoWhite(backgroundColor), saturation),
    "--tile-border-color":
      visibleBorderColor && scaleChroma(visibleBorderColor, saturation),
    "--tile-brightness": brightness,
  };
}

export function tileSx(theme: Theme) {
  const background = tileBackground(theme);
  const borderColor = dim("var(--tile-border-color, transparent)");
  const labelFontSize = (size: string) =>
    `clamp(${theme.typography.body2.fontSize}, ${size}, ${theme.typography.h6.fontSize})`;

  return {
    position: "relative",
    display: "grid",
    containerType: "size",
    alignItems: "stretch",
    justifyContent: "stretch",
    width: "100%",
    height: "100%",
    py: 0,
    px: 0.5,
    "& > *": {
      containerType: "size",
      py: 1,
      [SYMBOL_LABEL_FONT_SIZE_PROPERTY]: labelFontSize("12cqmin"),
      [SHORT_TILE]: {
        py: 0,
        [SYMBOL_LABEL_FONT_SIZE_PROPERTY]: labelFontSize("min(12cqi, 22cqb)"),
      },
    },
    overflow: "hidden",
    color: `contrast-color(${background})`,
    backgroundColor: background,
    border: `4px solid ${borderColor}`,
    borderRadius: theme.vars.shape.borderRadiusSm,
    boxShadow: theme.vars.shadows[1],
    "&::before": {
      display: "none",
    },
    "&:hover": {
      "@media (hover: hover)": {
        backgroundColor: mixWithTextColor(background, "8%"),
        boxShadow: theme.vars.shadows[4],
      },
    },
    "&:active": {
      backgroundColor: mixWithTextColor(background, "16%"),
      boxShadow: theme.vars.shadows[8],
    },
    [`&.${buttonClasses.focusVisible}`]: {
      outlineWidth: 3,
      boxShadow: theme.vars.shadows[6],
    },
    "& img": {
      filter: "brightness(var(--tile-brightness))",
      transition: buttonFeedbackTransition(theme, ["filter"]),
    },
  } as const;
}

// The fold mixes toward the tile's text color, so it darkens light tiles and
// lightens dark ones; 60% keeps 3:1 even on saturated mid-tones. Boosting the
// chroma restores some of the hue the mix greys out.
export function folderTileSx(theme: Theme, isLabelAbove: boolean) {
  const foldColor = scaleChroma(
    mixWithTextColor(tileBackground(theme), "60%"),
    1.5,
  );

  return {
    "&::after": {
      content: '""',
      position: "absolute",
      insetBlockStart: -2,
      insetInlineEnd: -2,
      width: 0,
      height: 0,
      borderInlineEnd: `32px solid ${foldColor}`,
      borderBlock: "solid transparent",
      borderBlockWidth: "0 32px",
      [SHORT_TILE]: {
        // Draw the fold opposite the label to keep long names legible.
        insetBlock: isLabelAbove ? "auto -2px" : "-2px auto",
        borderInlineEndWidth: 22,
        borderBlockWidth: isLabelAbove ? "22px 0" : "0 22px",
      },
    },
  } as const;
}

// contrast-color() ignores alpha, so a see-through color would get the wrong
// label color. White is the surface OBF boards are authored against.
function flattenOntoWhite(color: string): string {
  return `rgb(from ${color} ${channelOntoWhite("r")} ${channelOntoWhite("g")} ${channelOntoWhite("b")} / 1)`;
}

function channelOntoWhite(channel: "r" | "g" | "b"): string {
  return `calc(${channel} * alpha + 255 * (1 - alpha))`;
}

function scaleChroma(color: string, factor: number): string {
  return `oklch(from ${color} l calc(c * ${factor}) h)`;
}

function tileBackground(theme: Theme): string {
  return dim(
    `var(--tile-background-color, ${theme.vars.palette.background.paper})`,
  );
}

// Match the symbol's CSS brightness filter.
function dim(color: string): string {
  const dimmed = (channel: "r" | "g" | "b") =>
    `calc(${channel} * var(--tile-brightness))`;

  return `rgb(from ${color} ${dimmed("r")} ${dimmed("g")} ${dimmed("b")} / alpha)`;
}

function mixWithTextColor(color: string, amount: string): string {
  return `color-mix(in oklab, ${color}, currentColor ${amount})`;
}
