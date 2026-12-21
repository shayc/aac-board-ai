import { AppProviders } from "@shared/providers/app-providers";
import { collectReportedErrors } from "@shared/testing/collect-reported-errors";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import { page } from "vitest/browser";
import { rootBoardPath } from "../board-paths";
import { listBoardSetRecords } from "../storage/board-set-storage";
import {
  loadFixtureFile,
  makeCorruptBoardFile,
  makeOversizedOBZ,
  resetBoardsDB,
  SAMPLE_BOARD_SET_ID,
  SAMPLE_OBF_FILE,
} from "../testing";
import { useImportBoardFiles } from "./use-import-board-files";

function ImportTrigger({ files }: { files: File[] }) {
  const { importAndOpen } = useImportBoardFiles();

  return <button onClick={() => void importAndOpen(files)}>import</button>;
}

function PickTrigger() {
  const { pickAndImport } = useImportBoardFiles();

  return (
    <>
      <button onClick={() => void pickAndImport()}>pick</button>
      <div data-testid="path">{useLocation().pathname}</div>
    </>
  );
}

// The native file picker can't open in the test runtime; this picks the files.
function stubFilePicker(...files: File[]) {
  vi.spyOn(HTMLInputElement.prototype, "showPicker").mockImplementation(
    function (this: HTMLInputElement) {
      const dataTransfer = new DataTransfer();

      for (const file of files) {
        dataTransfer.items.add(file);
      }

      this.files = dataTransfer.files;
      this.dispatchEvent(new Event("change"));
    },
  );
}

function renderImport(files: File[]) {
  return renderWithProviders(
    <MemoryRouter>
      <ImportTrigger files={files} />
    </MemoryRouter>,
  );
}

function renderTimedImport() {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });

  return renderHook(useImportBoardFiles, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AppProviders>
        <MemoryRouter>{children}</MemoryRouter>
      </AppProviders>
    ),
  });
}

describe("useImportBoardFiles", () => {
  beforeEach(async () => {
    await resetBoardsDB();
  });

  test("keeps the success message past the progress delay", async () => {
    const reportedErrors = collectReportedErrors();
    const file = await loadFixtureFile(SAMPLE_OBF_FILE);
    const { result } = await renderTimedImport();
    const status = page.getByRole("status");

    await result.current.importAndOpen([file]);

    await expect.element(status).toHaveTextContent("Board set imported");
    await vi.advanceTimersByTimeAsync(1000);
    await expect.element(status).toHaveTextContent("Board set imported");
    expect(reportedErrors).toEqual([]);
  });

  test("shows progress at 500 ms and replaces it on completion", async () => {
    const file = await loadFixtureFile(SAMPLE_OBF_FILE);
    const { result } = await renderTimedImport();
    const status = page.getByRole("status");

    // Advance time before yielding to the browser's file read.
    const pending = result.current.importAndOpen([file]);
    flushSync(() => vi.advanceTimersByTime(499));
    expect(status.query()).toBeNull();
    flushSync(() => vi.advanceTimersByTime(1));
    expect(status.element()).toHaveTextContent("Importing board file…");

    await pending;
    await expect.element(status).toHaveTextContent("Board set imported");
  });

  test("shows the result and later errors when React batches import updates", async () => {
    const file = await loadFixtureFile(SAMPLE_OBF_FILE);
    const { result, act } = await renderTimedImport();

    await act(async () => {
      const pending = result.current.importAndOpen([file]);
      vi.advanceTimersByTime(500);
      await pending;
    });

    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Board set imported");

    await act(() => result.current.importAndOpen([new File([], "notes.txt")]));
    await vi.advanceTimersByTimeAsync(500);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Only board files can be imported");
  });

  test("replaces queued progress while an earlier error is closing", async () => {
    const file = await loadFixtureFile(SAMPLE_OBF_FILE);
    const { result, act } = await renderTimedImport();
    await result.current.importAndOpen([new File([], "notes.txt")]);
    await expect.element(page.getByRole("alert")).toBeVisible();

    const pending = result.current.importAndOpen([file]);
    flushSync(() => vi.advanceTimersByTime(500));
    await act(() => pending);

    await vi.advanceTimersByTimeAsync(500);
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Board set imported");
  });

  test("confirms multiple board set imports in the plural", async () => {
    const firstFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const secondFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const screen = await renderImport([firstFile, secondFile]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Board sets imported");
  });

  test("reports one successful import for a board file and a PDF", async () => {
    const pdf = new File(["%PDF"], "manual.pdf", { type: "application/pdf" });
    const boardFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const screen = await renderImport([pdf, boardFile]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Board set imported");
  });

  test("reports an error when the only file isn't a board file", async () => {
    const pdf = new File(["%PDF"], "manual.pdf", { type: "application/pdf" });
    const screen = await renderImport([pdf]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Only board files can be imported");
  });

  test("reports an error when several files aren't board files", async () => {
    const reportedErrors = collectReportedErrors();
    const pdf = new File(["%PDF"], "manual.pdf", { type: "application/pdf" });
    const folder = new File([], "Boards");
    const screen = await renderImport([pdf, folder]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Only board files can be imported");
    expect(reportedErrors).toEqual([]);
  });

  test("shows an error and reports the cause when a single import fails", async () => {
    const reportedErrors = collectReportedErrors({ name: "OBFError" });
    const screen = await renderImport([makeCorruptBoardFile("corrupt.obf")]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(
        screen
          .getByRole("alert")
          .getByText("Couldn't import board file", { exact: true }),
      )
      .toBeVisible();
    expect(reportedErrors).toMatchObject([{ name: "OBFError" }]);
  });

  test("reports a single failure while keeping the board sets that imported", async () => {
    const reportedErrors = collectReportedErrors({ name: "OBFError" });
    const goodFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const corruptFile = makeCorruptBoardFile("corrupt.obf");
    const screen = await renderImport([goodFile, corruptFile]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(
        screen
          .getByRole("alert")
          .getByText("Couldn't import board file", { exact: true }),
      )
      .toBeVisible();
    expect(await listBoardSetRecords()).toHaveLength(1);
    expect(reportedErrors).toMatchObject([{ name: "OBFError" }]);
  });

  test("leaves skipped files out of the failures it reports", async () => {
    const reportedErrors = collectReportedErrors({ name: "OBFError" });
    const pdf = new File(["%PDF"], "manual.pdf", { type: "application/pdf" });
    const goodFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const corruptFile = makeCorruptBoardFile("corrupt.obf");
    const screen = await renderImport([pdf, goodFile, corruptFile]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(
        screen
          .getByRole("alert")
          .getByText("Couldn't import board file", { exact: true }),
      )
      .toBeVisible();
    expect(reportedErrors).toMatchObject([{ name: "OBFError" }]);
  });

  test("shows the failure count for a partial board file import", async () => {
    const reportedErrors = collectReportedErrors(
      { name: "OBFError" },
      { name: "OBFError" },
    );
    const goodFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const screen = await renderImport([
      goodFile,
      makeCorruptBoardFile("first.obf"),
      makeCorruptBoardFile("second.obf"),
    ]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Couldn't import some board files (2 of 3)");
    expect(reportedErrors).toMatchObject([
      { name: "OBFError" },
      { name: "OBFError" },
    ]);
  });

  test("shows the failed message when every file fails", async () => {
    const reportedErrors = collectReportedErrors(
      { name: "OBFError" },
      { name: "OBFError" },
    );
    const screen = await renderImport([
      makeCorruptBoardFile("first.obf"),
      makeCorruptBoardFile("second.obf"),
    ]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Couldn't import board files");
    expect(reportedErrors).toMatchObject([
      { name: "OBFError" },
      { name: "OBFError" },
    ]);
  });

  test("shows the size limit error without reporting an exception for one oversized file", async () => {
    const reportedErrors = collectReportedErrors();
    const screen = await renderImport([await makeOversizedOBZ("zip-bomb.obz")]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Board file is too large to import");
    expect(reportedErrors).toEqual([]);
  });

  test("keeps the size warning when another board file imports successfully", async () => {
    const reportedErrors = collectReportedErrors();
    const goodFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const screen = await renderImport([
      goodFile,
      await makeOversizedOBZ("zip-bomb.obz"),
    ]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Board file is too large to import");
    expect(await listBoardSetRecords()).toHaveLength(1);
    expect(reportedErrors).toEqual([]);
  });

  test("shows the too-large message when every file exceeds the decompression limit", async () => {
    const reportedErrors = collectReportedErrors();
    const screen = await renderImport([
      await makeOversizedOBZ("first.obz"),
      await makeOversizedOBZ("second.obz"),
    ]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Board files are too large to import");
    expect(reportedErrors).toEqual([]);
  });

  test("reports both oversized archives when the alert only gives the failure count", async () => {
    const reportedErrors = collectReportedErrors(
      { name: "OBFError" },
      { name: "OBFError" },
    );
    const screen = await renderImport([
      await loadFixtureFile(SAMPLE_OBF_FILE),
      await makeOversizedOBZ("first.obz"),
      await makeOversizedOBZ("second.obz"),
    ]);

    await screen.getByRole("button", { name: "import" }).click();

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Couldn't import some board files (2 of 3)");
    expect(reportedErrors).toMatchObject([
      { info: { code: "archive-too-large" } },
      { info: { code: "archive-too-large" } },
    ]);
    expect(reportedErrors[0]).not.toBe(reportedErrors[1]);
  });

  test.each([
    { hasSuccessfulImport: false, message: "Couldn't import board files" },
    {
      hasSuccessfulImport: true,
      message: "Couldn't import some board files (2 of 3)",
    },
  ])(
    "reports both causes for mixed failures with '$message'",
    async ({ hasSuccessfulImport, message }) => {
      const reportedErrors = collectReportedErrors(
        { name: "OBFError" },
        { name: "OBFError" },
      );
      const files = [
        await makeOversizedOBZ("large.obz"),
        makeCorruptBoardFile("corrupt.obf"),
      ];
      if (hasSuccessfulImport) {
        files.push(await loadFixtureFile(SAMPLE_OBF_FILE));
      }
      const screen = await renderImport(files);

      await screen.getByRole("button", { name: "import" }).click();

      await expect
        .element(screen.getByRole("alert"))
        .toHaveTextContent(message);
      expect(reportedErrors).toMatchObject([
        { info: { code: "archive-too-large" } },
        { info: { code: "not-json" } },
      ]);
    },
  );

  test("opens the board set picked from the file picker", async () => {
    stubFilePicker(await loadFixtureFile(SAMPLE_OBF_FILE));
    const screen = await renderWithProviders(
      <MemoryRouter>
        <PickTrigger />
      </MemoryRouter>,
    );

    await screen.getByRole("button", { name: "pick" }).click();

    await expect.element(screen.getByTestId("path")).toHaveTextContent(
      rootBoardPath({
        id: SAMPLE_BOARD_SET_ID,
        rootBoardId: "lots_of_stuff",
      }),
    );
  });
});
