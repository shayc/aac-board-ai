import { assertDefined } from "@shared/testing/assert-defined";
import { loadOBF, loadOBZ, OBFError } from "@shayc/open-board-format";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { deleteBoardSet } from "../board-sets/board-sets-store";
import { getAssetBlob, getBoardRecord } from "../storage/board-content-storage";
import { listBoardSetRecords } from "../storage/board-set-storage";
import {
  countStoredBoardContent,
  loadFixtureFile,
  makeCorruptBoardFile,
  makeOBFBoard,
  makeOversizedOBZ,
  resetBoardsDB,
  SAMPLE_BOARD_SET_ID,
  SAMPLE_OBF_FILE,
  SAMPLE_OBZ_FILE,
} from "../testing";
import {
  buildAssetInputs,
  importBoardFile,
  importEachBoardFile,
} from "./board-file-import";

describe("importBoardFile", () => {
  beforeEach(async () => {
    await resetBoardsDB();
  });

  test("stores an imported OBF file in IndexedDB", async () => {
    const fixtureFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const board = await loadOBF(fixtureFile);

    expect(await listBoardSetRecords()).toHaveLength(0);

    const importedBoardSet = await importBoardFile(fixtureFile);

    expect(importedBoardSet.importId).toMatch(/\S/);
    expect(importedBoardSet).toMatchObject({
      id: SAMPLE_BOARD_SET_ID,
      rootBoardId: board.id,
    });

    const boardSets = await listBoardSetRecords();

    expect(boardSets).toHaveLength(1);
    expect(boardSets[0]).toMatchObject({
      ...importedBoardSet,
      boardCount: 1,
      name: board.name,
      locale: board.locale,
      gridRows: board.grid.rows,
      gridColumns: board.grid.columns,
    });

    const storedBoard = await getBoardRecord({
      boardSetId: SAMPLE_BOARD_SET_ID,
      boardId: board.id,
    });
    assertDefined(storedBoard);

    expect(storedBoard.obf.name).toBe(board.name);
    expect(storedBoard.obf.buttons.length).toBe(board.buttons.length);
    expect(storedBoard.obf.grid).toEqual(board.grid);

    expect(
      (await countStoredBoardContent(SAMPLE_BOARD_SET_ID)).assetCount,
    ).toBe(0);
  });

  test("imports an OBZ file into IndexedDB", async () => {
    const fixtureFile = await loadFixtureFile(SAMPLE_OBZ_FILE);
    const archive = await loadOBZ(fixtureFile);

    const rootBoardId = archive.rootBoard.id;

    const assetEntries = Array.from(archive.resources.entries()).filter(
      ([path]) => !path.endsWith(".obf") && path !== "manifest.json",
    );

    const sampleAssetEntry = assetEntries[0];
    assertDefined(sampleAssetEntry);
    const [sampleAssetPath, sampleAssetBytes] = sampleAssetEntry;

    const importedBoardSet = await importBoardFile(fixtureFile);

    expect(importedBoardSet.importId).toMatch(/\S/);
    expect(importedBoardSet).toMatchObject({
      id: SAMPLE_BOARD_SET_ID,
      rootBoardId,
    });

    const boardSets = await listBoardSetRecords();

    expect(boardSets).toHaveLength(1);
    expect(boardSets[0]).toMatchObject({
      ...importedBoardSet,
      boardCount: archive.boards.size,
      name: archive.boards.get(rootBoardId)?.name,
    });

    const counts = await countStoredBoardContent(SAMPLE_BOARD_SET_ID);
    expect(counts.boardCount).toBe(archive.boards.size);
    expect(counts.assetCount).toBe(assetEntries.length);

    const storedRootBoard = await getBoardRecord({
      boardSetId: SAMPLE_BOARD_SET_ID,
      boardId: rootBoardId,
    });
    assertDefined(storedRootBoard);

    const boardLinks = storedRootBoard.obf.buttons.flatMap((button) =>
      button.load_board?.path
        ? [{ path: button.load_board.path, id: button.load_board.id }]
        : [],
    );

    expect(boardLinks.length).toBeGreaterThan(0);

    const pathToId = new Map(
      Object.entries(archive.manifest.paths.boards).map(([id, path]) => [
        path,
        id,
      ]),
    );

    for (const link of boardLinks) {
      const expectedChildBoardId = pathToId.get(link.path);
      assertDefined(expectedChildBoardId);

      expect(link.id).toBe(expectedChildBoardId);

      const storedChildBoard = await getBoardRecord({
        boardSetId: SAMPLE_BOARD_SET_ID,
        boardId: expectedChildBoardId,
      });
      expect(storedChildBoard).toBeDefined();
    }

    const storedAsset = await getAssetBlob(
      SAMPLE_BOARD_SET_ID,
      sampleAssetPath,
    );

    expect(storedAsset).toBeInstanceOf(Blob);
    expect(storedAsset?.size).toBe(sampleAssetBytes.byteLength);
  });

  test("detects an OBZ archive by content even when its name is not .obz", async () => {
    const obzFile = await loadFixtureFile(SAMPLE_OBZ_FILE);
    const archive = await loadOBZ(obzFile);
    const unnamedFile = new File([obzFile], "lots-of-stuff", {
      type: "application/zip",
    });

    const importedBoardSet = await importBoardFile(unnamedFile);

    expect(importedBoardSet.id).toBe(SAMPLE_BOARD_SET_ID);

    const boardSets = await listBoardSetRecords();
    expect(archive.boards.size).toBeGreaterThan(1);
    expect(boardSets[0]).toMatchObject({
      id: SAMPLE_BOARD_SET_ID,
      boardCount: archive.boards.size,
    });
  });

  test("falls back to a default board set ID when the filename is only an extension", async () => {
    const obzFile = await loadFixtureFile(SAMPLE_OBZ_FILE);
    const extensionOnlyFile = new File([obzFile], ".obz", {
      type: "application/octet-stream",
    });

    const importedBoardSet = await importBoardFile(extensionOnlyFile);

    expect(importedBoardSet.id).toBe("imported-board");
  });

  test("names the board set by its ID when neither the root board nor the file has a name", async () => {
    const board = makeOBFBoard({ id: "root", name: undefined });
    const extensionOnlyFile = new File([JSON.stringify(board)], ".obf", {
      type: "application/json",
    });

    await importBoardFile(extensionOnlyFile);

    expect((await listBoardSetRecords())[0]?.name).toBe("imported-board");
  });

  test("names the board set after its file when the root board name is blank", async () => {
    const board = makeOBFBoard({ id: "root", name: "  " });
    const boardFile = new File([JSON.stringify(board)], "core.obf", {
      type: "application/json",
    });

    await importBoardFile(boardFile);

    expect((await listBoardSetRecords())[0]?.name).toBe("core");
  });

  test("clamps the derived board set ID to 255 characters", async () => {
    const obfFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const longNamedFile = new File([obfFile], `${"x".repeat(300)}.obf`, {
      type: "application/octet-stream",
    });

    const importedBoardSet = await importBoardFile(longNamedFile);

    expect(importedBoardSet.id).toBe("x".repeat(255));
  });

  test("keeps both board sets when the same filename is imported again", async () => {
    const fixtureFile = await loadFixtureFile(SAMPLE_OBF_FILE);

    const first = await importBoardFile(fixtureFile);
    expect(first.id).toBe(SAMPLE_BOARD_SET_ID);

    const second = await importBoardFile(fixtureFile);
    expect(second.id).toBe(`${SAMPLE_BOARD_SET_ID}-2`);
    expect(second.importId).not.toBe(first.importId);

    const boardSets = await listBoardSetRecords();
    expect(new Set(boardSets.map((set) => set.id))).toEqual(
      new Set([`${SAMPLE_BOARD_SET_ID}-2`, SAMPLE_BOARD_SET_ID]),
    );
  });

  test("reusing a deleted set's ID gives the same file a new import ID", async () => {
    const file = await loadFixtureFile(SAMPLE_OBF_FILE);
    vi.spyOn(Date, "now").mockReturnValue(1000);

    const first = await importBoardFile(file);
    await deleteBoardSet(first.id);
    const second = await importBoardFile(file);

    expect(second.id).toBe(first.id);
    expect(second.importId).not.toBe(first.importId);
    expect(await listBoardSetRecords()).toMatchObject([second]);
  });

  test("preserves the existing boards and assets on a filename collision", async () => {
    const obzFile = await loadFixtureFile(SAMPLE_OBZ_FILE);
    const archive = await loadOBZ(obzFile);
    const originalFile = new File([obzFile], "board.obz");
    await importBoardFile(originalFile);

    const resourcePath = Array.from(archive.resources.keys()).find(
      (path) => !path.endsWith(".obf") && path !== "manifest.json",
    );
    assertDefined(resourcePath);

    const obfFile = await loadFixtureFile(SAMPLE_OBF_FILE);
    const collidingFile = new File([obfFile], "BOARD.obf");
    const result = await importBoardFile(collidingFile);

    expect(result.id).toBe("board-2");
    expect(
      await getBoardRecord({
        boardSetId: "board",
        boardId: archive.rootBoard.id,
      }),
    ).toBeDefined();
    expect(await getAssetBlob("board", resourcePath)).toBeInstanceOf(Blob);
    expect(await listBoardSetRecords()).toHaveLength(2);
  });

  test("rejects an OBZ whose declared uncompressed size exceeds the per-entry limit", async () => {
    const file = await makeOversizedOBZ("zip-bomb.obz");

    const error = await importBoardFile(file).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(OBFError);
    expect(error).toMatchObject({
      info: { code: "archive-too-large", limit: "maxEntrySize" },
    });

    const boardSets = await listBoardSetRecords();
    expect(boardSets).toHaveLength(0);
  });
});

describe("importEachBoardFile", () => {
  beforeEach(async () => {
    await resetBoardsDB();
  });

  test("keeps importing after a file fails and reports the failure", async () => {
    const corruptFile = makeCorruptBoardFile("corrupt.obf");
    const goodFile = await loadFixtureFile(SAMPLE_OBF_FILE);

    const { importedBoardSets, failures } = await importEachBoardFile([
      corruptFile,
      goodFile,
    ]);

    expect(importedBoardSets.map((boardSet) => boardSet.id)).toEqual([
      SAMPLE_BOARD_SET_ID,
    ]);
    expect(failures.map((failure) => failure.fileName)).toEqual([
      "corrupt.obf",
    ]);
    expect(await listBoardSetRecords()).toHaveLength(1);
  });
});

describe("buildAssetInputs", () => {
  test("excludes OBF and manifest entries regardless of case", () => {
    const resources = new Map([
      ["HOME.OBF", new Uint8Array()],
      ["Manifest.json", new Uint8Array()],
      ["images/cat.png", new Uint8Array([1, 2, 3])],
    ]);

    const assets = buildAssetInputs(resources);

    expect(assets.map((asset) => asset.path)).toEqual(["images/cat.png"]);
  });

  test("types each asset by its extension so SVG symbols can render", () => {
    const resources = new Map([
      ["images/cat.svg", new Uint8Array([1])],
      ["sounds/meow.mp3", new Uint8Array([2])],
      ["data/notes.unknown", new Uint8Array([3])],
    ]);

    const assets = buildAssetInputs(resources);

    expect(assets.map((asset) => asset.type)).toEqual([
      "image/svg+xml",
      "audio/mpeg",
      "application/octet-stream",
    ]);
  });
});
