import { useEffect } from "react";

/**
 * Keeps the screen on while the calling component is mounted, so a device
 * left on the table during a conversation does not dim and lock. An installed
 * app before iOS 18.4 is granted a lock it does not honor.
 */
export function useScreenWakeLock(): void {
  useEffect(keepScreenAwake, []);
}

function keepScreenAwake(): (() => void) | undefined {
  if (!("wakeLock" in navigator)) {
    return;
  }

  let heldLock: WakeLockSentinel | undefined;
  let isStopped = false;

  function isHoldingLock(): boolean {
    return heldLock !== undefined && !heldLock.released;
  }

  async function requestLock() {
    if (isHoldingLock()) {
      return;
    }

    // Refused, on low battery for example: the device's auto-lock applies.
    const lock = await navigator.wakeLock
      .request("screen")
      .catch(() => undefined);
    if (lock === undefined) {
      return;
    }

    // Release the extra lock if another request won while this one waited.
    if (isStopped || isHoldingLock()) {
      void lock.release().catch(() => undefined);

      return;
    }

    heldLock = lock;
  }

  // The browser drops the lock when the page hides and never restores it.
  function handleVisibilityChange() {
    if (document.visibilityState === "visible") {
      void requestLock();
    }
  }

  void requestLock();
  document.addEventListener("visibilitychange", handleVisibilityChange);

  return () => {
    isStopped = true;
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    void heldLock?.release().catch(() => undefined);
  };
}
