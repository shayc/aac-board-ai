import { beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import {
  getBoardSetRecord,
  insertBoardSetRecords,
} from "../storage/board-set-storage";
import {
  makeBoardSetInput,
  makeOBFBoard,
  resetBoardsDB,
  seedBoardSets,
} from "../testing";
import {
  addBoardSet,
  saveBoardSetTranslations,
  useBoardSets,
} from "./board-sets-store";

function openSyncChannel() {
  const channel = new BroadcastChannel("board-sets-sync");
  onTestFinished(() => channel.close());

  return channel;
}

function listenForSync(): Promise<void> {
  const channel = openSyncChannel();
  const { promise, resolve } = Promise.withResolvers<void>();
  channel.addEventListener("message", () => resolve(), { once: true });

  return promise;
}

beforeEach(async () => {
  await resetBoardsDB();
});

describe("useBoardSets", () => {
  test("shows a board set when another tab announces its import", async () => {
    const channel = openSyncChannel();
    const { result } = await renderHook(useBoardSets);
    await insertBoardSetRecords(makeBoardSetInput({ id: "food" }));
    expect(result.current.boardSets).toEqual([]);

    channel.postMessage(undefined);

    await expect
      .poll(() => result.current.boardSets)
      .toMatchObject([{ id: "food" }]);
  });
});

describe("addBoardSet", () => {
  test("requests persistent storage only after saving a board set", async () => {
    const persist = vi
      .spyOn(navigator.storage, "persist")
      .mockResolvedValue(true);

    await expect(
      addBoardSet(makeBoardSetInput({ rootBoardId: "missing" })),
    ).rejects.toThrow("Root board not found");

    expect(persist).not.toHaveBeenCalled();

    await addBoardSet(makeBoardSetInput());

    expect(persist).toHaveBeenCalledOnce();
  });

  test("stores a board set without asking to persist outside a secure context", async () => {
    vi.spyOn(window, "isSecureContext", "get").mockReturnValue(false);
    const persist = vi.spyOn(navigator.storage, "persist");

    await addBoardSet(makeBoardSetInput({ id: "insecure" }));

    expect(persist).not.toHaveBeenCalled();
    expect(await getBoardSetRecord("insecure")).toBeDefined();
  });
});

describe("saveBoardSetTranslations", () => {
  test("tells other tabs to refresh their board sets", async () => {
    await seedBoardSets([
      {
        id: "food",
        name: "Food",
        rootBoardId: "home",
        boards: [makeOBFBoard({ id: "home", name: "Home" })],
      },
    ]);
    const sync = listenForSync();

    await saveBoardSetTranslations("food", "es", {
      name: "Comida",
      translationsByBoardId: new Map([["home", new Map([["Home", "Inicio"]])]]),
    });

    await expect(sync).resolves.toBeUndefined();
  });
});
