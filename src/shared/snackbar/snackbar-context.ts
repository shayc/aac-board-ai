import type { Translate } from "@shared/language/use-translate";
import { createContext } from "react";

export type SnackbarSeverity = "success" | "error" | "info" | "warning";

export interface SnackbarOptions {
  message: (t: Translate) => string;
  severity?: SnackbarSeverity;
  durationMs?: number;
  /** Replaces an open or queued message for the same operation. */
  operationId?: symbol;
}

export interface SnackbarContextValue {
  showSnackbar: (options: SnackbarOptions) => void;
}

export const SnackbarContext = createContext<SnackbarContextValue | null>(null);
