import {
  importBoardFileFromURL,
  listBoardSummaries,
  starterBoardSet,
} from "@features/library";
import {
  makeOBFBoard,
  resetBoardsDB,
  seedBoardSets,
} from "@features/library/testing";
import {
  DEFAULT_LANGUAGE,
  setCommunicationLanguage,
} from "@shared/language/language-store";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { setTestViewport } from "@shared/testing/viewport";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { beforeEach, describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { BoardSelector } from "./board-selector";

async function renderSelector(boardSetId: string, boardId: string) {
  const boards = await listBoardSummaries(boardSetId);
  const router = createMemoryRouter(
    [
      {
        path: "/sets/:boardSetId/boards/:boardId",
        element: <BoardSelector boards={boards} />,
      },
    ],
    { initialEntries: [`/sets/${boardSetId}/boards/${boardId}`] },
  );

  const screen = await renderWithProviders(<RouterProvider router={router} />);

  return { router, screen };
}

beforeEach(async () => {
  setCommunicationLanguage(DEFAULT_LANGUAGE);
  await resetBoardsDB();
  await seedBoardSets([
    {
      id: "set-1",
      name: "Set",
      rootBoardId: "root",
      boards: [
        makeOBFBoard({ id: "root", name: "Home" }),
        makeOBFBoard({ id: "animals", name: "Animals" }),
        makeOBFBoard({ id: "food", name: "Food" }),
      ],
      assets: [],
    },
  ]);
});

describe("BoardSelector", () => {
  test("axe checks pass for open board selector", async () => {
    const { screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();
    await expect
      .element(screen.getByRole("option", { name: "Home" }))
      .toBeVisible();

    await expectNoA11yViolations(document.body, {
      // Axe's region rule flags the popup portaled outside the app's landmarks.
      rules: { region: { enabled: false } },
      reviewedIncomplete: [
        {
          rule: "aria-hidden-focus",
          cause: "focusable-modal-open",
          selector: "body > [aria-hidden='true']",
          reason:
            "The popup hides the page behind it and traps focus, so the page's controls cannot be reached.",
        },
      ],
    });
  });

  test("names the popup, its search field and its list of boards", async () => {
    const { screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();

    await expect
      .element(screen.getByRole("dialog", { name: "Board" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "Search boards" }))
      .toBeVisible();
    const listbox = screen.getByRole("listbox", { name: "Board" });
    await expect.element(listbox).toBeVisible();
    // A reference to a missing label would fall back to aria-label unnoticed.
    await expect.element(listbox).not.toHaveAttribute("aria-labelledby");
  });

  test("opens the sorted board list with an empty search and current board selected", async () => {
    const { screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();

    await expect.element(screen.getByRole("combobox")).toHaveValue("");
    const items = screen.getByRole("option");
    await expect.element(items.first()).toHaveTextContent("Animals");
    await expect.element(items.nth(1)).toHaveTextContent("Food");
    await expect.element(items.nth(2)).toHaveTextContent("Home");
    await expect
      .element(screen.getByRole("option", { name: "Home" }))
      .toHaveAttribute("aria-selected", "true");
  });

  test("orders numbered boards by their number", async () => {
    await seedBoardSets([
      {
        id: "set-2",
        name: "Animals",
        rootBoardId: "root",
        boards: [
          makeOBFBoard({ id: "root", name: "Animals 10" }),
          makeOBFBoard({ id: "second", name: "Animals 2" }),
        ],
        assets: [],
      },
    ]);
    const { screen } = await renderSelector("set-2", "root");

    await screen.getByRole("button", { name: "Animals 10" }).click();
    const options = screen.getByRole("option");
    await expect.element(options.first()).toHaveAccessibleName("Animals 2");
    await expect.element(options.nth(1)).toHaveAccessibleName("Animals 10");
  });

  test("keeps board targets at least 48px tall on wide screens", async () => {
    await setTestViewport(1280, 800);
    const { screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();

    const options = screen.getByRole("option");
    await expect.element(options.first()).toBeVisible();
    for (const option of options.elements()) {
      expect(option.clientHeight).toBeGreaterThanOrEqual(48);
    }
  });

  test("marks only the current board with a check", async () => {
    const { screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();

    await expect
      .element(
        screen.getByRole("option", { name: "Home" }).getByTestId("CheckIcon"),
      )
      .toBeInTheDocument();
    await expect
      .element(
        screen.getByRole("option", { name: "Food" }).getByTestId("CheckIcon"),
      )
      .not.toBeInTheDocument();
  });

  test("selecting a board navigates, updates the heading and closes the popup", async () => {
    const { router, screen } = await renderSelector("set-1", "root");

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Home" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "Home" }).click();
    await screen.getByRole("option", { name: "Animals" }).click();

    expect(router.state.location.pathname).toBe("/sets/set-1/boards/animals");
    await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Animals" }))
      .toBeVisible();
  });

  test("closes the popup when the current board is clicked", async () => {
    const { router, screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();
    await screen.getByRole("option", { name: "Home" }).click();

    await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/sets/set-1/boards/root");
  });

  test("keeps Tab in search so arrow keys and Enter navigate a scrollable board list", async () => {
    await setTestViewport(640, 320);
    const { router, screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();
    const search = screen.getByRole("combobox");
    await search.click();
    await userEvent.tab();
    await expect.element(search).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");

    expect(router.state.location.pathname).toBe("/sets/set-1/boards/animals");
  });

  test("filters while typing and selects the first match with Enter", async () => {
    const { router, screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();
    await screen.getByRole("combobox").fill("ani");

    await expect
      .element(screen.getByRole("option", { name: "Animals" }))
      .toBeInTheDocument();
    await expect
      .element(screen.getByRole("option", { name: "Food" }))
      .not.toBeInTheDocument();

    await userEvent.keyboard("{Enter}");

    expect(router.state.location.pathname).toBe("/sets/set-1/boards/animals");
  });

  test("Enter opens the exact board even when the current board is a partial match", async () => {
    const { id, rootBoardId } = await importBoardFileFromURL(
      starterBoardSet.url,
    );
    const { screen } = await renderSelector(id, rootBoardId);

    await screen.getByRole("button", { name: starterBoardSet.name }).click();
    const search = screen.getByRole("combobox");
    const results = screen.getByRole("option");
    await search.fill("tim");
    await expect
      .element(results.first())
      .toHaveAccessibleName("More time words");
    await results.first().click();

    await screen.getByRole("button", { name: "More time words" }).click();
    await search.fill("  TIME ");
    await expect.element(results.first()).toHaveAccessibleName("Time");
    await expect
      .element(results.nth(1))
      .toHaveAccessibleName("More time words");
    await expect
      .element(results.nth(1))
      .toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");

    await expect
      .element(screen.getByRole("heading"))
      .toHaveAccessibleName("Time");
  });

  test("finds Everyday 24 boards by full Hebrew spelling and keeps niqqud on the results", async () => {
    setCommunicationLanguage("he");
    const { id, rootBoardId } = await importBoardFileFromURL(
      starterBoardSet.url,
    );
    const { screen } = await renderSelector(id, rootBoardId);

    await screen.getByRole("button", { name: starterBoardSet.name }).click();
    const search = screen.getByRole("combobox");
    for (const [query, name] of [
      ["בית", "בַּיִת"],
      ["בַית", "בַּיִת"],
      ["אוכל", "אוֹכֶל"],
      ["ללמוד", "לִלְמוֹד"],
      ["כיתה", "כִּיתָּה"],
      ["שמיים", "שָׁמַיִים"],
      ["לאכול", "לֶאֱכוֹל"],
      ["ללבוש", "לִלְבּוֹשׁ"],
      ["כיוונים", "כִּיוּוּנִים"],
      ["מילים קטנות", "מִילִּים קְטַנּוֹת"],
      ["עוד מילות זמן", "עוֹד מִילּוֹת זְמַן"],
      ["לצפות בטלוויזיה", "לִצְפּוֹת בַּטֶּלֶווִיזְיָה"],
      ["איברים פרטיים", "אֵיבָרִים פְּרָטִיִּים"],
    ] as const) {
      await search.fill(query);
      await expect
        .element(screen.getByRole("option"))
        .toHaveAccessibleName(name);
    }
  });

  test("updates the search label and empty results when the locale changes", async () => {
    const { screen } = await renderSelector("set-1", "root");

    await screen.getByRole("button", { name: "Home" }).click();
    await screen
      .getByRole("combobox", { name: "Search boards" })
      .fill("no-match");

    await expect.element(screen.getByText("No matching boards")).toBeVisible();

    setCommunicationLanguage("he");

    await expect
      .element(screen.getByText("לא נמצאו לוחות תואמים"))
      .toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "חיפוש לוחות" }))
      .toBeVisible();
  });

  test("Escape closes the board list, restores heading focus and resets search", async () => {
    const { router, screen } = await renderSelector("set-1", "root");
    const button = screen.getByRole("button", { name: "Home" });

    await button.click();
    await screen.getByRole("combobox").fill("ani");
    await userEvent.keyboard("{Escape}");

    await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(button).toHaveFocus();
    expect(router.state.location.pathname).toBe("/sets/set-1/boards/root");

    await button.click();

    await expect.element(screen.getByRole("combobox")).toHaveValue("");
  });

  test("uses translated board names where available and original names elsewhere", async () => {
    await seedBoardSets([
      {
        id: "set-2",
        name: "Set",
        rootBoardId: "root",
        boards: [
          makeOBFBoard({
            id: "root",
            name: "Home",
            strings: { es: { Home: "Inicio" } },
          }),
          makeOBFBoard({ id: "animals", name: "Animals" }),
        ],
        assets: [],
      },
    ]);

    setCommunicationLanguage("es");

    const { screen } = await renderSelector("set-2", "root");

    await screen.getByRole("button", { name: "Inicio" }).click();

    await expect
      .element(screen.getByRole("option", { name: "Animals" }))
      .toBeInTheDocument();
  });

  test("keeps the board name 'constructor' when its translation is missing", async () => {
    await seedBoardSets([
      {
        id: "set-2",
        name: "Set",
        rootBoardId: "root",
        boards: [
          makeOBFBoard({
            id: "root",
            name: "constructor",
            strings: { es: { Home: "Inicio" } },
          }),
        ],
        assets: [],
      },
    ]);

    setCommunicationLanguage("es");

    const { screen } = await renderSelector("set-2", "root");

    await expect
      .element(screen.getByRole("button", { name: "constructor" }))
      .toBeVisible();
  });
});
