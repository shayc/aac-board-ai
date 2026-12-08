import { useExternalStore } from "@shared/stores/external-store";
import { createPersistedStore } from "@shared/stores/persisted-store";
import { parseBoolean } from "@shared/utils/parse-boolean";

const onboardingStore = createPersistedStore<boolean>(
  "has-seen-onboarding",
  (raw) => parseBoolean(raw, false),
);

interface UseOnboardingReturn {
  shouldShow: boolean;
  dismiss: () => void;
}

export function useOnboarding(): UseOnboardingReturn {
  const hasSeen = useExternalStore(onboardingStore);

  return {
    shouldShow: !hasSeen,
    dismiss: dismissOnboarding,
  };
}

export function dismissOnboarding(): void {
  onboardingStore.setState(true);
}
