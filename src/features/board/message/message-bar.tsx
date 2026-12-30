import Stack from "@mui/material/Stack";
import type { Theme } from "@mui/material/styles";
import { typographyClasses } from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { shortLandscape } from "@shared/theme/short-landscape";
import { LIGHT_SCHEME_CLASS } from "@shared/theme/theme";
import { type ReactNode, useEffectEvent, useLayoutEffect, useRef } from "react";
import {
  AACSymbol,
  SYMBOL_IMAGE_SIZE_PROPERTY,
  SYMBOL_LABEL_FONT_SIZE_PROPERTY,
} from "../aac-symbol";
import { messageFocusProps } from "../board-focus-targets";
import { usePlayingMessagePartId } from "../playback/use-board-playback";
import { scanLastGroupProps } from "../scanning/scan-targets";
import type { MessagePart } from "./message";
import { useMessagePreferences } from "./message-preferences-store";

const BAR_SIZES = {
  regular: { height: 88, symbol: 54, label: 16 },
  compact: { height: 64, symbol: 33, label: 14 },
} as const;

const BAR_BORDER_PX = 1;
const PART_INLINE_PADDING = 1;

const HIGHLIGHTED_PART_ANCHOR = "--highlighted-message-part";

interface MessageBarProps {
  parts: readonly MessagePart[];
  isWordOpen: boolean;
  undoButton?: ReactNode;
}

export function MessageBar({ parts, isWordOpen, undoButton }: MessageBarProps) {
  const t = useTranslate();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isFollowingEnd = useRef(true);

  const playingPartId = usePlayingMessagePartId();
  const { areImagesVisible, isHighlightingEnabled } = useMessagePreferences();
  const highlightedPartId = isHighlightingEnabled ? playingPartId : null;

  const scrollCurrentPartIntoView = useEffectEvent(() => {
    const scroller = scrollContainerRef.current;
    if (highlightedPartId === null) {
      if (isFollowingEnd.current) {
        scrollPartIntoView(scroller?.lastElementChild, "end");
      }
      return;
    }

    const index = parts.findIndex((part) => part.id === highlightedPartId);
    if (index === -1) {
      return;
    }

    scrollPartIntoView(scroller?.children.item(index), "nearest");
  });

  useLayoutEffect(() => {
    isFollowingEnd.current = true;
    scrollPartIntoView(scrollContainerRef.current?.lastElementChild, "end");
  }, [parts, isWordOpen]);

  // Declared after the newest-part scroll so it wins when an edit starts
  // playback in the same render, as a spelling tile's echo does.
  useLayoutEffect(() => {
    if (highlightedPartId !== null) {
      scrollCurrentPartIntoView();
    }
  }, [highlightedPartId]);

  useLayoutEffect(() => {
    const scroller = scrollContainerRef.current;
    if (!scroller) {
      return;
    }

    const observer = new ResizeObserver(() => {
      if (scroller.scrollWidth <= scroller.clientWidth) {
        isFollowingEnd.current = true;
        return;
      }
      scrollCurrentPartIntoView();
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  const lastPart = parts.at(-1);
  const caretPartId = lastPart?.kind === "text" ? lastPart.id : undefined;
  const caretPosition = isWordOpen ? "word-end" : "next-word";

  return (
    <Stack className={LIGHT_SCHEME_CLASS} direction="row" sx={messageBarSx}>
      <Stack
        {...messageFocusProps}
        ref={scrollContainerRef}
        onScroll={({ currentTarget }) => {
          // The newest part aligns with the edge, leaving any trailing padding offscreen.
          const { scrollWidth, clientWidth, scrollLeft } = currentTarget;
          const padding = parseFloat(
            getComputedStyle(currentTarget).paddingInlineEnd,
          );
          isFollowingEnd.current =
            scrollWidth - clientWidth - Math.abs(scrollLeft) <= padding + 1;
        }}
        // A live region would repeat the tile's spoken feedback.
        role="list"
        aria-label={t(m.messageLabel)}
        tabIndex={parts.length > 0 ? 0 : undefined}
        direction="row"
        sx={[
          scrollContainerSx,
          highlightedPartId !== null && highlightedPartFillSx,
        ]}
      >
        {parts.map((part) => (
          <MessagePartItem
            key={part.id}
            label={part.label}
            language={part.language}
            imageSrc={part.kind === "tile" ? part.imageSrc : undefined}
            isHighlighted={part.id === highlightedPartId}
            caretPosition={part.id === caretPartId ? caretPosition : undefined}
            isImageVisible={areImagesVisible}
          />
        ))}
      </Stack>
      {undoButton && (
        <Stack
          {...scanLastGroupProps}
          sx={(theme) => ({
            px: 1,
            borderInlineStart: "1px solid",
            borderColor: "divider",
            [shortLandscape(theme)]: { px: 0 },
          })}
        >
          {undoButton}
        </Stack>
      )}
    </Stack>
  );
}

function scrollPartIntoView(
  element: Element | null | undefined,
  inline: ScrollLogicalPosition,
) {
  element?.scrollIntoView({ block: "nearest", inline, behavior: "instant" });
}

function messageBarSx(theme: Theme) {
  return {
    ...barSizeProperties(theme, BAR_SIZES.regular),
    flexGrow: 1,
    alignItems: "center",
    // Text-only parts and the caret share a size. Symbol labels size independently.
    fontSize: theme.typography.h5.fontSize,
    [`& .${typographyClasses.h5}`]: { fontSize: "inherit" },
    minWidth: 0,
    color: "text.primary",
    border: BAR_BORDER_PX,
    borderColor: "transparent",
    borderRadius: theme.vars.shape.borderRadius,
    "--message-background": "#e5eaf2",
    bgcolor: "var(--message-background)",
    // Imported symbols are drawn for a light ground, so the bar stays light.
    colorScheme: "light",
    userSelect: "text",
    ...theme.applyStyles("dark", {
      "--message-background": theme.vars.palette.grey[300],
    }),
    [shortLandscape(theme)]: barSizeProperties(theme, BAR_SIZES.compact),
    [`${theme.breakpoints.down("sm")} and (orientation: landscape)`]: {
      fontSize: theme.typography.h6.fontSize,
    },
  } as const;
}

type BarSize = (typeof BAR_SIZES)[keyof typeof BAR_SIZES];

function barSizeProperties(theme: Theme, { height, symbol, label }: BarSize) {
  return {
    height,
    [SYMBOL_IMAGE_SIZE_PROPERTY]: `${symbol}px`,
    [SYMBOL_LABEL_FONT_SIZE_PROPERTY]: theme.typography.pxToRem(label),
  };
}

function scrollContainerSx(theme: Theme) {
  return {
    position: "relative",
    isolation: "isolate",
    flexGrow: 1,
    alignSelf: "stretch",
    overflow: "auto",
    paddingInline: PART_INLINE_PADDING,
    borderRadius: "inherit",
    "&:focus-visible": { ...theme.focusVisible, outlineOffset: -4 },
    "@supports (container-type: scroll-state)": {
      containerType: "scroll-state",
      // Offscreen end padding would signal more words after the last one.
      paddingInline: 0,
      "& > :first-of-type": { marginInlineStart: PART_INLINE_PADDING },
      // Cover only the scrollport without taking space from the words.
      "&::before": {
        content: '""',
        position: "sticky",
        insetInlineStart: 0,
        flex: "0 0 100%",
        marginInlineEnd: "-100%",
        pointerEvents: "none",
        zIndex: 1,
        // Keep the inset keyboard focus ring above the fades.
        outline: "inherit",
        outlineOffset: "inherit",
        borderRadius: "inherit",
        backgroundImage:
          "linear-gradient(to right, var(--fade-start, transparent), transparent 12px), linear-gradient(to left, var(--fade-end, transparent), transparent 12px)",
        "@container scroll-state(scrollable: inline-start)": {
          "--fade-start": "var(--message-background)",
        },
        "@container scroll-state(scrollable: inline-end)": {
          "--fade-end": "var(--message-background)",
        },
      },
    },
  };
}

function highlightedPartFillSx(theme: Theme) {
  const blockOutset = theme.spacing(0.25);
  const inlineOutset = theme.spacing(PART_INLINE_PADDING);

  return {
    "&::after": {
      content: '""',
      position: "absolute",
      zIndex: -1,
      positionAnchor: HIGHLIGHTED_PART_ANCHOR,
      top: `calc(anchor(top) - ${blockOutset})`,
      bottom: `calc(anchor(bottom) - ${blockOutset})`,
      insetInlineStart: `calc(anchor(start) - ${inlineOutset})`,
      insetInlineEnd: `calc(anchor(end) - ${inlineOutset})`,
      borderRadius: theme.vars.shape.borderRadiusFull,
      bgcolor: "primary.main",
      outline: "2px solid transparent",
      pointerEvents: "none",
    },
  };
}

interface MessagePartItemProps {
  label: string;
  language: string | undefined;
  imageSrc?: string;
  isHighlighted: boolean;
  caretPosition: "word-end" | "next-word" | undefined;
  isImageVisible: boolean;
}

function MessagePartItem({
  label,
  language,
  imageSrc,
  isHighlighted,
  caretPosition,
  isImageVisible,
}: MessagePartItemProps) {
  return (
    <Stack
      role="listitem"
      lang={language}
      direction="row"
      sx={(theme) => ({
        py: 0.5,
        px: PART_INLINE_PADDING,
        [`& .${typographyClasses.root}`]: {
          anchorName: isHighlighted ? HIGHLIGHTED_PART_ANCHOR : "none",
          color: isHighlighted
            ? theme.vars.palette.primary.contrastText
            : undefined,
        },

        ...(caretPosition && {
          "&::after": {
            content: '""',
            alignSelf: "center",
            height: "1.2em",
            marginInlineStart: theme.spacing(
              caretPosition === "next-word" ? PART_INLINE_PADDING * 2 : 0.5,
            ),
            borderInlineStart: "2px solid currentColor",
          },
        }),
      })}
    >
      <AACSymbol
        label={label}
        imageSrc={imageSrc}
        isImageVisible={isImageVisible}
      />
    </Stack>
  );
}
