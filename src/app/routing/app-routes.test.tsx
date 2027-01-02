import { dismissOnboarding } from "@app/onboarding/use-onboarding";
import { importBoardFileFromURL, listBoardSetRecords } from "@features/library";
import {
  makeAssetInput,
  makeOBFBoard,
  resetBoardsDB,
  SAMPLE_BOARD_SET_ID,
  SAMPLE_OBZ_URL,
  seedBoardSets,
} from "@features/library/testing";
import {
  DEFAULT_LANGUAGE,
  setCommunicationLanguage,
} from "@shared/language/language-store";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { stubAudio } from "@shared/testing/stub-audio";
import { stubTranslator } from "@shared/testing/stub-built-in-ai";
import { stubSpeech } from "@shared/testing/stub-speech";
import { stubWakeLock } from "@shared/testing/stub-wake-lock";
import { textLeft } from "@shared/testing/text-position";
import { setTestViewport } from "@shared/testing/viewport";
import { waitForFocusScroll } from "@shared/testing/wait-for-focus-scroll";
import { LoadingState } from "@shared/ui/loading-state";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import {
  assert,
  beforeEach,
  describe,
  expect,
  onTestFinished,
  test,
  vi,
} from "vitest";
import type { RenderResult } from "vitest-browser-react";
import { type Locator, page, userEvent } from "vitest/browser";
import { appRoutes } from "./app-routes";
import { BOARD_SET_ROUTE_ID } from "./board-set/board-set-loader";

async function renderApp(initialEntry = "/") {
  const router = createMemoryRouter(appRoutes, {
    initialEntries: [initialEntry],
  });

  const screen = await renderWithProviders(<RouterProvider router={router} />);

  return { router, screen };
}

function renderAppPastOnboarding(initialEntry = "/") {
  dismissOnboarding();

  return renderApp(initialEntry);
}

async function enableScanning(
  screen: RenderResult,
  method: "step" | "auto" = "step",
) {
  await screen.getByRole("button", { name: "Profile & settings" }).click();
  await screen.getByRole("menuitem", { name: "Settings" }).click();
  await screen.getByRole("button", { name: "Switch access" }).click();
  await screen.getByRole("switch", { name: "Enable switch scanning" }).click();
  if (method === "step") {
    await screen.getByRole("radio", { name: "Step scanning" }).click();
  }
  await screen.getByRole("button", { name: "Close settings" }).click();
  await expect.element(screen.getByRole("grid")).toBeVisible();
}

async function scanToTimeBoard(screen: RenderResult) {
  await userEvent.keyboard("{Space}{Space}{Space}{Space}{Enter}{Space}{Space}");
  await expect
    .element(screen.getByRole("button", { name: "when" }))
    .toHaveStyle({ outlineStyle: "solid" });
  await userEvent.keyboard("{Enter}");
  const time = screen.getByRole("grid", { name: "Time" });
  await expect
    .element(time.getByRole("row").last())
    .toHaveStyle({ outlineStyle: "solid" });
  return time;
}

async function scanHome(screen: RenderResult) {
  await userEvent.keyboard("{Space}{Enter}{Space}");
  await expect
    .element(screen.getByRole("button", { name: "Go home" }))
    .toHaveStyle({ outlineStyle: "solid" });
  await userEvent.keyboard("{Enter}");
  const everyday = screen.getByRole("grid", { name: "Everyday 24" });
  await expect.element(everyday).toBeVisible();
  return everyday;
}

async function expectScanGroupInView(grid: Locator, member: Locator) {
  await expect
    .poll(() => grid.element().contains(document.activeElement))
    .toBe(true);
  await waitForFocusScroll();

  const group = member.element().closest("[data-scan-group]");
  assert(group);
  const highlight = page.elementLocator(group);
  await expect.element(highlight).toHaveStyle({ outlineStyle: "solid" });
  await expect.element(highlight).toBeInViewport({ ratio: 1 });
}

async function renderWithDelayedBoardNavigation() {
  await seedFoodSet();
  dismissOnboarding();

  // Keep the current board interactive while the next one loads.
  let loading: PromiseWithResolvers<void> | undefined;
  const router = createMemoryRouter(
    [
      {
        shouldRevalidate: () => true,
        HydrateFallback: LoadingState,
        loader: () => loading?.promise ?? null,
        children: appRoutes,
      },
    ],
    { initialEntries: ["/sets/animals/boards/home", "/sets/food/boards/home"] },
  );
  onTestFinished(() => {
    router.dispose();
    loading?.resolve();
  });
  const screen = await renderWithProviders(<RouterProvider router={router} />);
  const back = screen.getByRole("button", {
    name: "Go back to the previous board",
  });
  const fruit = screen.getByRole("button", { name: "fruit" });
  await expect.element(fruit).toBeVisible();

  function pauseNavigation() {
    loading = Promise.withResolvers<void>();
    return loading.resolve;
  }

  return { router, screen, back, fruit, pauseNavigation };
}

function seedRecordedAudioSet() {
  const soundPath = "sounds/hello.wav";

  return seedBoardSets([
    {
      id: "recorded-set",
      rootBoardId: "home",
      boards: [
        makeOBFBoard({
          id: "home",
          name: "Home",
          buttons: [
            { id: "hello", label: "hello", sound_id: "hello-sound" },
            { id: "more", label: "more", load_board: { id: "next" } },
          ],
          grid: { rows: 1, columns: 2, order: [["hello", "more"]] },
          sounds: [
            { id: "hello-sound", path: soundPath, content_type: "audio/wav" },
          ],
        }),
        makeOBFBoard({ id: "next", name: "Next" }),
      ],
      assets: [makeAssetInput(soundPath, "recording")],
    },
  ]);
}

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
          buttons: [
            { id: "fruit", label: "fruit", load_board: { id: "fruit" } },
            { id: "drinks", label: "drinks", load_board: { id: "drinks" } },
          ],
          grid: { rows: 1, columns: 2, order: [["fruit", "drinks"]] },
        }),
        makeOBFBoard({ id: "fruit", name: "Fruit" }),
        makeOBFBoard({
          id: "drinks",
          name: "Drinks",
          buttons: [{ id: "food", label: "food", load_board: { id: "home" } }],
          grid: { rows: 1, columns: 1, order: [["food"]] },
        }),
      ],
    },
  ]);
}

function seedAnimalsSet() {
  return seedBoardSets([
    {
      id: "animals",
      name: "Animals",
      rootBoardId: "home",
      boards: [makeOBFBoard({ id: "home", name: "Animals Home" })],
    },
  ]);
}

function seedExistingLotsOfStuffSet() {
  return seedBoardSets([
    {
      id: SAMPLE_BOARD_SET_ID,
      rootBoardId: "root-1",
      boards: [makeOBFBoard({ id: "root-1", name: "Old Board" })],
    },
  ]);
}

describe("app flow", () => {
  let speech: ReturnType<typeof stubSpeech>;
  let audio: ReturnType<typeof stubAudio>;

  beforeEach(async () => {
    setCommunicationLanguage(DEFAULT_LANGUAGE);
    speech = stubSpeech();
    audio = stubAudio();
    await resetBoardsDB();
  });

  test.each([
    [568, 320],
    [884, 505],
  ])(
    "keeps landscape header controls in place as the board loads at %i × %i",
    async (width, height) => {
      await setTestViewport(width, height);
      const download = Promise.withResolvers<void>();
      const fetchBoard = globalThis.fetch;
      vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (...args) => {
        await download.promise;
        return fetchBoard(...args);
      });
      onTestFinished(() => download.resolve());

      const { screen } = await renderAppPastOnboarding();
      const library = screen.getByRole("button", { name: "Open library" });
      const profile = screen.getByRole("button", {
        name: "Profile & settings",
      });
      const controls = [library, profile];
      const bounds = () =>
        controls.map((control) => {
          const { x, y, width, height } = control
            .element()
            .getBoundingClientRect();
          return { x, y, width, height };
        });
      await expect.element(library).toBeVisible();
      expect(screen.getByRole("grid").query()).toBeNull();
      const before = bounds();
      profile.element().focus();

      download.resolve();
      await expect.element(screen.getByRole("grid")).toBeVisible();
      await expect.element(profile).toHaveFocus();
      expect(bounds()).toEqual(before);
    },
  );

  test("keeps the focused tile visible when rotating to a narrower board", async () => {
    await setTestViewport(844, 390);
    const { screen } = await renderAppPastOnboarding();
    const tile = screen.getByRole("grid").getByRole("button").last();
    await expect.element(tile).toBeInViewport({ ratio: 1 });
    tile.element().focus();

    await setTestViewport(390, 844);
    await expect.element(tile).toHaveFocus();
    await expect.element(tile).toBeInViewport({ ratio: 1 });
  });

  test("speaks a message built across the starter board and Eat", async () => {
    const { screen } = await renderApp();

    await screen.getByRole("button", { name: "Continue" }).click();
    await screen.getByRole("button", { name: "I", exact: true }).click();
    await screen.getByRole("button", { name: "want" }).click();
    await screen.getByRole("button", { name: "eat" }).click();

    await expect
      .element(screen.getByRole("grid", { name: "Eat" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "water" }).click();
    speech.speak.mockClear();

    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["i want water"]);
    });
  });

  test("starter board: Hebrew comes from the board file, not the translator", async () => {
    setCommunicationLanguage("he");
    const translator = stubTranslator();
    const { screen } = await renderAppPastOnboarding();

    await expect
      .element(screen.getByRole("grid", { name: "Everyday 24" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "אֲנִי" }).click();
    await screen.getByRole("button", { name: "רוֹצֶה" }).click();
    await screen.getByRole("button", { name: "לֶאֱכוֹל" }).click();

    const eatBoard = screen.getByRole("grid", { name: "לֶאֱכוֹל" });
    await expect.element(eatBoard).toBeVisible();
    await eatBoard.getByRole("button", { name: "לֶאֱכוֹל" }).click();
    speech.speak.mockClear();
    await screen.getByRole("button", { name: "הקראה" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["אֲנִי רוֹצֶה לֶאֱכוֹל"]);
    });
    expect(translator.create).not.toHaveBeenCalled();
  });

  test("speaks a message built across two imported boards", async () => {
    await importBoardFileFromURL(SAMPLE_OBZ_URL);

    const { screen } = await renderAppPastOnboarding();

    await expect
      .element(screen.getByRole("grid", { name: "Lots of Stuff Board" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "No way" }).click();
    await screen.getByRole("button", { name: "living things" }).click();

    await expect
      .element(screen.getByRole("grid", { name: "Inline Images Board" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "cat" }).click();
    speech.speak.mockClear();

    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["No way feline"]);
    });
  });

  test("recorded audio stays playable after leaving its board", async () => {
    await seedRecordedAudioSet();

    const { screen } = await renderAppPastOnboarding();

    await screen.getByRole("button", { name: "hello" }).click();
    await screen.getByRole("button", { name: "more" }).click();

    await expect
      .element(screen.getByRole("grid", { name: "Next" }))
      .toBeVisible();

    audio.play.mockClear();
    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(audio.play).toHaveBeenCalledTimes(1);
    });

    const element = audio.play.mock.contexts[0];
    assert(element instanceof HTMLAudioElement);

    const response = await fetch(element.src);

    expect(await response.text()).toBe("recording");
  });

  test("restores the latest draft after a missing board unmounts the player", async () => {
    const { router, screen } = await renderAppPastOnboarding();
    await screen.getByRole("button", { name: "want", exact: true }).click();
    const boardPath = router.state.location.pathname;
    await router.navigate(boardPath + "-missing");
    await expect
      .element(screen.getByRole("heading", { name: "Board not found" }))
      .toBeVisible();

    await router.navigate(-1);
    await expect
      .element(screen.getByRole("list", { name: "Message" }))
      .toHaveTextContent("want");
  });

  test("restores the draft and its recording on reload", async () => {
    await seedRecordedAudioSet();
    const first = await renderAppPastOnboarding();
    await first.screen.getByRole("button", { name: "hello" }).click();
    await first.screen.unmount();
    // Storing the set again revokes its URLs, as closing the page would.
    await resetBoardsDB();
    await seedRecordedAudioSet();

    const { screen } = await renderAppPastOnboarding();

    await expect
      .element(screen.getByRole("list", { name: "Message" }))
      .toHaveTextContent("hello");

    audio.play.mockClear();
    await screen.getByRole("button", { name: "Speak message" }).click();

    await vi.waitFor(() => {
      expect(audio.play).toHaveBeenCalledTimes(1);
    });
    const element = audio.play.mock.contexts[0];
    assert(element instanceof HTMLAudioElement);
    const response = await fetch(element.src);

    expect(await response.text()).toBe("recording");
  });

  test("?board= link that collides with an existing board set keeps both", async () => {
    await seedExistingLotsOfStuffSet();

    const { screen } = await renderAppPastOnboarding(
      `/?board=${encodeURIComponent(SAMPLE_OBZ_URL)}`,
    );

    await screen.getByRole("button", { name: "Import" }).click();

    await expect
      .element(screen.getByRole("grid", { name: "Lots of Stuff Board" }))
      .toBeVisible();

    expect(new Set((await listBoardSetRecords()).map((set) => set.id))).toEqual(
      new Set([SAMPLE_BOARD_SET_ID, `${SAMPLE_BOARD_SET_ID}-2`]),
    );
  });

  test("?board= link imports once while another board set finishes translating", async () => {
    await seedBoardSets([{ id: "zoo", name: "Zoo", rootBoardId: "home" }]);
    setCommunicationLanguage("es");
    stubTranslator((input) => `[es] ${input}`);

    const { screen } = await renderAppPastOnboarding(
      `/?board=${encodeURIComponent(SAMPLE_OBZ_URL)}`,
    );

    await screen.getByRole("button", { name: "Importar" }).click();
    await expect
      .element(screen.getByRole("grid", { name: "[es] Lots of Stuff Board" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "Abrir biblioteca" }).click();
    await expect
      .element(screen.getByRole("link", { name: "[es] Zoo" }))
      .toBeVisible();
    expect(new Set((await listBoardSetRecords()).map((set) => set.id))).toEqual(
      new Set(["zoo", SAMPLE_BOARD_SET_ID]),
    );
  });

  test("?board= link asks before importing and names the link's host", async () => {
    const { screen } = await renderApp(
      `/?board=${encodeURIComponent("https://boards.example/core.obz")}`,
    );

    const dialog = screen.getByRole("dialog", {
      name: "Import board file from link?",
    });
    await expect.element(dialog).toBeVisible();
    await expect
      .element(dialog)
      .toHaveAccessibleDescription(
        "This link imports a board file from ⁨boards.example⁩. Import it only if you trust whoever sent the link.",
      );
    expect(await listBoardSetRecords()).toEqual([]);
  });

  test("double-tapping Import on a ?board= link imports the board set once", async () => {
    const { screen } = await renderAppPastOnboarding(
      `/?board=${encodeURIComponent(SAMPLE_OBZ_URL)}`,
    );

    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await screen.getByRole("button", { name: "Import" }).dblClick();

    await expect
      .element(screen.getByRole("grid", { name: "Lots of Stuff Board" }))
      .toBeVisible();
    expect((await listBoardSetRecords()).map((set) => set.id)).toEqual([
      SAMPLE_BOARD_SET_ID,
    ]);
    expect(
      fetchSpy.mock.calls.filter(
        ([url]) => url instanceof URL && url.pathname === SAMPLE_OBZ_URL,
      ),
    ).toHaveLength(1);
  });

  test("a long ?board= link host wraps inside the dialog on a narrow screen", async () => {
    await setTestViewport(320, 640);

    const host = "boards.examplecorporationwithaverylongname.example";
    const { screen } = await renderAppPastOnboarding(
      `/?board=${encodeURIComponent(`https://${host}/core.obz`)}`,
    );

    const description = screen.getByText(host, { exact: false });
    await expect.element(description).toBeVisible();

    const element = description.element();
    expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth);
  });

  test("a digit-led ?board= link host keeps its order in a right-to-left language", async () => {
    setCommunicationLanguage("he");
    const { screen } = await renderAppPastOnboarding(
      `/?board=${encodeURIComponent("https://123.example.com/core.obz")}`,
    );

    const description = screen.getByText("123.example.com", { exact: false });
    await expect.element(description).toBeVisible();

    const text = description.element();
    expect(textLeft(text, "123")).toBeLessThan(textLeft(text, "example"));
  });

  test("cancelling a ?board= link opens the existing board set without importing", async () => {
    await seedAnimalsSet();

    const { router, screen } = await renderAppPastOnboarding(
      `/?board=${encodeURIComponent("https://boards.example/core.obz")}`,
    );

    await screen.getByRole("button", { name: "Cancel" }).click();

    await expect
      .element(screen.getByRole("grid", { name: "Animals Home" }))
      .toBeVisible();
    expect(router.state.location.pathname).toBe("/sets/animals/boards/home");
    expect((await listBoardSetRecords()).map((set) => set.id)).toEqual([
      "animals",
    ]);
  });

  test("going back after importing a ?board= link skips the import dialog", async () => {
    await seedAnimalsSet();
    const { router, screen } = await renderAppPastOnboarding(
      "/sets/animals/boards/home",
    );
    await expect
      .element(screen.getByRole("grid", { name: "Animals Home" }))
      .toBeVisible();

    await router.navigate(`/?board=${encodeURIComponent(SAMPLE_OBZ_URL)}`);
    await screen.getByRole("button", { name: "Import" }).click();
    await expect
      .element(screen.getByRole("grid", { name: "Lots of Stuff Board" }))
      .toBeVisible();

    await router.navigate(-1);

    await expect
      .element(screen.getByRole("grid", { name: "Animals Home" }))
      .toBeVisible();
  });

  test("deleting the active board set opens the remaining one", async () => {
    await seedBoardSets([
      {
        id: "animals",
        rootBoardId: "home",
        name: "Animals",
        boards: [makeOBFBoard({ id: "home", name: "Animals Home" })],
      },
      {
        id: "zoo",
        rootBoardId: "home",
        name: "Zoo",
        boards: [makeOBFBoard({ id: "home", name: "Zoo Home" })],
      },
    ]);

    const { router, screen } = await renderAppPastOnboarding(
      "/sets/animals/boards/home",
    );

    await expect
      .element(screen.getByRole("grid", { name: "Animals Home" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "Open library" }).click();
    await screen
      .getByRole("button", { name: "More options for Animals" })
      .click();
    await screen.getByRole("menuitem", { name: "Delete" }).click();
    await screen.getByRole("button", { name: "Delete" }).click();

    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe("/sets/zoo/boards/home");
    });
    await screen.getByRole("button", { name: "Close library" }).click();
    await expect
      .element(screen.getByRole("grid", { name: "Zoo Home" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("grid", { name: "Animals Home" }))
      .not.toBeInTheDocument();
  });

  test("reuses the board list and initial draft when navigating within a board set", async () => {
    await seedFoodSet();

    const { router, screen } = await renderAppPastOnboarding(
      "/sets/food/boards/home",
    );

    await expect
      .element(screen.getByRole("grid", { name: "Home" }))
      .toBeVisible();
    const boardSetData: unknown = router.state.loaderData[BOARD_SET_ROUTE_ID];
    await screen.getByRole("button", { name: "fruit" }).click();
    await expect
      .element(screen.getByRole("grid", { name: "Fruit" }))
      .toBeVisible();

    expect(router.state.loaderData[BOARD_SET_ROUTE_ID]).toBe(boardSetData);
  });

  test.each(["en", "he", "ur"])(
    "keeps board search and focus across rotation in %s",
    async (language) => {
      setCommunicationLanguage(language);
      await setTestViewport(844, 390);
      await seedFoodSet();
      const { screen } = await renderAppPastOnboarding(
        "/sets/food/boards/home",
      );
      const picker = screen
        .getByRole("heading", { level: 1, name: "Home" })
        .getByRole("button");
      await expect.element(picker).toBeVisible();
      const bounds = picker.element().getBoundingClientRect();
      const message = screen
        .getByRole("list")
        .element()
        .getBoundingClientRect();
      const gap =
        language === "en"
          ? message.left - bounds.right
          : bounds.left - message.right;
      expect(gap).toBeGreaterThan(0);
      await picker.click();
      const search = screen.getByRole("combobox");
      await search.fill("fru");

      await page.viewport(390, 844);
      await expect.element(search).toHaveFocus();
      await expect.element(search).toHaveValue("fru");
      await page.viewport(844, 390);
      await expect.element(search).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect
        .element(screen.getByRole("grid", { name: "Fruit" }))
        .toBeVisible();
    },
  );

  test("opens a board from the header and returns with keyboard focus on Back", async () => {
    await seedFoodSet();

    const { screen } = await renderAppPastOnboarding("/sets/food/boards/home");

    await screen
      .getByRole("heading", { level: 1, name: "Home" })
      .getByRole("button")
      .click();
    await screen.getByRole("option", { name: "Fruit" }).click();

    await expect
      .element(screen.getByRole("grid", { name: "Fruit" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Fruit" }))
      .toBeVisible();

    const back = screen.getByRole("button", {
      name: "Go back to the previous board",
    });
    back.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect
      .element(screen.getByRole("grid", { name: "Home" }))
      .toBeVisible();
    await expect.element(back).toHaveAttribute("aria-disabled", "true");
    await expect.element(back).toHaveFocus();
  });

  test("keeps each row and its scan outline in view on a short landscape phone", async () => {
    await setTestViewport(667, 320);
    const { screen } = await renderAppPastOnboarding();
    await expect
      .element(screen.getByRole("grid", { name: "Everyday 24" }))
      .toBeVisible();
    await enableScanning(screen);

    const rows = screen.getByRole("row").all();
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      await userEvent.keyboard("{Space}");
      await expect.element(row).toHaveStyle({ outlineStyle: "solid" });
      await expect.element(row).toBeInViewport({ ratio: 1 });
      const element = row.element();
      const style = getComputedStyle(element);
      const reach =
        parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      expect(
        element.getBoundingClientRect().bottom + reach,
      ).toBeLessThanOrEqual(window.innerHeight);
    }
  });

  test("keeps the message controls outline below the header on a narrow landscape screen", async () => {
    await setTestViewport(320, 256);
    const { screen } = await renderAppPastOnboarding();
    await enableScanning(screen);
    await userEvent.keyboard(
      "{Space}{Enter}{Enter}{Space}{Space}{Space}{Space}",
    );

    const backspace = screen.getByRole("button", { name: "Delete" });
    const row = backspace.element().closest("[data-scan-group]");
    assert(row);
    await expect
      .element(page.elementLocator(row))
      .toHaveStyle({ outlineStyle: "solid" });
    const style = getComputedStyle(row);
    const reach =
      parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const main = screen.getByRole("main").element();
    expect(row.getBoundingClientRect().top - reach).toBeGreaterThanOrEqual(
      main.getBoundingClientRect().top,
    );
  });

  test("keeps the scan highlight in view when focus returns to the grid on another board", async () => {
    await setTestViewport(667, 320);
    const { screen } = await renderAppPastOnboarding();
    await screen.getByRole("button", { name: "want" }).click();
    await enableScanning(screen);
    // The grid takes focus only when nothing has it, as after a fresh load.
    assert(document.activeElement instanceof HTMLElement);
    document.activeElement.blur();

    const time = await scanToTimeBoard(screen);
    await expectScanGroupInView(time, time.getByRole("row").last());
    await userEvent.keyboard("{Space}{Enter}");
    await expect
      .element(screen.getByRole("button", { name: "Go home" }))
      .toHaveStyle({ outlineStyle: "solid" });
    await userEvent.keyboard("{Enter}");
    const everyday = screen.getByRole("grid", { name: "Everyday 24" });
    await expect.element(everyday).toBeVisible();
    // At the root the navigation group is disabled. Scanning resumes on the grid.
    await expectScanGroupInView(everyday, everyday.getByRole("row").first());
    await userEvent.keyboard("{Space}{Space}{Space}{Space}");
    await expectScanGroupInView(
      everyday,
      screen.getByRole("button", { name: "Delete" }),
    );
  });

  test("step scanning keeps the folder row across boards and the phone controls after Home", async () => {
    await setTestViewport(375, 667);
    const { screen } = await renderAppPastOnboarding();
    await screen.getByRole("button", { name: "want" }).click();
    await enableScanning(screen);

    await scanToTimeBoard(screen);
    await scanHome(screen);
    await expect
      .element(screen.getByRole("button", { name: "Speak message" }))
      .toHaveStyle({ outlineStyle: "solid" });
    await userEvent.keyboard("{Space}");
    await expect
      .element(screen.getByRole("button", { name: "Delete" }))
      .toHaveStyle({ outlineStyle: "solid" });
  });

  test("keeps the selected folder and Home outlined until their boards arrive", async () => {
    await setTestViewport(375, 667);
    const { router, screen, pauseNavigation } =
      await renderWithDelayedBoardNavigation();
    await enableScanning(screen);

    async function selectAndWait(button: Locator, destination: string) {
      await expect.element(button).toHaveStyle({ outlineStyle: "solid" });
      const resume = pauseNavigation();
      await userEvent.keyboard("{Enter}");
      await expect
        .poll(() => router.state.navigation.location?.pathname)
        .toBe(`/sets/food/boards/${destination}`);
      await waitForFocusScroll();
      await expect.element(button).toHaveStyle({ outlineStyle: "solid" });
      resume();
    }

    await userEvent.keyboard("{Space}{Enter}{Space}");
    await selectAndWait(
      screen.getByRole("button", { name: "drinks" }),
      "drinks",
    );
    await expect
      .element(screen.getByRole("grid", { name: "Drinks" }))
      .toBeVisible();
    await userEvent.keyboard("{Space}{Enter}{Space}");
    await selectAndWait(
      screen.getByRole("button", { name: "Go home" }),
      "home",
    );
    const home = screen.getByRole("grid", { name: "Home" });
    await expect
      .element(home.getByRole("row").first())
      .toHaveStyle({ outlineStyle: "solid" });
  });

  test.each([
    { width: 375, height: 667, method: "step" },
    { width: 1024, height: 768, method: "step" },
    { width: 375, height: 667, method: "auto" },
  ] as const)(
    "Back from a linked root keeps $method scanning on navigation at $width × $height",
    async ({ width, height, method }) => {
      await setTestViewport(width, height);
      const { router, screen, back, pauseNavigation } =
        await renderWithDelayedBoardNavigation();
      await enableScanning(screen, method);
      if (method === "auto") {
        vi.useFakeTimers();
        onTestFinished(() => {
          vi.useRealTimers();
        });
      }
      async function advance() {
        if (method === "auto") {
          await vi.advanceTimersByTimeAsync(1200);
        } else {
          await userEvent.keyboard("{Space}");
        }
      }
      await userEvent.keyboard("{Space}{Enter}");
      await advance();
      await userEvent.keyboard("{Enter}");
      await expect
        .element(screen.getByRole("grid", { name: "Drinks" }))
        .toBeVisible();
      await userEvent.keyboard("{Enter}");
      await expect
        .element(screen.getByRole("grid", { name: "Home" }))
        .toBeVisible();

      await advance();
      await expect.element(back).toHaveStyle({ outlineStyle: "solid" });
      const resume = pauseNavigation();
      await userEvent.keyboard("{Enter}");
      await expect
        .poll(() => router.state.navigation.location?.pathname)
        .toBe("/sets/food/boards/drinks");
      await expect.element(back).toBeDisabled();
      await advance();
      await expect.element(back).toHaveStyle({ outlineStyle: "solid" });
      resume();

      await expect
        .element(screen.getByRole("grid", { name: "Drinks" }))
        .toBeVisible();
      await expect.element(back).toBeEnabled();
      await userEvent.keyboard("{Enter}");
      await expect.element(back).toHaveStyle({ outlineStyle: "solid" });
      await advance();
      await expect
        .element(screen.getByRole("button", { name: "Go home" }))
        .toHaveStyle({ outlineStyle: "solid" });
    },
  );

  test("step scanning starts over at the grid when Back leaves no controls to scan", async () => {
    await setTestViewport(1024, 768);
    await seedFoodSet();
    const { screen } = await renderAppPastOnboarding("/sets/food/boards/home");
    await screen.getByRole("button", { name: "fruit" }).click();
    await enableScanning(screen);
    await expect
      .element(screen.getByRole("grid", { name: "Fruit" }))
      .toBeVisible();

    await userEvent.keyboard("{Space}{Enter}");
    await expect
      .element(
        screen.getByRole("button", { name: "Go back to the previous board" }),
      )
      .toHaveStyle({ outlineStyle: "solid" });
    await userEvent.keyboard("{Enter}");

    const home = screen.getByRole("grid", { name: "Home" });
    await expect.element(home).toBeVisible();
    await expect
      .element(home.getByRole("row").first())
      .toHaveStyle({ outlineStyle: "solid" });
  });

  test.each(["Fruit", "Drinks"])(
    "selecting %s while Fruit loads preserves the way back",
    async (destination) => {
      const { screen, back, fruit, pauseNavigation } =
        await renderWithDelayedBoardNavigation();
      const resume = pauseNavigation();
      await fruit.click();
      await screen
        .getByRole("button", { name: destination.toLowerCase() })
        .click();
      resume();

      await expect
        .element(screen.getByRole("grid", { name: destination }))
        .toBeVisible();
      await expect.element(back).toBeEnabled();
      await back.click();
      await expect
        .element(screen.getByRole("grid", { name: "Home" }))
        .toBeVisible();
      await expect.element(back).toBeDisabled();
    },
  );

  test("changing destinations during browser Back cannot lead back to another set", async () => {
    await seedAnimalsSet();
    const { router, screen, back, fruit, pauseNavigation } =
      await renderWithDelayedBoardNavigation();
    const resume = pauseNavigation();
    void router.navigate(-1);
    await expect
      .poll(() => router.state.navigation.location?.pathname)
      .toBe("/sets/animals/boards/home");
    await fruit.click();
    await screen.getByRole("button", { name: "drinks" }).click();
    resume();

    await expect
      .element(screen.getByRole("grid", { name: "Drinks" }))
      .toBeVisible();
    await expect.element(back).toBeDisabled();
  });

  test.each(["browser Back", "a double tap on Back", "Back then Home"])(
    "keeps Back disabled while the entry board loads after %s",
    async (action) => {
      const { router, screen, back, fruit, pauseNavigation } =
        await renderWithDelayedBoardNavigation();
      await fruit.click();
      await expect.element(back).toBeEnabled();

      const resume = pauseNavigation();
      if (action === "browser Back") {
        void router.navigate(-1);
      } else if (action === "a double tap on Back") {
        await back.dblClick();
      } else {
        await back.click();
        await screen.getByRole("button", { name: "Go home" }).click();
      }
      await expect
        .poll(() => router.state.navigation.location?.pathname)
        .toBe("/sets/food/boards/home");
      await expect.element(back).toBeDisabled();
      resume();

      await expect
        .element(screen.getByRole("grid", { name: "Home" }))
        .toBeVisible();
      await expect.element(back).toBeDisabled();
    },
  );

  test("changing the language translates the board, board list, and library in place", async () => {
    await seedFoodSet();
    stubTranslator((input) => `[es] ${input}`);

    const { screen } = await renderAppPastOnboarding("/sets/food/boards/home");

    await expect
      .element(screen.getByRole("grid", { name: "Home" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "fruit", exact: true }))
      .toHaveAttribute("lang", "en");

    setCommunicationLanguage("es");

    await expect
      .element(screen.getByRole("grid", { name: "[es] Home" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "[es] fruit" }))
      .toHaveAttribute("lang", "es");
    await screen
      .getByRole("heading", { level: 1, name: "[es] Home" })
      .getByRole("button")
      .click();
    await expect
      .element(screen.getByRole("option", { name: "[es] Fruit" }))
      .toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await screen.getByRole("button", { name: "Abrir biblioteca" }).click();
    await expect
      .element(screen.getByRole("link", { name: "[es] Food" }))
      .toBeVisible();
  });

  test("a board set whose ID is percent-encoded in the URL translates in place", async () => {
    await seedBoardSets([
      {
        id: "my board",
        name: "My Board",
        rootBoardId: "home",
        boards: [makeOBFBoard({ id: "home", name: "Home" })],
      },
    ]);
    stubTranslator((input) => `[es] ${input}`);

    const { screen } = await renderAppPastOnboarding(
      "/sets/my%20board/boards/home",
    );

    await expect
      .element(screen.getByRole("grid", { name: "Home" }))
      .toBeVisible();

    setCommunicationLanguage("es");

    await expect
      .element(screen.getByRole("grid", { name: "[es] Home" }))
      .toBeVisible();
  });

  test("the board set on screen translates without waiting for the others", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1);
    await seedAnimalsSet();
    now.mockReturnValue(2);
    await seedBoardSets([
      {
        id: "zoo",
        name: "Zoo",
        rootBoardId: "home",
        boards: [makeOBFBoard({ id: "home", name: "Zoo Home" })],
      },
    ]);
    now.mockRestore();
    stubTranslator((input) =>
      input.startsWith("Zoo") ? new Promise(() => {}) : `[es] ${input}`,
    );

    const { screen } = await renderAppPastOnboarding(
      "/sets/animals/boards/home",
    );

    setCommunicationLanguage("es");

    await expect
      .element(screen.getByRole("grid", { name: "[es] Animals Home" }))
      .toBeVisible();
  });

  test("board links stay usable while a translation model downloads", async () => {
    await seedFoodSet();
    const translator = stubTranslator((input) => `[es] ${input}`);
    const download = Promise.withResolvers<void>();
    const createInstance = translator.create.getMockImplementation();
    translator.create.mockImplementation(async (options) => {
      await download.promise;

      return createInstance?.(options);
    });

    const { screen } = await renderAppPastOnboarding("/sets/food/boards/home");

    setCommunicationLanguage("es");
    await expect.poll(() => translator.create.mock.calls.length).toBe(1);

    await screen.getByRole("button", { name: "fruit" }).click();
    await expect
      .element(screen.getByRole("grid", { name: "Fruit" }))
      .toBeVisible();

    download.resolve();

    await expect
      .element(screen.getByRole("grid", { name: "[es] Fruit" }))
      .toBeVisible();
  });

  test("translates a board set added during a model download", async () => {
    await seedFoodSet();
    const translator = stubTranslator((input) => `[es] ${input}`);
    const download = Promise.withResolvers<void>();
    const createInstance = translator.create.getMockImplementation();
    let isModelDownloaded = false;
    translator.create.mockImplementation(async (options) => {
      // Only the language change carries the user gesture a download needs.
      if (translator.create.mock.calls.length > 1 && !isModelDownloaded) {
        throw new DOMException("Needs a user gesture", "NotAllowedError");
      }

      await download.promise;
      isModelDownloaded = true;

      return createInstance?.(options);
    });

    const { screen } = await renderAppPastOnboarding("/sets/food/boards/home");

    setCommunicationLanguage("es");
    await expect.poll(() => translator.create.mock.calls.length).toBe(1);

    await seedBoardSets([{ id: "zoo", name: "Zoo", rootBoardId: "home" }]);
    await screen.getByRole("button", { name: "Abrir biblioteca" }).click();
    await expect
      .element(screen.getByRole("link", { name: "Zoo" }))
      .toBeVisible();
    download.resolve();

    await expect
      .element(screen.getByRole("link", { name: "[es] Zoo" }))
      .toBeVisible();
    await screen.getByRole("button", { name: "Cerrar biblioteca" }).click();
    await expect
      .element(screen.getByRole("grid", { name: "[es] Home" }))
      .toBeVisible();
  });

  test("the language settings report the model download, then the board translation", async () => {
    await seedFoodSet();
    const translator = stubTranslator();
    const download = Promise.withResolvers<void>();
    const translation = Promise.withResolvers<void>();
    const createInstance = translator.create.getMockImplementation();
    translator.availability.mockResolvedValue("downloading");
    translator.create.mockImplementation(async (options) => {
      await download.promise;

      return createInstance?.(options);
    });
    translator.translate.mockImplementation(async (input) => {
      await translation.promise;

      return `[es] ${input}`;
    });

    const { screen } = await renderAppPastOnboarding("/sets/food/boards/home");

    setCommunicationLanguage("es");
    await screen.getByRole("button", { name: "Perfil y ajustes" }).click();
    await screen.getByRole("menuitem", { name: "Ajustes" }).click();
    await screen.getByRole("button", { name: "Idioma y voz" }).click();
    const notice = screen.getByRole("status");

    await expect
      .element(notice)
      .toHaveTextContent("Descargando modelo de traducción…0% completado");

    const downloadNotice = notice.element();
    download.resolve();
    await expect.element(notice).toHaveTextContent("Traduciendo tableros…");
    expect(notice.element()).toBe(downloadNotice);

    translation.resolve();
    await expect.element(notice).not.toBeInTheDocument();
  });

  test("changing language mid-translation clears the board translation status", async () => {
    await seedFoodSet();
    const translator = stubTranslator(() => new Promise(() => {}));

    const { screen } = await renderAppPastOnboarding("/sets/food/boards/home");

    setCommunicationLanguage("es");
    await screen.getByRole("button", { name: "Perfil y ajustes" }).click();
    await screen.getByRole("menuitem", { name: "Ajustes" }).click();
    await screen.getByRole("button", { name: "Idioma y voz" }).click();
    const notice = screen.getByRole("status");
    await expect.element(notice).toHaveTextContent("Traduciendo tableros…");

    translator.create.mockImplementation(() => new Promise(() => {}));
    setCommunicationLanguage("fr");

    await expect
      .element(screen.getByRole("combobox", { name: "Langue" }))
      .toBeVisible();
    await expect.element(notice).not.toBeInTheDocument();
  });

  test("holds the screen wake lock until the user leaves the board", async () => {
    const { locks } = stubWakeLock();
    const { router, screen } = await renderAppPastOnboarding();

    await expect
      .element(screen.getByRole("grid", { name: "Everyday 24" }))
      .toBeVisible();

    await vi.waitFor(() => expect(locks).toHaveLength(1));
    expect(locks[0]?.released).toBe(false);

    await router.navigate("/nonexistent");

    await expect.element(screen.getByText("Page not found")).toBeVisible();
    expect(locks[0]?.released).toBe(true);
  });

  test("client navigation from a board sets the localized not-found title", async () => {
    const { router, screen } = await renderAppPastOnboarding();

    await expect
      .element(screen.getByRole("grid", { name: "Everyday 24" }))
      .toBeVisible();
    expect(document.title).toBe("Everyday 24");

    await router.navigate("/nonexistent");

    await expect.element(screen.getByText("Page not found")).toBeVisible();
    expect(document.title).toBe("Page not found");
    await expect
      .element(screen.getByRole("link", { name: "Go home" }))
      .toHaveAttribute("href", "/");
  });
});
