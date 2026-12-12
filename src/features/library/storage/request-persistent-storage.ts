export function requestPersistentStorage(): void {
  if (!window.isSecureContext) {
    return;
  }

  // Not awaited: Firefox settles only once the user answers its prompt.
  // Restricted contexts can throw synchronously or reject; persistence is optional.
  try {
    void navigator.storage.persist().catch(() => undefined);
  } catch {}
}
