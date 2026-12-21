import { isCovered } from "@shared/ui/dom-guards";
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  advanceScan,
  type ScanPosition,
  selectScan,
  startScan,
} from "./scan-sequence";
import {
  highlightScanTarget,
  isScanTargetAvailable,
  listScanGroups,
  scrollScanTargetIntoView,
} from "./scan-targets";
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
  // Count full automatic passes from the group where the user resumed.
  const passStart = useRef<HTMLElement | undefined>(undefined);
  // Back can be the only control in its group and is locked while its board loads.
  const position = isNavigating ? null : savedPosition;

  function restartAtGroup(scope: HTMLElement, container?: HTMLElement) {
    const next = startScan(listScanGroups(scope, container));
    passStart.current = next?.container;
    setSavedPosition(next);
  }

  function performAction(action: ScanAction) {
    const scope = scopeRef.current;
    if (!scope || isNavigating) {
      return;
    }

    if (isCovered(scope)) {
      setSavedPosition(null);

      return;
    }

    if (!position) {
      restartAtGroup(scope);
      return;
    }

    const groups = listScanGroups(scope, passStart.current);
    if (action === "advance") {
      setSavedPosition(advanceScan(groups, position, MAX_PASSES[method]));

      return;
    }

    const outcome = selectScan(groups, position);
    if (outcome.kind === "moved") {
      setSavedPosition(outcome.position);

      return;
    }

    passStart.current = position.container;
    setSavedPosition({
      level: "groups",
      container: position.container,
      completedPasses: 0,
    });
    outcome.target.click();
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

    const target =
      position.level === "items" ? position.item : position.container;
    if (!isScanTargetAvailable(target)) {
      restartAtGroup(scope, position.container);
      return;
    }

    const removeHighlight = highlightScanTarget(target, position.level);
    scrollScanTargetIntoView(target);

    // Returning home can disable every control in a group without removing it.
    const observer = new MutationObserver(() => {
      if (!isScanTargetAvailable(target)) {
        restartAtGroup(scope, position.container);
      }
    });
    observer.observe(scope, {
      childList: true,
      subtree: true,
      attributeFilter: ["disabled", "aria-disabled"],
    });

    return () => {
      observer.disconnect();
      removeHighlight();
    };
  }, [scopeRef, position]);

  return null;
}
