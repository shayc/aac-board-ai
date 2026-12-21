import ButtonGroup, { buttonGroupClasses } from "@mui/material/ButtonGroup";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { ArrowBackIcon, HomeIcon } from "@shared/ui/icons";
import {
  BoardControlButton,
  type BoardControlShape,
} from "../board-control-button";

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
      disableRipple
      sx={(theme) => ({
        flexShrink: 0,
        borderRadius: theme.vars.shape.borderRadiusFull,
        [`& .${buttonGroupClasses.grouped}`]: {
          px: 0,
          width: shape === "pill" ? 64 : undefined,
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
