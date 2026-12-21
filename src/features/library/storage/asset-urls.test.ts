import { assertDefined } from "@shared/testing/assert-defined";
import { collectReportedErrors } from "@shared/testing/collect-reported-errors";
import { beforeEach, describe, expect, onTestFinished, test } from "vitest";
import { addBoardSet, deleteBoardSet } from "../board-sets/board-sets-store";
import {
  makeAssetInput,
  makeBoardsDBUnreadable,
  makeBoardSetInput,
  resetBoardsDB,
} from "../testing";
import { findAssetKey, getAssetURL, readAssetURLs } from "./asset-urls";

const SET_ID = "asset-url-set";
const ASSET_PATH = "notes/hello.txt";

function seedAsset(content: string, boardSetId = SET_ID): Promise<void> {
  return addBoardSet(
    makeBoardSetInput({
      id: boardSetId,
      assets: [makeAssetInput(ASSET_PATH, content)],
    }),
  );
}

async function readAssetURL(url: string): Promise<string> {
  const response = await fetch(url);

  return response.text();
}

async function requireAssetURL(boardSetId: string): Promise<string> {
  const url = await getAssetURL(boardSetId, ASSET_PATH);
  assertDefined(url);

  return url;
}

describe("asset URLs", () => {
  beforeEach(resetBoardsDB);

  test("returns one URL per stored asset", async () => {
    await seedAsset("hello");

    const [first, concurrent] = await Promise.all([
      requireAssetURL(SET_ID),
      requireAssetURL(SET_ID),
    ]);

    expect(concurrent).toBe(first);
    expect(await requireAssetURL(SET_ID)).toBe(first);
    expect(await getAssetURL(SET_ID, `/${ASSET_PATH}`)).toBe(first);
    expect(await readAssetURL(first)).toBe("hello");
  });

  test("keeps the same path in different board sets separate", async () => {
    await seedAsset("first");
    await seedAsset("second", "other-set");

    expect(await readAssetURL(await requireAssetURL(SET_ID))).toBe("first");
    expect(await readAssetURL(await requireAssetURL("other-set"))).toBe(
      "second",
    );
  });

  test("returns nothing for a missing asset", async () => {
    await seedAsset("hello");

    await expect(getAssetURL(SET_ID, "missing.txt")).resolves.toBeUndefined();
  });

  test("revokes only the deleted board set's URLs", async () => {
    await seedAsset("deleted");
    await seedAsset("kept", "kept-set");
    const deletedURL = await requireAssetURL(SET_ID);
    const keptURL = await requireAssetURL("kept-set");

    await deleteBoardSet(SET_ID);

    await expect(fetch(deletedURL)).rejects.toThrow();
    expect(await readAssetURL(keptURL)).toBe("kept");
  });

  test("serves new content when a deleted board set ID is reused", async () => {
    await seedAsset("old");
    await requireAssetURL(SET_ID);

    await deleteBoardSet(SET_ID);
    await seedAsset("new");

    expect(await readAssetURL(await requireAssetURL(SET_ID))).toBe("new");
  });

  test("finds the stored asset behind a URL", async () => {
    await seedAsset("hello");
    const url = await requireAssetURL(SET_ID);

    expect(findAssetKey(url)).toEqual({ boardSetId: SET_ID, path: ASSET_PATH });
    expect(findAssetKey("https://example.com/hello.txt")).toBeUndefined();
  });

  test("reads the URL of each asset by its key, mapping missing ones to undefined", async () => {
    await seedAsset("hello");
    const stored = { boardSetId: SET_ID, path: ASSET_PATH };
    const missing = { boardSetId: SET_ID, path: "missing.txt" };

    const urlByKey = await readAssetURLs([stored, missing], "Failed");

    expect(urlByKey.get(stored)).toBe(await requireAssetURL(SET_ID));
    expect(urlByKey.has(missing)).toBe(true);
    expect(urlByKey.get(missing)).toBeUndefined();
  });

  test("reports every failed read as one error and still resolves", async () => {
    const reportedErrors = collectReportedErrors({ name: "AggregateError" });
    onTestFinished(await makeBoardsDBUnreadable());
    const keys = [
      { boardSetId: SET_ID, path: "first.png" },
      { boardSetId: SET_ID, path: "second.png" },
    ];

    const urlByKey = await readAssetURLs(keys, "Failed to read assets");

    expect([...urlByKey.values()]).toEqual([undefined, undefined]);
    expect(reportedErrors).toHaveLength(1);
    const [reported] = reportedErrors;
    if (!(reported instanceof AggregateError)) {
      throw new TypeError("Expected the failures as one AggregateError");
    }
    expect(reported.message).toMatch(/^Failed to read assets: /);
    expect(reported.errors).toHaveLength(2);
  });

  test("reports nothing when every read succeeds", async () => {
    const reportedErrors = collectReportedErrors();
    await seedAsset("hello");

    await readAssetURLs([{ boardSetId: SET_ID, path: ASSET_PATH }], "Failed");

    expect(reportedErrors).toEqual([]);
  });

  test("forgets the assets of a deleted board set", async () => {
    await seedAsset("deleted");
    const url = await requireAssetURL(SET_ID);

    await deleteBoardSet(SET_ID);

    expect(findAssetKey(url)).toBeUndefined();
  });
});
