import ButtonGroup, { buttonGroupClasses } from "@mui/material/ButtonGroup";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { ArrowBackIcon, HomeIcon } from "@shared/ui/icons";
import { BoardControlButton } from "../board-control-button";

interface BoardNavigationProps {
  compact: boolean;
  canGoBack: boolean;
  canGoHome: boolean;
  onBack: () => void;
  onHome: () => void;
}

export function BoardNavigation({
  compact,
  canGoBack,
  canGoHome,
  onBack,
  onHome,
}: BoardNavigationProps) {
  const t = useTranslate();

  const back = (
    <BoardControlButton
      data-board-control="back"
      aria-label={t(m.navBack)}
      label={compact ? undefined : t(m.boardBack)}
      disabled={!canGoBack}
      variant={compact ? "contained" : "text"}
      onClick={onBack}
    >
      <ArrowBackIcon sx={flipForRTL} />
    </BoardControlButton>
  );
  const home = (
    <BoardControlButton
      data-board-control="home"
      aria-label={t(m.navHome)}
      label={compact ? undefined : t(m.boardHome)}
      disabled={!canGoHome}
      variant={compact ? "contained" : "text"}
      onClick={onHome}
    >
      <HomeIcon />
    </BoardControlButton>
  );
  if (!compact) {
    return (
      <>
        {back}
        {home}
      </>
    );
  }

  return (
    <ButtonGroup
      variant="contained"
      color="inherit"
      disableElevation={!canGoBack && !canGoHome}
      disableRipple
      sx={(theme) => ({
        flexShrink: 0,
        borderRadius: theme.vars.shape.borderRadiusFull,
        [`& .${buttonGroupClasses.grouped}`]: {
          px: 0,
          // Cap the width so the narrowest landscape layout can still use 48px.
          [theme.breakpoints.down("sm")]: { maxWidth: 64 },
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
      {back}
      {home}
    </ButtonGroup>
  );
}
