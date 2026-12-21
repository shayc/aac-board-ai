import Dialog from "@mui/material/Dialog";
import { m } from "@paraglide/messages.js";
import { setCommunicationLanguage } from "@shared/language/language-store";
import { AppProviders } from "@shared/providers/app-providers";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { setTestViewport } from "@shared/testing/viewport";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import { page } from "vitest/browser";
import type { SnackbarOptions } from "./snackbar-context";
import { useSnackbar } from "./use-snackbar";

const LONG_DURATION_MS = 60_000;

function ShowButtons({
  snackbars,
}: {
  snackbars: Record<string, SnackbarOptions>;
}) {
  const { showSnackbar } = useSnackbar();

  return (
    <div style={{ position: "fixed", bottom: 0 }}>
      {Object.entries(snackbars).map(([name, options]) => (
        <button key={name} onClick={() => showSnackbar(options)}>
          {name}
        </button>
      ))}
      <button onClick={() => setCommunicationLanguage("he")}>
        switch-to-hebrew
      </button>
      <button>outside</button>
    </div>
  );
}

function renderSnackbars(snackbars: Record<string, SnackbarOptions>) {
  return renderWithProviders(<ShowButtons snackbars={snackbars} />);
}

async function renderSnackbarActions() {
  const { result, act } = await renderHook(useSnackbar, {
    wrapper: AppProviders,
  });

  return { showSnackbar: result.current.showSnackbar, act };
}

describe("SnackbarProvider", () => {
  test("axe checks pass for visible snackbar", async () => {
    const screen = await renderSnackbars({
      "show-saved": { message: () => "Saved" },
    });

    await screen.getByRole("button", { name: "show-saved" }).click();
    await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");

    await vi.waitFor(() => {
      const alert = screen.getByRole("status").element();
      expect(getComputedStyle(alert).opacity).toBe("1");
    });

    await expectNoA11yViolations(document.body);
  });

  test("replaces the current message with a new one after its exit transition", async () => {
    const screen = await renderSnackbars({
      "show-first": { message: () => "first", durationMs: LONG_DURATION_MS },
      "show-second": { message: () => "second", durationMs: LONG_DURATION_MS },
    });

    await screen.getByRole("button", { name: "show-first" }).click();
    await expect.element(screen.getByRole("status")).toHaveTextContent("first");

    await screen.getByRole("button", { name: "show-second" }).click();

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("second");
  });

  test("shows batched messages in order and accepts later alerts", async () => {
    const { showSnackbar, act } = await renderSnackbarActions();
    const alert = page.getByRole("alert");

    await act(() => {
      showSnackbar({ message: () => "Import failed", severity: "error" });
      showSnackbar({ message: () => "Saved" });
    });

    expect(alert.element()).toHaveTextContent("Import failed");
    await page.getByRole("button", { name: "Close" }).click();
    await expect.element(page.getByRole("status")).toHaveTextContent("Saved");

    await act(() => {
      showSnackbar({ message: () => "Export failed", severity: "error" });
    });
    await expect.element(alert).toHaveTextContent("Export failed");
  });

  test("keeps the result when Escape and completion are batched", async () => {
    const { showSnackbar, act } = await renderSnackbarActions();
    const operationId = Symbol("save");
    const status = page.getByRole("status");

    await act(() => {
      showSnackbar({ message: () => "Saving", operationId });
    });
    expect(status.element()).toHaveTextContent("Saving");

    await act(() => {
      showSnackbar({ message: () => "Saved", operationId });
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(status.element()).toHaveTextContent("Saved");
  });

  test("ignores clickaway so the message stays visible", async () => {
    const screen = await renderSnackbars({
      "show-sticky": { message: () => "sticky", durationMs: LONG_DURATION_MS },
    });

    await screen.getByRole("button", { name: "show-sticky" }).click();
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("sticky");

    await screen.getByRole("button", { name: "outside" }).click();

    // Observe past the exit transition to catch a delayed clickaway dismissal.
    await expect(
      expect
        .element(screen.getByRole("status"), { timeout: 500 })
        .not.toBeInTheDocument(),
    ).rejects.toThrow();

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("sticky");
  });

  test("exposes errors as alerts and successes as status messages", async () => {
    const screen = await renderSnackbars({
      "show-error": { message: () => "failed", severity: "error" },
      "show-success": {
        message: () => "done",
        severity: "success",
        durationMs: LONG_DURATION_MS,
      },
    });

    await screen.getByRole("button", { name: "show-error" }).click();
    await expect.element(screen.getByRole("alert")).toHaveTextContent("failed");

    await screen.getByRole("button", { name: "show-success" }).click();
    await expect.element(screen.getByRole("status")).toHaveTextContent("done");
  });

  test.each([
    { screen: "a phone", width: 375, height: 667 },
    { screen: "a small phone on its side", width: 568, height: 320 },
    { screen: "a phone on its side", width: 844, height: 390 },
    { screen: "a desktop", width: 1024, height: 667 },
  ])(
    "keeps the error above the screen midpoint on $screen",
    async ({ width, height }) => {
      await setTestViewport(width, height);
      const screen = await renderSnackbars({
        "show-error": { message: () => "failed", severity: "error" },
      });

      await screen.getByRole("button", { name: "show-error" }).click();
      const alert = screen.getByRole("alert");
      await expect.element(alert).toBeVisible();

      const alertBounds = alert.element().getBoundingClientRect();
      expect(alertBounds.bottom).toBeLessThan(window.innerHeight / 2);
    },
  );

  describe("default duration", () => {
    const PAST_DEFAULT_DURATION_MS = 10_000;

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.clearAllTimers();
      vi.useRealTimers();
    });

    test("hides an informational message on its own", async () => {
      const screen = await renderSnackbars({
        "show-saved": { message: () => "Saved" },
      });

      await screen.getByRole("button", { name: "show-saved" }).click();
      await expect
        .element(screen.getByRole("status"))
        .toHaveTextContent("Saved");

      await vi.advanceTimersByTimeAsync(PAST_DEFAULT_DURATION_MS);

      await expect.element(screen.getByRole("status")).not.toBeInTheDocument();
    });

    test("keeps an error visible until it is closed", async () => {
      const screen = await renderSnackbars({
        "show-error": { message: () => "failed", severity: "error" },
      });

      await screen.getByRole("button", { name: "show-error" }).click();
      await expect
        .element(screen.getByRole("alert"))
        .toHaveTextContent("failed");

      await vi.advanceTimersByTimeAsync(PAST_DEFAULT_DURATION_MS);

      await expect.element(screen.getByRole("alert")).toBeVisible();

      await screen.getByRole("button", { name: "Close" }).click();
      await vi.advanceTimersByTimeAsync(PAST_DEFAULT_DURATION_MS);

      await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
    });
  });

  test("exposes the error alert while a dialog is open", async () => {
    const screen = await renderWithProviders(
      <Dialog open>
        <ShowButtons
          snackbars={{
            "show-error": { message: () => "failed", severity: "error" },
          }}
        />
      </Dialog>,
    );

    await screen.getByRole("button", { name: "show-error" }).click();

    await expect.element(screen.getByRole("alert")).toHaveTextContent("failed");
  });

  test("updates the visible message and Close label when the locale changes", async () => {
    const screen = await renderSnackbars({
      "show-imported": {
        message: (t) => t(m.libraryImportedBoardSets, { count: 1 }),
        durationMs: LONG_DURATION_MS,
      },
    });

    await screen.getByRole("button", { name: "show-imported" }).click();
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Board set imported");
    await expect
      .element(screen.getByRole("button", { name: "Close" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "switch-to-hebrew" }).click();
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("ערכת הלוחות יובאה בהצלחה");
    await expect
      .element(screen.getByRole("button", { name: "סגירה" }))
      .toBeVisible();
  });
});
