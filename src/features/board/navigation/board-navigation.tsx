import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { ArrowBackIcon, HomeIcon } from "@shared/ui/icons";
import { BoardControlButton } from "../board-control-button";

interface BoardNavigationProps {
  homeFirst?: boolean;
  canGoBack: boolean;
  canGoHome: boolean;
  onBack: () => void;
  onHome: () => void;
}

export function BoardNavigation({
  homeFirst,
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
      label={t(m.boardBack)}
      disabled={!canGoBack}
      onClick={onBack}
    >
      <ArrowBackIcon sx={flipForRTL} />
    </BoardControlButton>
  );
  const home = (
    <BoardControlButton
      data-board-control="home"
      aria-label={t(m.navHome)}
      label={t(m.boardHome)}
      disabled={!canGoHome}
      onClick={onHome}
    >
      <HomeIcon />
    </BoardControlButton>
  );
  return (
    <>
      {homeFirst ? home : back}
      {homeFirst ? back : home}
    </>
  );
}
