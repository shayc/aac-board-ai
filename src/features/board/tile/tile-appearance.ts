import { buttonClasses } from "@mui/material/Button";
import type { Theme } from "@mui/material/styles";
import { typographyClasses } from "@mui/material/Typography";
import { buttonFeedbackTransition } from "@shared/theme/button-feedback";
import { flipForRTL } from "@shared/theme/rtl";
import { shortLandscape } from "@shared/theme/short-landscape";
import type { CSSProperties } from "react";
import {
  SYMBOL_LABEL_FONT_SIZE_PROPERTY,
  type SymbolLabelPlacement,
} from "../aac-symbol";
import { darkTileColor } from "./dark-tile-color";

type TileColorStyle = CSSProperties & {
  "--tile-background-color"?: string;
  "--tile-border-color"?: string;
  "--tile-border-width": string;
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
      scaleChroma(
        adaptToColorScheme(flattenOntoWhite(backgroundColor)),
        saturation,
      ),
    "--tile-border-color":
      visibleBorderColor && dim(scaleChroma(visibleBorderColor, saturation)),
    "--tile-border-width": visibleBorderColor ? "4px" : "1px",
    "--tile-brightness": brightness,
  };
}

export function tileSx(theme: Theme, isCharacterKey: boolean) {
  const fill = tileBackground(theme);
  const background = dim(fill);
  // Fade in a hairline on near-white tiles. Use the original fill so dimming
  // scales the edge with the rest of the tile.
  const edge = `oklch(from ${fill} 0 0 0 / calc((l - 0.96) * 5))`;
  const borderColor = `var(--tile-border-color, light-dark(${edge}, transparent))`;
  // Limit truncation on narrow tiles and leave room for the symbol on short ones.
  const labelFontSize = `clamp(${theme.typography.body2.fontSize}, min(12cqi, 0.625rem + 7cqb), ${theme.typography.h4.fontSize})`;

  return {
    [SYMBOL_LABEL_FONT_SIZE_PROPERTY]: labelFontSize,
    position: "relative",
    display: "grid",
    containerType: "size",
    alignItems: "stretch",
    justifyContent: "stretch",
    width: "100%",
    height: "100%",
    // Keep content and chevrons fixed when board-defined borders are enabled.
    py: "calc(12px - var(--tile-border-width))",
    px: "calc(8px - var(--tile-border-width))",
    [shortLandscape(theme)]: {
      minWidth: 0,
      p: "calc(4px - var(--tile-border-width))",
      "& > span": { gap: "2px" },
    },
    overflow: "hidden",
    color: `contrast-color(${background})`,
    backgroundColor: background,
    border: `var(--tile-border-width) solid ${borderColor}`,
    borderRadius: theme.vars.shape.borderRadiusSm,
    [`& .${typographyClasses.h5}`]: {
      fontSize: isCharacterKey
        ? "clamp(1.5rem, 1rem + 30cqmin, 4rem)"
        : "clamp(1rem, min(19cqi, 1rem + 10cqb), 1.5rem)",
    },
    "&::before": {
      display: "none",
    },
    "&:hover": {
      "@media (hover: hover)": {
        backgroundColor: mixWithTextColor(background, "8%"),
      },
    },
    "&:active": {
      backgroundColor: mixWithTextColor(background, "16%"),
    },
    [`&.${buttonClasses.focusVisible}`]: {
      outlineWidth: 3,
      boxShadow: "none",
    },
    "& img": {
      filter: "brightness(var(--tile-brightness))",
      transition: buttonFeedbackTransition(theme, ["filter"]),
    },
  } as const;
}

export function folderChevronSx(
  theme: Theme,
  labelPlacement: SymbolLabelPlacement,
) {
  const offset = "calc(-1px - var(--tile-border-width))";

  return {
    position: "absolute",
    // Offset the SVG's wider side padding and keep the label edge clear.
    insetInlineEnd: "calc(-3px - var(--tile-border-width))",
    ...(labelPlacement === "top" ? { bottom: offset } : { top: offset }),
    fontSize: "clamp(24px, 16cqi, 32px)",
    [shortLandscape(theme)]: { fontSize: 20 },
    color: mixWithTextColor(dim(tileBackground(theme)), "75%"),
    "@media (forced-colors: active)": { color: "ButtonText" },
    pointerEvents: "none",
    ...flipForRTL,
  } as const;
}

function adaptToColorScheme(color: string): string {
  return `light-dark(${color}, ${darkTileColor(color)})`;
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
  return `var(--tile-background-color, ${theme.vars.palette.background.paper})`;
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
