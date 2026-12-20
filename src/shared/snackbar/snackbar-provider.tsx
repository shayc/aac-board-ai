import Alert, { alertClasses } from "@mui/material/Alert";
import Portal from "@mui/material/Portal";
import Snackbar, { type SnackbarCloseReason } from "@mui/material/Snackbar";
import type { Theme } from "@mui/material/styles";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { safeAreaGutter } from "@shared/theme/safe-area";
import { assertNever } from "@shared/utils/assert-never";
import { type ReactNode, type SyntheticEvent, useReducer, useRef } from "react";
import {
  SnackbarContext,
  type SnackbarContextValue,
  type SnackbarOptions,
  type SnackbarSeverity,
} from "./snackbar-context";

const DEFAULT_SEVERITY: SnackbarSeverity = "info";
const DEFAULT_DURATION_MS = 4000;

interface QueuedSnackbar extends SnackbarOptions {
  key: number;
}

interface SnackbarState {
  queue: readonly QueuedSnackbar[];
  current: QueuedSnackbar | undefined;
  open: boolean;
}

type SnackbarAction =
  | { type: "show"; snackbar: QueuedSnackbar }
  | { type: "close" }
  | { type: "exited" };

const INITIAL_STATE: SnackbarState = {
  queue: [],
  current: undefined,
  open: false,
};

interface SnackbarProviderProps {
  children: ReactNode;
}

export function SnackbarProvider({ children }: SnackbarProviderProps) {
  const t = useTranslate();
  const [state, dispatch] = useReducer(snackbarReducer, INITIAL_STATE);
  const nextKeyRef = useRef(0);

  function showSnackbar(options: SnackbarOptions) {
    const snackbar: QueuedSnackbar = {
      ...options,
      key: nextKeyRef.current++,
    };

    dispatch({ type: "show", snackbar });
  }

  function handleClose(
    _event?: SyntheticEvent | Event | null,
    reason?: SnackbarCloseReason,
  ) {
    if (reason === "clickaway") {
      return;
    }

    dispatch({ type: "close" });
  }

  function handleExited() {
    dispatch({ type: "exited" });
  }

  const contextValue: SnackbarContextValue = {
    showSnackbar,
  };

  const severity = state.current?.severity ?? DEFAULT_SEVERITY;
  const message =
    typeof state.current?.message === "function"
      ? state.current.message(t)
      : state.current?.message;
  const autoHideDurationMs =
    state.current?.durationMs ?? defaultDurationMs(severity);

  return (
    <SnackbarContext value={contextValue}>
      {children}

      {/* An open modal drawer marks the app root aria-hidden, which would keep
          screen readers from announcing a snackbar rendered inside it. */}
      <Portal>
        <Snackbar
          key={state.current?.key}
          open={state.open}
          onClose={handleClose}
          autoHideDuration={autoHideDurationMs}
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
          slotProps={{ transition: { onExited: handleExited } }}
          sx={snackbarSx}
        >
          <Alert
            role={isUrgent(severity) ? "alert" : "status"}
            closeText={t(m.close)}
            severity={severity}
            onClose={handleClose}
            sx={(theme) => alertSx(theme, severity)}
          >
            {message}
          </Alert>
        </Snackbar>
      </Portal>
    </SnackbarContext>
  );
}

function snackbarReducer(
  state: SnackbarState,
  action: SnackbarAction,
): SnackbarState {
  switch (action.type) {
    case "show": {
      if (!state.current) {
        return { ...state, current: action.snackbar, open: true };
      }

      const { queueKey } = action.snackbar;
      // React can batch both messages before the first one mounts. A snackbar
      // that mounts closed never fires onExited to advance the queue.
      if (state.open && queueKey && state.current.queueKey === queueKey) {
        return { ...state, current: action.snackbar };
      }

      const queue = queueKey
        ? state.queue.filter((item) => item.queueKey !== queueKey)
        : state.queue;

      return {
        ...state,
        queue: [...queue, action.snackbar],
        open: false,
      };
    }

    case "close":
      return { ...state, open: false };

    case "exited": {
      if (state.queue.length > 0) {
        return {
          current: state.queue[0],
          queue: state.queue.slice(1),
          open: true,
        };
      }

      return { ...state, current: undefined };
    }

    default:
      return assertNever(action);
  }
}

function defaultDurationMs(severity: SnackbarSeverity): number | null {
  return isUrgent(severity) ? null : DEFAULT_DURATION_MS;
}

function isUrgent(severity: SnackbarSeverity) {
  return severity === "error" || severity === "warning";
}

function snackbarSx(theme: Theme) {
  return {
    [theme.breakpoints.down("sm")]: {
      right: safeAreaGutter(theme.spacing(1), "right"),
      left: safeAreaGutter(theme.spacing(1), "left"),
    },
  };
}

function alertSx(theme: Theme, severity: SnackbarSeverity) {
  return {
    width: "100%",
    color: theme.vars.palette.SnackbarContent.color,
    backgroundColor: theme.vars.palette.SnackbarContent.bg,
    boxShadow: theme.vars.shadows[6],
    // The snackbar surface inverts the color scheme, so its icon takes the
    // other scheme's severity color to keep contrast.
    [`& .${alertClasses.icon}`]: {
      color: theme.colorSchemes.dark?.palette[severity].main,
      ...theme.applyStyles("dark", {
        color: theme.colorSchemes.light?.palette[severity].main,
      }),
    },
  };
}
