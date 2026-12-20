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
  phase: "pending" | "open" | "closed";
}

type SnackbarAction =
  | { type: "show"; snackbar: QueuedSnackbar }
  | { type: "enter" }
  | { type: "close" }
  | { type: "exited" };

const INITIAL_STATE: SnackbarState = {
  queue: [],
  current: undefined,
  phase: "closed",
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

  function handleEnter() {
    dispatch({ type: "enter" });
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
          open={state.phase !== "closed"}
          onClose={handleClose}
          autoHideDuration={autoHideDurationMs}
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
          slotProps={{
            transition: { onEnter: handleEnter, onExited: handleExited },
          }}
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
      const { operationId } = action.snackbar;
      const replacesCurrent =
        operationId !== undefined &&
        operationId === state.current?.operationId &&
        state.phase !== "closed";
      if (!state.current || replacesCurrent) {
        return { ...state, current: action.snackbar, phase: "pending" };
      }

      const queue = operationId
        ? state.queue.filter((item) => item.operationId !== operationId)
        : state.queue;

      return closeCurrent({ ...state, queue: [...queue, action.snackbar] });
    }

    case "enter":
      return { ...state, phase: "open" };

    case "close":
      return closeCurrent(state);

    case "exited": {
      const [current, ...queue] = state.queue;
      if (!current) {
        return INITIAL_STATE;
      }

      return { current, queue, phase: "pending" };
    }

    default:
      return assertNever(action);
  }
}

function closeCurrent(state: SnackbarState): SnackbarState {
  // React can batch a close with a show before MUI calls onEnter.
  // A snackbar that mounts closed never fires onExited to advance the queue.
  return state.phase === "open" ? { ...state, phase: "closed" } : state;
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
