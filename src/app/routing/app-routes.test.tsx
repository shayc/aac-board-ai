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

function unlockInterface(screen: RenderResult, name = "Unlock interface") {
  return screen.getByRole("button", { name }).tripleClick();
}

async function enableScanning(
  screen: RenderResult,
  method: "step" | "auto" = "step",
) {
  await unlockInterface(screen);
  await screen.getByRole("button", { name: "Open settings" }).click();
  await screen.getByRole("button", { name: "Switch access" }).click();
  await screen.getByRole("switch", { name: "Enable switch scanning" }).click();
  if (method === "step") {
    await screen.getByRole("radio", { name: "Step scanning" }).click();
  }
  await screen.getByRole("button", { name: "Close settings" }).click();
  await expect.element(screen.getByRole("grid")).toBeVisible();
}

async function scanToFoodBoard(screen: RenderResult) {
  await userEvent.keyboard("{Space}{Space}{Space}{Enter}{Space}{Space}");
  await expect
    .element(screen.getByRole("button", { name: "food" }))
    .toHaveStyle({ outlineStyle: "solid" });
  await userEvent.keyboard("{Enter}");
  const food = screen.getByRole("grid", { name: "Food" });
  await expect
    .element(food.getByRole("row").last())
    .toHaveStyle({ outlineStyle: "solid" });
  return food;
}

async function scanHome(screen: RenderResult) {
  await userEvent.keyboard("{Space}{Enter}{Space}");
  await expect
    .element(screen.getByRole("button", { name: "Go home" }))
    .toHaveStyle({ outlineStyle: "solid" });
  await userEvent.keyboard("{Enter}");
  const firstWords = screen.getByRole("grid", { name: "First Words" });
  await expect.element(firstWords).toBeVisible();
  return firstWords;
}

function centerX(locator: Locator) {
  const { left, right } = locator.element().getBoundingClientRect();

  return (left + right) / 2;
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

  test("speaks a message built across the starter board and Food", async () => {
    const { screen } = await renderApp();

    await screen.getByRole("button", { name: "Continue" }).click();
    await screen.getByRole("button", { name: "I", exact: true }).click();
    await screen.getByRole("button", { name: "want" }).click();
    await screen.getByRole("button", { name: "food" }).click();

    await expect
      .element(screen.getByRole("grid", { name: "Food" }))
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
      .element(screen.getByRole("grid", { name: "מילים ראשונות" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "אני" }).click();
    await screen.getByRole("button", { name: "רוצה" }).click();
    await screen.getByRole("button", { name: "אוכל" }).click();
    await expect
      .element(screen.getByRole("grid", { name: "אוכל" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "מים" }).click();
    speech.speak.mockClear();
    await screen.getByRole("button", { name: "הקראת המסר" }).click();

    await vi.waitFor(() => {
      expect(speech.spokenTexts()).toEqual(["אני רוצה מים"]);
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

    await unlockInterface(screen, "Desbloquear la interfaz");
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

    await unlockInterface(screen);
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

  test("reuses the board list when navigating within a board set", async () => {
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

  test("keeps the board name centered when the interface unlocks", async () => {
    await setTestViewport(768, 1024);
    const { screen } = await renderAppPastOnboarding();
    const boardName = screen.getByRole("heading", { name: "First Words" });
    const header = screen.getByRole("banner");
    await expect.element(boardName).toBeVisible();
    expect(centerX(boardName)).toBeCloseTo(centerX(header), 0);

    await unlockInterface(screen);

    await expect
      .element(screen.getByRole("button", { name: "Open library" }))
      .toBeVisible();
    expect(centerX(boardName)).toBeCloseTo(centerX(header), 0);
  });

  test("keeps each row and its scan outline in view on a short landscape phone", async () => {
    await setTestViewport(667, 320);
    const { screen } = await renderAppPastOnboarding();
    await expect
      .element(screen.getByRole("grid", { name: "First Words" }))
      .toBeVisible();
    await enableScanning(screen);

    const rows = screen.getByRole("row").all();
    expect(rows).toHaveLength(3);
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

  test("keeps the message row outline below the header on a narrow landscape screen", async () => {
    await setTestViewport(320, 256);
    const { screen } = await renderAppPastOnboarding();
    await enableScanning(screen);
    await userEvent.keyboard("{Space}{Enter}{Enter}{Space}{Space}{Space}");

    const backspace = screen.getByRole("button", { name: "Backspace" });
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

    const food = await scanToFoodBoard(screen);
    await expectScanGroupInView(food, food.getByRole("row").last());
    const firstWords = await scanHome(screen);
    await expectScanGroupInView(
      firstWords,
      screen.getByRole("button", { name: "Backspace" }),
    );
  });

  test("step scanning keeps the folder row across boards and the phone controls after Home", async () => {
    await setTestViewport(375, 667);
    const { screen } = await renderAppPastOnboarding();
    await screen.getByRole("button", { name: "want" }).click();
    await enableScanning(screen);

    await scanToFoodBoard(screen);
    await scanHome(screen);
    await expect
      .element(screen.getByRole("button", { name: "Speak message" }))
      .toHaveStyle({ outlineStyle: "solid" });
    await userEvent.keyboard("{Space}");
    await expect
      .element(screen.getByRole("button", { name: "Backspace" }))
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

  test("step scanning skips the empty controls after Back and wraps from suggestions to the grid", async () => {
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
    const hello = screen.getByRole("button", { name: "Hi" });
    // The board can appear before the scan leaves the empty controls.
    await expect
      .poll(() => hello.element().closest("[data-scan-highlighted]"))
      .not.toBeNull();
    await userEvent.keyboard("{Enter}");
    await expect.element(hello).toHaveStyle({ outlineStyle: "solid" });
    await userEvent.keyboard("{Space}{Space}{Space}{Enter}{Space}");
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

    await unlockInterface(screen);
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

    await unlockInterface(screen);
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

    await unlockInterface(screen);
    setCommunicationLanguage("es");
    await screen.getByRole("button", { name: "Abrir ajustes" }).click();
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

    await unlockInterface(screen);
    setCommunicationLanguage("es");
    await screen.getByRole("button", { name: "Abrir ajustes" }).click();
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
      .element(screen.getByRole("grid", { name: "First Words" }))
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
      .element(screen.getByRole("grid", { name: "First Words" }))
      .toBeVisible();
    expect(document.title).toBe("First Words");

    await router.navigate("/nonexistent");

    await expect.element(screen.getByText("Page not found")).toBeVisible();
    expect(document.title).toBe("Page not found");
    await expect
      .element(screen.getByRole("link", { name: "Go home" }))
      .toHaveAttribute("href", "/");
  });
});
