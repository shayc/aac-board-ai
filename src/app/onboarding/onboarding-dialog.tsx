import { areSuggestionsSupported } from "@features/board";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import type SvgIcon from "@mui/material/SvgIcon";
import useMediaQuery from "@mui/material/useMediaQuery";
import { m } from "@paraglide/messages.js";
import { locales } from "@paraglide/runtime";
import { useTranslate } from "@shared/language/use-translate";
import { shortLandscape } from "@shared/theme/short-landscape";
import {
  LockIcon,
  RecordVoiceOverIcon,
  StarShineIcon,
  TranslateIcon,
} from "@shared/ui/icons";
import { AppIcon } from "./app-icon";

const NARROW_LIST =
  "@media (max-width: 360px), (max-width: 620px) and (max-height: 380px)";
const SCROLL_END_PADDING = "8px";

const INTRODUCTION_SX = {
  display: "grid",
  justifyItems: "center",
  pb: SCROLL_END_PADDING,
};

const TITLE_SX = {
  maxWidth: "20rem",
  mx: "auto",
  p: 0,
  fontWeight: "fontWeightBold",
  lineHeight: 1.2,
  letterSpacing: "-0.5px",
  textAlign: "center",
  textWrap: "balance",
};

const HIGHLIGHTS_SX = {
  width: "100%",
  maxWidth: "17.75rem",
  display: "flex",
  flexDirection: "column",
  lineHeight: "1.5rem",
};

interface OnboardingDialogProps {
  open: boolean;
  onClose: () => void;
}

interface HighlightItemProps {
  Icon: typeof SvgIcon;
  title: string;
  description: string;
}

export function OnboardingDialog({ open, onClose }: OnboardingDialogProps) {
  const t = useTranslate();
  const isNarrowScreen = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const isShortLandscape = useMediaQuery(shortLandscape);

  const isFullScreen = isNarrowScreen || isShortLandscape;
  const supportsSuggestions = areSuggestionsSupported();
  const layout = isShortLandscape
    ? shortLandscapeLayout(supportsSuggestions)
    : stackedLayout(isFullScreen, supportsSuggestions);

  const suggestionsOrLanguageHighlight = supportsSuggestions ? (
    <HighlightItem
      Icon={StarShineIcon}
      title={t(m.onboardingSuggestionsTitle)}
      description={t(m.onboardingSuggestionsDescription)}
    />
  ) : (
    <HighlightItem
      Icon={TranslateIcon}
      title={t(m.onboardingLanguageTitle)}
      description={t(m.onboardingLanguageDescription, {
        count: locales.length,
      })}
    />
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={isFullScreen}
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: {
          sx: {
            overflowWrap: "anywhere",
            ...(!isFullScreen && { m: 2, maxHeight: "calc(100% - 32px)" }),
          },
        },
      }}
    >
      <DialogContent
        ref={enableKeyboardScrolling}
        sx={{ flex: "0 1 auto", my: "auto", p: 0 }}
      >
        <Box sx={[INTRODUCTION_SX, layout.introduction]}>
          <Box>
            <AppIcon />
            <DialogTitle variant="h4" sx={[TITLE_SX, layout.title]}>
              {t(m.onboardingTitle)}
            </DialogTitle>
          </Box>

          <List disablePadding sx={[HIGHLIGHTS_SX, layout.highlights]}>
            <HighlightItem
              Icon={RecordVoiceOverIcon}
              title={t(m.onboardingTapToSpeakTitle)}
              description={t(m.onboardingTapToSpeakDescription)}
            />
            {suggestionsOrLanguageHighlight}
            <HighlightItem
              Icon={LockIcon}
              title={t(m.onboardingFreePrivateTitle)}
              description={t(m.onboardingFreePrivateDescription)}
            />
          </List>
        </Box>
      </DialogContent>

      <DialogActions sx={layout.actions}>
        <Button
          fullWidth
          variant="contained"
          size="large"
          sx={(theme) => ({
            fontSize: theme.typography.body1.fontSize,
            fontWeight: "fontWeightBold",
            ...theme.applyStyles("dark", { color: "#10252c" }),
          })}
          onClick={onClose}
        >
          {t(m.onboardingContinue)}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function shortLandscapeLayout(supportsSuggestions: boolean) {
  const frame = {
    maxWidth: "md",
    mx: "auto",
    px: "clamp(24px, 9vw - 27px, 48px)",
  };
  const padding = "clamp(10px, 8dvh - 0.875rem, 20px)";

  return {
    introduction: {
      ...frame,
      pt: padding,
      alignItems: "center",
      gap: "clamp(20px, 14vw - 60px, 60px)",
      "@media (min-width: 540px)": {
        gridTemplateColumns:
          "minmax(0, 1fr) clamp(min(17.5rem, 56%), 50%, 21.5rem)",
        justifyItems: "stretch",
      },
    },
    title: { mt: 2, fontSize: "clamp(1.875rem, 4.8vw, 2.125rem)" },
    highlights: {
      gap: "clamp(10px, 10dvh - 1.375rem, 18px)",
      ...(supportsSuggestions && {
        lineHeight: "clamp(1.25rem, 10dvh - 12px, 1.5rem)",
      }),
    },
    actions: {
      ...frame,
      width: "100%",
      pt: `calc(${padding} - ${SCROLL_END_PADDING})`,
      pb: padding,
    },
  };
}

function stackedLayout(isFullScreen: boolean, supportsSuggestions: boolean) {
  const gutters = { px: 3, "@media (max-width: 360px)": { px: 2.5 } };
  const baseHeightRem = isFullScreen ? 35.5 : 37.5;
  const expansionRangePx = isFullScreen ? 100 : 70;

  // Budget two extra lines for suggestions. Longer translations can still scroll.
  const compactHeightRem = baseHeightRem + (supportsSuggestions ? 3 : 0);
  const spacingStep = `clamp(-0.5px, (100dvh - ${compactHeightRem}rem) / ${expansionRangePx}, 1px)`;

  // All gaps grow together and can shrink half a step below compact on short screens.
  function space(compact: number, roomy: number) {
    return `calc(${compact}px + ${roomy - compact} * ${spacingStep})`;
  }

  return {
    introduction: { ...gutters, pt: space(24, 44), gap: space(24, 42) },
    title: { mt: space(12, 16) },
    highlights: { gap: space(14, 20) },
    actions: { ...gutters, pt: space(16, 32), pb: space(20, 32) },
  };
}

// Avoid an extra tab stop when the content fits, even after a resize or text change.
function enableKeyboardScrolling(container: HTMLDivElement) {
  const observer = new ResizeObserver(() => {
    if (container.scrollHeight > container.clientHeight) {
      container.tabIndex = 0;
    } else {
      container.removeAttribute("tabindex");
    }
  });
  observer.observe(container);
  for (const child of container.children) {
    observer.observe(child);
  }
  return () => observer.disconnect();
}

function HighlightItem({ Icon, title, description }: HighlightItemProps) {
  return (
    <ListItem
      disablePadding
      alignItems="flex-start"
      sx={{ gap: 2, [NARROW_LIST]: { gap: 1.5 } }}
    >
      <Icon
        color="primary"
        sx={{ fontSize: 36, mt: 0.75, mx: 0.25, [NARROW_LIST]: { mx: 0 } }}
      />
      <Box sx={{ flex: "1 1 auto", minWidth: 0 }}>
        <Box
          component="span"
          sx={{
            display: "block",
            fontWeight: "fontWeightBold",
            fontSize: "1.0625rem",
            letterSpacing: "-0.12px",
          }}
        >
          {title}
        </Box>
        <Box
          component="p"
          sx={(theme) => ({
            m: 0,
            color: "#595b5e",
            ...theme.applyStyles("dark", { color: "#caced4" }),
          })}
        >
          {description}
        </Box>
      </Box>
    </ListItem>
  );
}
