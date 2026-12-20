import Backdrop from "@mui/material/Backdrop";
import Grow from "@mui/material/Grow";
import Paper from "@mui/material/Paper";
import type { Theme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { isolateLTR } from "@shared/language/bidi-isolate";
import { useTranslate } from "@shared/language/use-translate";
import { LibraryAddIcon } from "@shared/ui/icons";
import { OBF_EXTENSION, OBZ_EXTENSION } from "./board-file-formats";

const SHORT_VIEWPORT = "@media (max-height: 300px)";

interface BoardFileDropOverlayProps {
  open: boolean;
}

export function BoardFileDropOverlay({ open }: BoardFileDropOverlayProps) {
  const t = useTranslate();

  return (
    <Backdrop
      aria-hidden
      open={open}
      sx={(theme) => ({
        // Drops also work over dialogs rendered outside the app shell.
        zIndex: theme.zIndex.modal + 1,
        backgroundColor: theme.alpha(
          theme.vars.palette.background.default,
          0.7,
        ),
        backdropFilter: "blur(2px)",
        pointerEvents: "none",
        px: 4,
        "&::before": {
          content: '""',
          position: "absolute",
          inset: { xs: "10px", sm: "16px" },
          border: `2px dashed ${theme.vars.palette.primary.main}`,
          borderRadius: overlayRadius(theme),
        },
      })}
    >
      <Grow in={open}>
        <Paper
          elevation={4}
          sx={(theme) => ({
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 0.75,
            maxWidth: 480,
            minWidth: 0,
            px: { xs: 2, sm: 5 },
            py: { xs: 3, sm: 4 },
            borderRadius: overlayRadius(theme),
            textAlign: "center",
            textWrap: "balance",
            overflowWrap: "anywhere",
            [SHORT_VIEWPORT]: { py: 1 },
          })}
        >
          <LibraryAddIcon
            color="primary"
            sx={{ fontSize: 48, mb: 1, [SHORT_VIEWPORT]: { display: "none" } }}
          />
          <Typography
            component="p"
            variant="h6"
            sx={(theme) => ({
              fontSize: { sm: theme.typography.h5.fontSize },
              lineHeight: 1.3,
            })}
          >
            {t(m.libraryDropToImport)}
          </Typography>
          <Typography sx={{ color: "text.secondary" }}>
            {t(m.libraryDropFileTypes, {
              obz: isolateLTR(OBZ_EXTENSION),
              obf: isolateLTR(OBF_EXTENSION),
            })}
          </Typography>
        </Paper>
      </Grow>
    </Backdrop>
  );
}

function overlayRadius(theme: Theme) {
  return { xs: "24px", sm: theme.vars.shape.borderRadiusLg };
}
