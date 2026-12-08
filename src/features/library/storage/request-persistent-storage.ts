export function requestPersistentStorage(): void {
  if (
    !window.isSecureContext ||
    !("storage" in navigator) ||
    !("persist" in navigator.storage)
  ) {
    return;
  }

  // Not awaited: Firefox settles only once the user answers its prompt.
  void navigator.storage.persist().catch(() => undefined);
}
