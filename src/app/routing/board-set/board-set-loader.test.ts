import {
  makeOBFBoard,
  resetBoardsDB,
  seedBoardSets,
} from "@features/library/testing";
import { beforeEach, describe, expect, test } from "vitest";
import { routeArgs } from "../testing/route-args";
import { boardSetLoader } from "./board-set-loader";

function callLoader(boardSetId: string | undefined) {
  return boardSetLoader(
    routeArgs("http://localhost/", { params: { boardSetId } }),
  );
}

describe("boardSetLoader", () => {
  beforeEach(async () => {
    await resetBoardsDB();
  });

  test("throws 404 when the board set ID is missing", async () => {
    await expect(callLoader(undefined)).rejects.toMatchObject({
      init: { status: 404 },
    });
  });

  test("returns a summary of each board in the board set", async () => {
    await seedBoardSets([
      {
        id: "set-1",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({ id: "home", name: "Home" }),
          makeOBFBoard({ id: "food", name: "Food" }),
        ],
      },
    ]);

    const { boards } = await callLoader("set-1");

    const names = boards.map(({ name }) => name);
    expect(new Set(names)).toEqual(new Set(["Food", "Home"]));
  });

  test("returns the board set's root board ID", async () => {
    await seedBoardSets([{ id: "set-1", rootBoardId: "home" }]);

    const { rootBoardId } = await callLoader("set-1");

    expect(rootBoardId).toBe("home");
  });

  test("returns no root ID or boards for an unstored board set", async () => {
    const { rootBoardId, boards } = await callLoader("missing");

    expect(rootBoardId).toBeUndefined();
    expect(boards).toEqual([]);
  });
});
