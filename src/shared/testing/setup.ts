import { reloadPersistedStores } from "@shared/stores/persisted-store";
import { afterEach, beforeEach, vi } from "vitest";

// Keep tests independent of the browser's installed AI models.
const BUILT_IN_AI_NAMESPACES = ["Proofreader", "Rewriter", "Translator"];

function resetEnvironment() {
  localStorage.clear();
  sessionStorage.clear();
  document.documentElement.className = "";
}

beforeEach(() => {
  for (const namespace of BUILT_IN_AI_NAMESPACES) {
    vi.stubGlobal(namespace, undefined);
  }

  resetEnvironment();
  // Module-scoped stores survive localStorage.clear().
  reloadPersistedStores();
});

afterEach(resetEnvironment);
