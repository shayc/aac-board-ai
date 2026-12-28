import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { m } from "@paraglide/messages.js";
import { useLastNonNull } from "@shared/hooks/use-last-non-null";
import { useTranslate } from "@shared/language/use-translate";
import { useId, useRef } from "react";
import { boardSetDialogActionsSx } from "./board-set-dialog-actions";

interface BoardSetDeleteDialogProps {
  boardSetName: string | null;
  onDelete: () => void;
  onClose: () => void;
}

export function BoardSetDeleteDialog({
  boardSetName,
  onDelete,
  onClose,
}: BoardSetDeleteDialogProps) {
  const t = useTranslate();
  const descriptionId = useId();
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const shownName = useLastNonNull(boardSetName);

  return (
    <Dialog
      aria-describedby={descriptionId}
      open={boardSetName !== null}
      slotProps={{
        transition: { onEnter: () => cancelButtonRef.current?.focus() },
      }}
      onClose={onClose}
    >
      <DialogTitle>{t(m.libraryDeleteConfirmTitle)}</DialogTitle>

      <DialogContent>
        <DialogContentText id={descriptionId}>
          {shownName !== null &&
            t(m.libraryDeleteIrreversible, { name: shownName })}
        </DialogContentText>
      </DialogContent>

      <DialogActions sx={boardSetDialogActionsSx}>
        <Button ref={cancelButtonRef} onClick={onClose}>
          {t(m.libraryCancel)}
        </Button>
        <Button color="error" onClick={onDelete}>
          {t(m.libraryDelete)}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
