import { isCovered } from "@shared/ui/dom-guards";
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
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
  method: ScanMethod;
  intervalMs: number;
}

export function SwitchScanner({
  scopeRef,
  method,
  intervalMs,
}: SwitchScannerProps) {
  const [position, setPosition] = useState<ScanPosition<HTMLElement> | null>(
    null,
  );
  // Count full automatic passes from the group where the user resumed.
  const passStart = useRef<HTMLElement | undefined>(undefined);

  function restartAtGroup(scope: HTMLElement, container?: HTMLElement) {
    const next = startScan(listScanGroups(scope, container));
    passStart.current = next?.container;
    setPosition(next);
  }

  function performAction(action: ScanAction) {
    const scope = scopeRef.current;
    if (!scope) {
      return;
    }

    if (isCovered(scope)) {
      setPosition(null);

      return;
    }

    if (!position) {
      restartAtGroup(scope);
      return;
    }

    const groups = listScanGroups(scope, passStart.current);
    if (action === "advance") {
      setPosition(advanceScan(groups, position, MAX_PASSES[method]));

      return;
    }

    const outcome = selectScan(groups, position);
    if (outcome.kind === "moved") {
      setPosition(outcome.position);

      return;
    }

    // Commit activation before reading the newly enabled scan targets.
    flushSync(() => outcome.target.click());
    restartAtGroup(scope, position.container);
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
