import ButtonGroup, { buttonGroupClasses } from "@mui/material/ButtonGroup";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { ArrowBackIcon, HomeIcon } from "@shared/ui/icons";
import {
  BoardControlButton,
  type BoardControlShape,
} from "../board-control-button";
import { CONTROL_ICON_SIZE_PROPERTY } from "../board-control-sizes";

interface BoardNavigationProps {
  shape: BoardControlShape;
  canGoBack: boolean;
  canGoHome: boolean;
  onBack: () => void;
  onHome: () => void;
}

export function BoardNavigation({
  shape,
  canGoBack,
  canGoHome,
  onBack,
  onHome,
}: BoardNavigationProps) {
  const t = useTranslate();

  return (
    <ButtonGroup
      variant="contained"
      color="inherit"
      disableElevation={!canGoBack && !canGoHome}
      disableRipple
      sx={(theme) => ({
        [CONTROL_ICON_SIZE_PROPERTY]: shape === "pill" ? "30px" : "32px",
        flexShrink: 0,
        borderRadius: theme.vars.shape.borderRadiusFull,
        [`& .${buttonGroupClasses.grouped}`]: {
          px: 0,
          // Cap the width so the narrowest landscape layout can still use 48px.
          ...(shape === "pill"
            ? { width: 72 }
            : { [theme.breakpoints.down("sm")]: { maxWidth: 64 } }),
        },
        [`&& .${buttonGroupClasses.firstButton}`]: {
          border: 0,
          "&::after": {
            content: '""',
            position: "absolute",
            insetInlineEnd: 0,
            height: "50%",
            borderInlineEnd: "1px solid",
            borderColor: "action.disabled",
          },
        },
      })}
    >
      <BoardControlButton
        aria-label={t(m.navBack)}
        disabled={!canGoBack}
        shape={shape}
        onClick={onBack}
      >
        <ArrowBackIcon sx={flipForRTL} />
      </BoardControlButton>

      <BoardControlButton
        aria-label={t(m.navHome)}
        disabled={!canGoHome}
        shape={shape}
        onClick={onHome}
      >
        <HomeIcon />
      </BoardControlButton>
    </ButtonGroup>
  );
}
