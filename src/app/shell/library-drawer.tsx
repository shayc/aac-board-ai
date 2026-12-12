import { BoardSetLibrary } from "@features/library";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { AppDrawer } from "./app-drawer";

interface LibraryDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function LibraryDrawer({ open, onClose }: LibraryDrawerProps) {
  const t = useTranslate();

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
