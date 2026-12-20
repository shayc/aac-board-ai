import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  makeBoardsDBUnreadable,
  makeBoardSetRecord,
  resetBoardsDB,
} from "../testing";
import { closeBoardsDB, getBoardsDB } from "./boards-db";

beforeEach(async () => {
  await resetBoardsDB();
});

afterEach(closeBoardsDB);

describe("getBoardsDB", () => {
  test("reuses one connection across calls", async () => {
    const [first, second] = await Promise.all([getBoardsDB(), getBoardsDB()]);

    expect(first).toBe(second);
  });

  test("reopens a fresh, usable connection after closeBoardsDB", async () => {
    const first = await getBoardsDB();
    await closeBoardsDB();

    const second = await getBoardsDB();
    expect(second).not.toBe(first);

    const boardSet = makeBoardSetRecord();
    await second.add("boardSets", boardSet);
    expect(await second.get("boardSets", boardSet.id)).toEqual(boardSet);
  });

  test("clears a failed open attempt and connects once storage recovers", async () => {
    const restoreDB = await makeBoardsDBUnreadable();

    await expect(getBoardsDB()).rejects.toMatchObject({ name: "VersionError" });

    await restoreDB();

    const db = await getBoardsDB();
    expect(await db.getAll("boardSets")).toEqual([]);
  });
});
