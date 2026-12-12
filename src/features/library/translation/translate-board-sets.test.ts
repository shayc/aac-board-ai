import { stubTranslator } from "@shared/testing/stub-built-in-ai";
import { beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import { useBoardSets } from "../board-sets/board-sets-store";
import { getBoardRecord } from "../storage/board-content-storage";
import {
  getBoardSetRecord,
  listBoardSetRecords,
} from "../storage/board-set-storage";
import {
  makeBoardsDBUnreadable,
  makeOBFBoard,
  resetBoardsDB,
  seedBoardSets,
} from "../testing";
import { translateBoardSets } from "./translate-board-sets";

function seedFoodSet() {
  return seedBoardSets([
    {
      id: "food",
      name: "Food",
      rootBoardId: "home",
      boards: [
        makeOBFBoard({
          id: "home",
          name: "Home",
          buttons: [{ id: "eat", label: "eat", vocalization: "eat now" }],
        }),
        makeOBFBoard({
          id: "fruit",
          name: "Fruit",
          buttons: [{ id: "apple", label: "apple" }],
        }),
      ],
    },
  ]);
}

async function runTranslation(
  language: string,
  signal = new AbortController().signal,
) {
  const onTranslating = vi.fn<() => void>();
  const onBoardsTranslated = vi.fn<(boardSetId: string) => void>();
  await translateBoardSets(await listBoardSetRecords(), language, {
    signal,
    onTranslating,
    onBoardsTranslated,
  });

  return { onTranslating, onBoardsTranslated };
}

async function readStrings(boardSetId: string, boardId: string) {
  return (await getBoardRecord({ boardSetId, boardId }))?.obf.strings;
}

describe("translateBoardSets", () => {
  beforeEach(async () => {
    await resetBoardsDB();
  });

  test("saves translations for every board and the board set name, then reports the board set", async () => {
    await seedFoodSet();
    const { create } = stubTranslator((input) => `[es] ${input}`);

    const { onTranslating, onBoardsTranslated } = await runTranslation("es");

    expect(await readStrings("food", "home")).toEqual({
      es: { Home: "[es] Home", eat: "[es] eat", "eat now": "[es] eat now" },
    });
    expect(await readStrings("food", "fruit")).toEqual({
      es: { Fruit: "[es] Fruit", apple: "[es] apple" },
    });
    expect((await getBoardSetRecord("food"))?.translatedNames).toEqual({
      es: "[es] Food",
    });
    expect(onTranslating).toHaveBeenCalledOnce();
    expect(onBoardsTranslated.mock.calls).toEqual([["food"]]);
    expect(create).toHaveBeenCalledOnce();
    expect(create.mock.calls.at(0)?.at(0)).toMatchObject({
      sourceLanguage: "en",
      targetLanguage: "es",
    });
  });

  test("refreshes the board-set library with the translated name", async () => {
    await seedFoodSet();
    stubTranslator((input) => `[es] ${input}`);
    const { result, rerender } = await renderHook(() => useBoardSets());

    await runTranslation("es");
    await rerender();

    const [boardSet] = result.current.boardSets;
    expect(boardSet?.translatedNames).toEqual({ es: "[es] Food" });
  });

  test("translates each board from its own language", async () => {
    await seedBoardSets([
      {
        id: "mixed",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({ id: "home", name: "Home" }),
          makeOBFBoard({ id: "maison", name: "Maison", locale: "fr-FR" }),
        ],
      },
    ]);
    const { create } = stubTranslator((input) => `[es] ${input}`);

    await runTranslation("es");

    const sourceLanguages = create.mock.calls.map(
      (call) => call.at(0)?.sourceLanguage,
    );
    expect(new Set(sourceLanguages)).toEqual(new Set(["en", "fr"]));
    expect(await readStrings("mixed", "maison")).toEqual({
      es: { Maison: "[es] Maison" },
    });
  });

  test("translates a board whose language differs from its board set's", async () => {
    await seedBoardSets([
      {
        id: "mixed",
        name: "Home",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({ id: "home", name: "Home" }),
          makeOBFBoard({ id: "maison", name: "Maison", locale: "fr-FR" }),
        ],
      },
    ]);
    const { create } = stubTranslator((input) => `[en] ${input}`);

    await runTranslation("en");

    expect(create.mock.calls.map((call) => call.at(0))).toEqual([
      expect.objectContaining({ sourceLanguage: "fr", targetLanguage: "en" }),
    ]);
    expect(await readStrings("mixed", "maison")).toEqual({
      en: { Maison: "[en] Maison" },
    });
    expect(await readStrings("mixed", "home")).toBeUndefined();
    expect((await getBoardSetRecord("mixed"))?.translatedNames).toEqual({
      en: "Home",
    });
  });

  test("keeps a board's own translations and translates only the boards missing the language", async () => {
    await seedBoardSets([
      {
        id: "food",
        name: "Food",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({
            id: "home",
            name: "Home",
            strings: { "es-ES": { Home: "Inicio" } },
          }),
          makeOBFBoard({ id: "fruit", name: "Fruit" }),
        ],
      },
    ]);
    const { translate } = stubTranslator((input) => `[es] ${input}`);

    await runTranslation("es");

    const inputs = translate.mock.calls.map((call) => call.at(0));
    expect(new Set(inputs)).toEqual(new Set(["Food", "Fruit"]));
    expect(await readStrings("food", "home")).toEqual({
      "es-ES": { Home: "Inicio" },
    });
  });

  test("skips board sets already in the language without creating a Translator", async () => {
    await seedFoodSet();
    await seedBoardSets([
      {
        id: "comida",
        rootBoardId: "home",
        boards: [makeOBFBoard({ id: "home", locale: "es" })],
      },
    ]);
    stubTranslator((input) => `[es] ${input}`);
    await runTranslation("es");
    const { create } = stubTranslator();

    const { onTranslating, onBoardsTranslated } = await runTranslation("es");

    expect(create).not.toHaveBeenCalled();
    expect(onTranslating).not.toHaveBeenCalled();
    expect(onBoardsTranslated).not.toHaveBeenCalled();
  });

  test("leaves a board set that fails in its source language, warns without board text, and translates the rest", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await seedFoodSet();
    await seedBoardSets([{ id: "zoo", name: "Zoo", rootBoardId: "home" }]);
    stubTranslator((input) =>
      input === "Food"
        ? Promise.reject(
            new DOMException('Could not translate "Food"', "UnknownError"),
          )
        : `[es] ${input}`,
    );

    const { onBoardsTranslated } = await runTranslation("es");

    expect((await getBoardSetRecord("food"))?.translatedNames).toBeUndefined();
    expect(await readStrings("food", "home")).toBeUndefined();
    expect((await getBoardSetRecord("zoo"))?.translatedNames).toEqual({
      es: "[es] Zoo",
    });
    expect(onBoardsTranslated).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith("Board translation failed", {
      sourceLanguages: ["en"],
      targetLanguage: "es",
      errorName: "UnknownError",
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Food");
  });

  test("rejects when storage fails instead of leaving the board set as if no model were available", async () => {
    await seedFoodSet();
    const boardSets = await listBoardSetRecords();
    stubTranslator((input) => `[es] ${input}`);
    onTestFinished(await makeBoardsDBUnreadable());

    await expect(
      translateBoardSets(boardSets, "es", {
        signal: new AbortController().signal,
        onTranslating: vi.fn<() => void>(),
        onBoardsTranslated: vi.fn<(boardSetId: string) => void>(),
      }),
    ).rejects.toThrow();
  });

  test("saves nothing when aborted mid-translation", async () => {
    await seedFoodSet();
    const controller = new AbortController();
    stubTranslator(() => {
      controller.abort();

      return Promise.reject(controller.signal.reason);
    });

    const { onBoardsTranslated } = await runTranslation(
      "es",
      controller.signal,
    );

    expect((await getBoardSetRecord("food"))?.translatedNames).toBeUndefined();
    expect(await readStrings("food", "home")).toBeUndefined();
    expect(onBoardsTranslated).not.toHaveBeenCalled();
  });

  test("leaves a board set untranslated without warning when its language has no translation model", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await seedFoodSet();
    const { availability, translate } = stubTranslator();
    availability.mockResolvedValue("unavailable");

    const { onTranslating, onBoardsTranslated } = await runTranslation("es");

    expect(translate).not.toHaveBeenCalled();
    expect((await getBoardSetRecord("food"))?.translatedNames).toBeUndefined();
    expect(onTranslating).not.toHaveBeenCalled();
    expect(onBoardsTranslated).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  test("names a board set from its root board's own translations instead of translating the name", async () => {
    await seedBoardSets([
      {
        id: "home-set",
        name: "Home",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({ id: "home", name: "Home" }),
          makeOBFBoard({
            id: "fruit",
            name: "Fruit",
            strings: { es: { Fruit: "Fruta" } },
          }),
        ],
      },
    ]);
    await seedBoardSets([
      {
        id: "shipped",
        name: "Home",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({
            id: "home",
            name: "Home",
            strings: { es: { Home: "Inicio" } },
          }),
        ],
      },
    ]);
    const { translate } = stubTranslator((input) => `[es] ${input}`);

    await runTranslation("es");

    expect((await getBoardSetRecord("shipped"))?.translatedNames).toEqual({
      es: "Inicio",
    });
    expect((await getBoardSetRecord("home-set"))?.translatedNames).toEqual({
      es: "[es] Home",
    });
    expect(translate.mock.calls.map((call) => call.at(0))).toEqual(["Home"]);
  });

  test("translates a board set's name without reporting the set when its boards need no translation", async () => {
    await seedBoardSets([
      {
        id: "named",
        name: "Food",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({
            id: "home",
            name: "Home",
            strings: { es: { Home: "Inicio" } },
          }),
        ],
      },
    ]);
    stubTranslator((input) => `[es] ${input}`);

    const { onBoardsTranslated } = await runTranslation("es");

    expect((await getBoardSetRecord("named"))?.translatedNames).toEqual({
      es: "[es] Food",
    });
    expect(onBoardsTranslated).not.toHaveBeenCalled();
  });

  test("names a board set its board file fully translates when the Translator API is unavailable", async () => {
    await seedBoardSets([
      {
        id: "shipped",
        name: "Home",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({
            id: "home",
            name: "Home",
            strings: { es: { Home: "Inicio" } },
          }),
        ],
      },
    ]);

    const { onTranslating, onBoardsTranslated } = await runTranslation("es");

    expect((await getBoardSetRecord("shipped"))?.translatedNames).toEqual({
      es: "Inicio",
    });
    expect(onTranslating).not.toHaveBeenCalled();
    expect(onBoardsTranslated).not.toHaveBeenCalled();
  });

  test("leaves a board set with boards to translate untouched when the Translator API is unavailable", async () => {
    await seedBoardSets([
      {
        id: "partial",
        name: "Home",
        rootBoardId: "home",
        boards: [
          makeOBFBoard({
            id: "home",
            name: "Home",
            strings: { es: { Home: "Inicio" } },
          }),
          makeOBFBoard({ id: "fruit", name: "Fruit" }),
        ],
      },
    ]);

    const { onBoardsTranslated } = await runTranslation("es");

    expect(
      (await getBoardSetRecord("partial"))?.translatedNames,
    ).toBeUndefined();
    expect(onBoardsTranslated).not.toHaveBeenCalled();
  });
});
