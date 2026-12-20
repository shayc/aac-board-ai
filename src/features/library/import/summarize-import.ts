import { m } from "@paraglide/messages.js";
import type { SnackbarOptions } from "@shared/snackbar/snackbar-context";
import { OBFError } from "@shayc/open-board-format";
import type { ImportOutcome } from "./board-file-import";

interface ImportSummary {
  snackbar: SnackbarOptions;
  errorsToReport: unknown[];
}

export function summarizeImport({
  importedBoardSets,
  failures,
}: ImportOutcome): ImportSummary {
  const importedCount = importedBoardSets.length;
  const failedCount = failures.length;

  if (failedCount === 0) {
    return {
      snackbar: {
        message: (t) => t(m.libraryImportedBoardSets, { count: importedCount }),
        severity: "success",
      },
      errorsToReport: [],
    };
  }

  const errors = failures.map(({ error }) => error);
  if (importedCount > 0 && failedCount > 1) {
    const total = importedCount + failedCount;

    return {
      snackbar: {
        message: (t) =>
          t(m.libraryImportPartiallyFailedBoardFiles, {
            failed: failedCount,
            total,
          }),
        severity: "error",
      },
      errorsToReport: errors,
    };
  }

  if (errors.every(isArchiveTooLarge)) {
    return {
      snackbar: {
        message: (t) =>
          t(m.libraryImportTooLargeBoardFiles, { count: failedCount }),
        severity: "error",
      },
      errorsToReport: [],
    };
  }

  return {
    snackbar: {
      message: (t) =>
        t(m.libraryImportFailedBoardFiles, { count: failedCount }),
      severity: "error",
    },
    errorsToReport: errors,
  };
}

function isArchiveTooLarge(error: unknown): boolean {
  return error instanceof OBFError && error.info.code === "archive-too-large";
}
