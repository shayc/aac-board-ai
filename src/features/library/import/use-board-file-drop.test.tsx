import { collectReportedErrors } from "@shared/testing/collect-reported-errors";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { rootBoardPath } from "../board-paths";
import { listBoardSetRecords } from "../storage/board-set-storage";
import {
  loadFixtureFile,
  makeCorruptBoardFile,
  resetBoardsDB,
  SAMPLE_BOARD_SET_ID,
  SAMPLE_OBF_FILE,
} from "../testing";
import { useBoardFileDrop } from "./use-board-file-drop";

function DropHarness() {
  const { isDraggingFiles, rootProps } = useBoardFileDrop();

  return (
    <>
      <div data-testid="zone" {...rootProps}>
        {isDraggingFiles ? "active" : "idle"}
      </div>
      <div data-testid="path">{useLocation().pathname}</div>
    </>
  );
}

async function renderDropZone() {
  const screen = await renderWithProviders(
    <MemoryRouter>
      <DropHarness />
    </MemoryRouter>,
  );

  return { screen, zone: screen.getByTestId("zone").element() };
}

function dataTransferWithFiles(...files: File[]): DataTransfer {
  const dataTransfer = new DataTransfer();

  for (const file of files) {
    dataTransfer.items.add(file);
  }

  return dataTransfer;
}

function fireDrag(
  target: Element,
  type: "dragenter" | "dragover" | "dragleave" | "drop",
  dataTransfer: DataTransfer,
  relatedTarget: EventTarget | null = null,
): boolean {
  return target.dispatchEvent(
    new DragEvent(type, {
      bubbles: true,
      cancelable: true,
      dataTransfer,
      relatedTarget,
    }),
  );
}

describe("useBoardFileDrop", () => {
  beforeEach(async () => {
    await resetBoardsDB();
  });

  test("marks a file drag active on entry and idle on drop", async () => {
    const { zone } = await renderDropZone();
    const dataTransfer = dataTransferWithFiles(new File([""], "notes.txt"));

    fireDrag(zone, "dragenter", dataTransfer);
    await expect.element(zone).toHaveTextContent("active");

    fireDrag(zone, "drop", dataTransfer);
    await expect.element(zone).toHaveTextContent("idle");
  });

  test("ignores drags that carry no files", async () => {
    const { zone } = await renderDropZone();
    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/plain", "hello");

    fireDrag(zone, "dragenter", dataTransfer);

    await expect.element(zone).toHaveTextContent("idle");
  });

  test("keeps the file drag active until the last nested dragleave", async () => {
    const { zone } = await renderDropZone();
    const dataTransfer = dataTransferWithFiles(new File([""], "notes.txt"));
    const insideApp = zone;

    fireDrag(zone, "dragenter", dataTransfer);
    fireDrag(zone, "dragenter", dataTransfer);
    await expect.element(zone).toHaveTextContent("active");

    fireDrag(zone, "dragleave", dataTransfer, insideApp);
    await expect.element(zone).toHaveTextContent("active");

    fireDrag(zone, "dragleave", dataTransfer, insideApp);
    await expect.element(zone).toHaveTextContent("idle");
  });

  test("resets file drag state when the pointer leaves the window", async () => {
    const { zone } = await renderDropZone();
    const dataTransfer = dataTransferWithFiles(new File([""], "notes.txt"));
    const leftWindow = null;

    fireDrag(zone, "dragenter", dataTransfer);
    fireDrag(zone, "dragenter", dataTransfer);
    await expect.element(zone).toHaveTextContent("active");

    fireDrag(zone, "dragleave", dataTransfer, leftWindow);
    await expect.element(zone).toHaveTextContent("idle");
  });

  test("accepts dragged files so the browser allows dropping them", async () => {
    const { zone } = await renderDropZone();
    const dataTransfer = dataTransferWithFiles(new File([""], "notes.txt"));

    const isDefaultAllowed = fireDrag(zone, "dragover", dataTransfer);

    expect(isDefaultAllowed).toBe(false);
  });

  test("leaves drops that carry no files to the browser", async () => {
    const { zone } = await renderDropZone();
    const dataTransfer = new DataTransfer();
    dataTransfer.setData("text/plain", "hello");

    const isDefaultAllowed = fireDrag(zone, "drop", dataTransfer);

    expect(isDefaultAllowed).toBe(true);
  });

  test("reports a dropped file that isn't a board file", async () => {
    const { zone, screen } = await renderDropZone();
    const pdf = new File(["%PDF"], "manual.pdf", { type: "application/pdf" });

    fireDrag(zone, "drop", dataTransferWithFiles(pdf));

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Only board files can be imported");
  });

  test("imports a dropped board file and opens it", async () => {
    const { zone, screen } = await renderDropZone();
    const boardFile = await loadFixtureFile(SAMPLE_OBF_FILE);

    fireDrag(zone, "drop", dataTransferWithFiles(boardFile));

    await vi.waitFor(async () => {
      const boardSets = await listBoardSetRecords();
      expect(boardSets).toHaveLength(1);
      expect(boardSets[0]?.id).toBe(SAMPLE_BOARD_SET_ID);
    });

    await expect.element(screen.getByTestId("path")).toHaveTextContent(
      rootBoardPath({
        id: SAMPLE_BOARD_SET_ID,
        rootBoardId: "lots_of_stuff",
      }),
    );
  });

  test("opens the board set that imported when another dropped file fails", async () => {
    const reportedErrors = collectReportedErrors({ name: "OBFError" });
    const { zone, screen } = await renderDropZone();
    const boardFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const corruptFile = makeCorruptBoardFile("corrupt.obf");

    fireDrag(zone, "drop", dataTransferWithFiles(boardFile, corruptFile));

    await expect
      .element(
        screen
          .getByRole("alert")
          .getByText("Couldn't import board file", { exact: true }),
      )
      .toBeVisible();
    await expect.element(screen.getByTestId("path")).toHaveTextContent(
      rootBoardPath({
        id: SAMPLE_BOARD_SET_ID,
        rootBoardId: "lots_of_stuff",
      }),
    );
    expect(reportedErrors).toMatchObject([{ name: "OBFError" }]);
  });
});
