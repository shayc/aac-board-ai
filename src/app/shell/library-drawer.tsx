import { BoardSetLibrary, retryBoardSetsLoad } from "@features/library";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { useEffect } from "react";
import { AppDrawer } from "./app-drawer";

interface LibraryDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function LibraryDrawer({ open, onClose }: LibraryDrawerProps) {
  const t = useTranslate();

  useEffect(() => {
    if (open) {
      retryBoardSetsLoad();
    }
  }, [open]);

  return (
    <AppDrawer
      title={t(m.libraryTitle)}
      closeLabel={t(m.libraryClose)}
      errorTitle={t(m.libraryLoadFailed)}
      errorBoundaryName="library-drawer"
      open={open}
      onClose={onClose}
      anchor="left"
    >
      <BoardSetLibrary />
    </AppDrawer>
  );
}
