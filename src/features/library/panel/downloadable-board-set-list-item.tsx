import Box from "@mui/material/Box";
import CircularProgress, {
  circularProgressClasses,
} from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import ListItem from "@mui/material/ListItem";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useUILocale } from "@shared/language/language-store";
import { type Translate, useTranslate } from "@shared/language/use-translate";
import { useEndSide } from "@shared/theme/rtl";
import { drawerRowSx } from "@shared/ui/drawer-layout";
import { DownloadIcon, GridOnIcon, StopFilledIcon } from "@shared/ui/icons";
import { assertNever } from "@shared/utils/assert-never";
import { useId } from "react";
import type { DownloadPhase } from "../catalog/board-set-downloads";
import { useBoardSetDownload } from "../catalog/use-board-set-download";
import type { DownloadProgress } from "../import/import-from-url";

const PROGRESS_RING_SIZE = 24;
const BYTES_PER_MEGABYTE = 1_000_000;

interface DownloadableBoardSetListItemProps {
  name: string;
  url: string;
}

export function DownloadableBoardSetListItem({
  name,
  url,
}: DownloadableBoardSetListItemProps) {
  const t = useTranslate();
  const uiLocale = useUILocale();
  const statusId = useId();
  const { phase, download, cancel } = useBoardSetDownload({ name, url });

  const status = phase && describeDownloadPhase(phase, t, uiLocale);

  return (
    <ListItem
      disablePadding
      sx={[drawerRowSx, { paddingInlineStart: 2, gap: 1.5 }]}
    >
      <GridOnIcon color="action" />
      <Typography
        component="bdi"
        color="text.secondary"
        sx={{ flex: 1, overflowWrap: "anywhere" }}
      >
        {name}
      </Typography>
      <DownloadButton
        statusId={status ? statusId : undefined}
        name={name}
        phase={phase}
        onDownload={() => void download()}
        onCancel={cancel}
      />
      {status && (
        <span id={statusId} hidden>
          {status}
        </span>
      )}
    </ListItem>
  );
}

interface DownloadButtonProps {
  statusId: string | undefined;
  name: string;
  phase: DownloadPhase | undefined;
  onDownload: () => void;
  onCancel: () => void;
}

function DownloadButton({
  statusId,
  name,
  phase,
  onDownload,
  onCancel,
}: DownloadButtonProps) {
  const t = useTranslate();
  const endSide = useEndSide();

  const isImporting = phase?.kind === "importing";
  const isCancellable = phase !== undefined && !isImporting;
  const label = isCancellable
    ? t(m.libraryCancelDownloadBoardSet, { name })
    : t(m.libraryDownloadBoardSet, { name });
  const handleClick = isCancellable ? onCancel : onDownload;

  return (
    <Tooltip title={t(tooltipMessage(phase))} placement={endSide}>
      <IconButton
        aria-label={label}
        aria-describedby={statusId}
        aria-disabled={isImporting}
        size="large"
        sx={{ marginInlineEnd: 0.25 }}
        onClick={isImporting ? undefined : handleClick}
      >
        <DownloadButtonIcon phase={phase} />
      </IconButton>
    </Tooltip>
  );
}

interface DownloadButtonIconProps {
  phase: DownloadPhase | undefined;
}

function DownloadButtonIcon({ phase }: DownloadButtonIconProps) {
  if (!phase) {
    return <DownloadIcon />;
  }

  const isImporting = phase.kind === "importing";

  return (
    <Box sx={{ position: "relative", display: "inline-flex" }}>
      <CircularProgress
        aria-hidden
        color="inherit"
        size={PROGRESS_RING_SIZE}
        enableTrackSlot
        {...ringProgress(phase)}
        sx={{
          [`& .${circularProgressClasses.circle}`]: { transition: "none" },
        }}
      />

      {!isImporting && (
        <StopFilledIcon
          sx={{ position: "absolute", inset: 0, margin: "auto", fontSize: 14 }}
        />
      )}
    </Box>
  );
}

function tooltipMessage(phase: DownloadPhase | undefined) {
  if (!phase) {
    return m.libraryDownload;
  }

  if (phase.kind === "importing") {
    return m.libraryImportingStatus;
  }

  return m.libraryCancelDownload;
}

type RingProgress =
  | { variant: "determinate"; value: number }
  | { variant: "indeterminate" };

function ringProgress(phase: DownloadPhase): RingProgress {
  if (phase.kind === "connecting") {
    return { variant: "determinate", value: 0 };
  }

  if (phase.kind === "importing") {
    return { variant: "determinate", value: 100 };
  }

  if (phase.total === undefined) {
    return { variant: "indeterminate" };
  }

  return {
    variant: "determinate",
    value: Math.min(100, (phase.loaded / phase.total) * 100),
  };
}

function describeDownloadPhase(
  phase: DownloadPhase,
  t: Translate,
  locale: string,
): string {
  switch (phase.kind) {
    case "connecting":
      return t(m.libraryDownloadingStatus);
    case "downloading":
      return describeDownloadProgress(phase, t, locale);
    case "importing":
      return t(m.libraryImportingStatus);
    default:
      return assertNever(phase);
  }
}

function describeDownloadProgress(
  { loaded, total }: DownloadProgress,
  t: Translate,
  locale: string,
): string {
  if (total === undefined) {
    return t(m.libraryDownloadingStatus);
  }

  const megabytes = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  });
  const megabytesWithUnit = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "megabyte",
    maximumFractionDigits: 1,
  });

  return t(m.libraryDownloadProgress, {
    loaded: megabytes.format(loaded / BYTES_PER_MEGABYTE),
    total: megabytesWithUnit.format(total / BYTES_PER_MEGABYTE),
  });
}
