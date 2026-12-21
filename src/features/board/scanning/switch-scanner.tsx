import { isCovered } from "@shared/ui/dom-guards";
import { type RefObject, useEffect, useEffectEvent, useState } from "react";
import {
  advanceScan,
  type ScanPosition,
  selectScan,
  startScan,
} from "./scan-sequence";
import { highlightScanTarget, listScanGroups } from "./scan-targets";
import type { ScanMethod } from "./scanning-preferences-store";
import { useSwitchKeys } from "./use-switch-keys";

type ScanAction = "advance" | "select";

const SWITCH_KEY_ACTIONS: Record<
  ScanMethod,
  ReadonlyMap<string, ScanAction>
> = {
  auto: new Map([
    [" ", "select"],
    ["Enter", "select"],
  ]),
  step: new Map([
    [" ", "advance"],
    ["Enter", "select"],
  ]),
};

const MAX_PASSES: Record<ScanMethod, number> = {
  auto: 2,
  step: Infinity,
};

interface SwitchScannerProps {
  scopeRef: RefObject<HTMLElement | null>;
  isNavigating: boolean;
  method: ScanMethod;
  intervalMs: number;
}

export function SwitchScanner({
  scopeRef,
  isNavigating,
  method,
  intervalMs,
}: SwitchScannerProps) {
  const [savedPosition, setSavedPosition] =
    useState<ScanPosition<HTMLElement> | null>(null);
  // Back can be the only control in its group and is locked while its board loads.
  const position = isNavigating ? null : savedPosition;

  function performAction(action: ScanAction) {
    const scope = scopeRef.current;
    if (!scope || isNavigating) {
      return;
    }

    if (isCovered(scope)) {
      setSavedPosition(null);

      return;
    }

    const groups = listScanGroups(scope);
    if (action === "advance") {
      setSavedPosition(advanceScan(groups, position, MAX_PASSES[method]));

      return;
    }

    const outcome = selectScan(groups, position);
    setSavedPosition(outcome.position);
    if (outcome.kind === "activated") {
      outcome.target.click();
    }
  }

  useSwitchKeys(scopeRef, SWITCH_KEY_ACTIONS[method], performAction);

  const handleInterval = useEffectEvent(() => performAction("advance"));

  useEffect(() => {
    if (method !== "auto" || !position) {
      return;
    }

    const timeoutId = setTimeout(handleInterval, intervalMs);

    return () => clearTimeout(timeoutId);
  }, [method, position, intervalMs]);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope || !position) {
      return;
    }

    return highlightScanTarget(scope, position, () => {
      setSavedPosition(startScan(listScanGroups(scope), position.container));
    });
  }, [scopeRef, position]);

  return null;
}
