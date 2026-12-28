import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useCommunicationLanguage } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { useSnackbar } from "@shared/snackbar/use-snackbar";
import { ErrorState } from "@shared/ui/error-state";
import { LibraryAddIcon } from "@shared/ui/icons";
import { LoadingState } from "@shared/ui/loading-state";
import { useId, useState } from "react";
import { useNavigate } from "react-router";
import { useActiveBoardSetId } from "../board-paths";
import { boardSetInLanguage } from "../board-sets/board-in-language";
import { deleteBoardSet, useBoardSets } from "../board-sets/board-sets-store";
import { listDownloadableBoardSets } from "../catalog/board-set-catalog";
import { exportBoardSet } from "../export/board-set-export";
import { useImportBoardFiles } from "../import/use-import-board-files";
import type { BoardSetRecord } from "../storage/board-set-storage";
import { BoardSetDeleteDialog } from "./board-set-delete-dialog";
import { BoardSetInfoDialog } from "./board-set-info-dialog";
import { BoardSetList } from "./board-set-list";

export function BoardSetLibrary() {
  const t = useTranslate();
  const headingId = useId();
  const activeBoardSetId = useActiveBoardSetId();
  const { language } = useCommunicationLanguage();
  const { boardSets: storedBoardSets, isLoading, error } = useBoardSets();
  const { pickAndImport } = useImportBoardFiles();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();

  const [deleteTarget, setDeleteTarget] = useState<BoardSetRecord | null>(null);
  const [infoTarget, setInfoTarget] = useState<BoardSetRecord | null>(null);

  const boardSets = storedBoardSets.map((boardSet) =>
    boardSetInLanguage(boardSet, language),
  );
  const downloadableBoardSets = listDownloadableBoardSets(boardSets);

  async function handleDelete() {
    if (!deleteTarget) {
      return;
    }

    const { id } = deleteTarget;
    setDeleteTarget(null);

    try {
      await deleteBoardSet(id);
    } catch (error) {
      reportError(error);
      showSnackbar({
        message: (t) => t(m.libraryDeleteFailed),
        severity: "error",
      });

      return;
    }

    if (id === activeBoardSetId) {
      void navigate("/", { replace: true });
    }
  }

  async function handleExport(boardSet: BoardSetRecord) {
    try {
      await exportBoardSet(boardSet);
    } catch (error) {
      reportError(error);
      showSnackbar({
        message: (t) => t(m.libraryExportFailed),
        severity: "error",
      });
    }
  }

  if (isLoading) {
    return (
      <Box sx={{ height: "100%", px: 2 }}>
        <LoadingState message={t(m.libraryLoading)} />
      </Box>
    );
  }

  if (error && boardSets.length === 0) {
    return (
      <Box sx={{ height: "100%", px: 2 }}>
        <ErrorState icon={null} title={t(m.libraryLoadFailed)} />
      </Box>
    );
  }

  return (
    <>
      <Box component="nav" aria-labelledby={headingId} sx={{ px: 3, pb: 2 }}>
        <Stack
          direction="row"
          sx={{
            mb: 0.5,
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            columnGap: 1,
            overflowWrap: "anywhere",
          }}
        >
          <Typography
            variant="subtitle2"
            component="h3"
            id={headingId}
            sx={{ color: "text.secondary", fontWeight: 600 }}
          >
            {t(m.libraryBoardSets)}
          </Typography>
          <Button
            startIcon={<LibraryAddIcon />}
            onClick={() => void pickAndImport()}
            sx={{
              minHeight: 48,
              py: 0.5,
              px: 1.25,
              marginInlineEnd: -1.25,
              fontWeight: 500,
              borderRadius: "16px",
            }}
          >
            {t(m.libraryImportBoardFiles)}
          </Button>
        </Stack>

        <BoardSetList
          boardSets={boardSets}
          downloadableBoardSets={downloadableBoardSets}
          activeBoardSetId={activeBoardSetId}
          onShowInfo={setInfoTarget}
          onExport={(boardSet) => void handleExport(boardSet)}
          onRequestDelete={setDeleteTarget}
        />
      </Box>
      <BoardSetInfoDialog
        boardSet={infoTarget}
        onClose={() => setInfoTarget(null)}
      />

      <BoardSetDeleteDialog
        boardSetName={deleteTarget?.name ?? null}
        onDelete={() => void handleDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
}
