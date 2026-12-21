import { setCommunicationLanguage } from "@shared/language/language-store";
import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import { setTestViewport } from "@shared/testing/viewport";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { SuggestionBar, type SuggestionBarProps } from "./suggestion-bar";
import type { SuggestionStatus } from "./suggestion-status";

function makeProps(
  overrides: Partial<SuggestionBarProps> = {},
): SuggestionBarProps {
  return {
    phrases: [],
    language: "en",
    onPhraseSelect: vi.fn(),
    ...overrides,
  };
}

function makeAI(status: SuggestionStatus) {
  return { status, onEnable: vi.fn() };
}

describe("SuggestionBar", () => {
  test("axe checks pass for suggestions with the Enable button", async () => {
    const props = makeProps({
      ai: makeAI({ kind: "not-enabled" }),
      phrases: ["Hello", "Goodbye"],
    });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    await expect
      .element(screen.getByRole("button", { name: "Hello" }))
      .toBeVisible();

    await expectNoA11yViolations(screen.container);
  });

  test("keeps a suggestion readable beside the enable button on a narrow phone", async () => {
    await setTestViewport(320, 568);
    setCommunicationLanguage("fr");
    const props = makeProps({
      ai: makeAI({ kind: "not-enabled" }),
      phrases: ["Encore."],
      language: "fr",
    });
    const screen = await renderWithProviders(
      <div style={{ width: 288 }}>
        <SuggestionBar {...props} />
      </div>,
    );
    const suggestion = screen.getByRole("button", { name: "Encore." });
    const group = screen.getByRole("group", { name: "Suggestions" }).element();
    const button = suggestion.element().getBoundingClientRect();
    const viewport = group.getBoundingClientRect();
    expect(button.left).toBeGreaterThanOrEqual(viewport.left);
    expect(button.right).toBeLessThanOrEqual(viewport.right);
    expect(button.width).toBeGreaterThanOrEqual(48);
    for (const text of ["Activer l’IA", "Encore."]) {
      const label = screen.getByText(text).element();
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    }
    await suggestion.click();
    expect(props.onPhraseSelect).toHaveBeenCalledWith("Encore.", "fr");
  });

  test("axe checks pass for suggestions while more phrases are pending", async () => {
    const props = makeProps({
      ai: makeAI({ kind: "pending" }),
      phrases: ["Hello"],
    });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    await expect
      .element(screen.getByTestId("suggestions-pending"))
      .toBeVisible();

    await expectNoA11yViolations(screen.container);
  });

  test("shows the pending dots only while a source is still answering", async () => {
    const props = makeProps({
      ai: makeAI({ kind: "pending" }),
    });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    await expect
      .element(screen.getByTestId("suggestions-pending"))
      .toBeVisible();

    await screen.rerender(
      <SuggestionBar
        {...props}
        ai={makeAI({ kind: "idle" })}
        phrases={["Hello"]}
      />,
    );

    await expect
      .element(screen.getByTestId("suggestions-pending"))
      .not.toBeInTheDocument();
  });

  test("pending dots hide and reappear when the first suggestion arrives", async () => {
    const props = makeProps({
      ai: makeAI({ kind: "pending" }),
    });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    const dots = screen.getByTestId("suggestions-pending");
    await expect.element(dots, { timeout: 3000 }).toHaveStyle({ opacity: "1" });

    await screen.rerender(<SuggestionBar {...props} phrases={["Hello"]} />);

    await expect.element(dots).toHaveStyle({ opacity: "0" });
    await expect.element(dots, { timeout: 3000 }).toHaveStyle({ opacity: "1" });
  });

  test("axe checks pass for suggestion error state", async () => {
    const screen = await renderWithProviders(
      <SuggestionBar
        {...makeProps({
          ai: makeAI({ kind: "failed" }),
        })}
      />,
    );
    await expect
      .element(screen.getByText("Couldn't get suggestions"))
      .toBeVisible();

    await expectNoA11yViolations(screen.container);
  });

  test("selects the clicked phrase", async () => {
    const props = makeProps({ phrases: ["Hello", "Goodbye"] });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);

    await screen.getByRole("button", { name: "Hello" }).click();

    expect(props.onPhraseSelect).toHaveBeenCalledWith("Hello", "en");
    expect(props.onPhraseSelect).toHaveBeenCalledTimes(1);

    await screen.getByRole("button", { name: "Goodbye" }).click();

    expect(props.onPhraseSelect).toHaveBeenCalledWith("Goodbye", "en");
    expect(props.onPhraseSelect).toHaveBeenCalledTimes(2);
  });

  test.each(["Enter", "Space"])(
    "%s activates each focused suggestion button once",
    async (key) => {
      const props = makeProps({
        ai: makeAI({ kind: "not-enabled" }),
        phrases: ["Hello"],
      });
      const screen = await renderWithProviders(<SuggestionBar {...props} />);

      await userEvent.tab();
      await expect
        .element(screen.getByRole("button", { name: "Enable AI" }))
        .toHaveFocus();
      await userEvent.keyboard(`{${key}}`);
      expect(props.ai?.onEnable).toHaveBeenCalledOnce();

      await userEvent.tab();
      await expect
        .element(screen.getByRole("button", { name: "Hello" }))
        .toHaveFocus();
      await userEvent.keyboard(`{${key}}`);
      expect(props.onPhraseSelect).toHaveBeenCalledExactlyOnceWith(
        "Hello",
        "en",
      );
    },
  );

  test("marks each phrase with the language it is written in", async () => {
    const props = makeProps({ phrases: ["Hola"], language: "es" });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);

    await expect
      .element(screen.getByRole("button", { name: "Hola" }))
      .toHaveAttribute("lang", "es");
  });

  test("groups suggested phrases under the Suggestions label", async () => {
    const props = makeProps({ phrases: ["Hello", "Goodbye"] });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    const suggestions = screen.getByRole("group", { name: "Suggestions" });

    await expect.element(suggestions.getByRole("button")).toHaveLength(2);
  });

  test.each([266, 288])(
    "keeps the full focus ring visible when tabbing between phrases in a %ipx row",
    async (width) => {
      const props = makeProps({
        phrases: ["I want more.", "I'd like more.", "More, please."],
      });
      const screen = await renderWithProviders(
        <div style={{ width }}>
          <SuggestionBar {...props} />
        </div>,
      );
      const group = screen
        .getByRole("group", { name: "Suggestions" })
        .element();
      expect(group.scrollWidth).toBeGreaterThan(group.clientWidth);

      for (const phrase of props.phrases) {
        const button = screen.getByRole("button", { name: phrase });
        await userEvent.tab();

        await expect.element(button).toHaveFocus();
        const buttonBounds = button.element().getBoundingClientRect();
        const viewport = group.getBoundingClientRect();
        expect(buttonBounds.left - viewport.left).toBeGreaterThanOrEqual(4);
        expect(viewport.right - buttonBounds.right).toBeGreaterThanOrEqual(4);
        expect(buttonBounds.top - viewport.top).toBeGreaterThanOrEqual(4);
        expect(viewport.bottom - buttonBounds.bottom).toBeGreaterThanOrEqual(4);
      }
    },
  );

  test("exposes no suggestion group while there are no phrases", async () => {
    const screen = await renderWithProviders(
      <SuggestionBar {...makeProps()} />,
    );

    await expect
      .element(screen.getByRole("group", { name: "Suggestions" }))
      .not.toBeInTheDocument();
  });

  test("calls onEnable when the user clicks Enable AI", async () => {
    const props = makeProps({
      ai: makeAI({ kind: "not-enabled" }),
    });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);

    await screen.getByRole("button", { name: "Enable AI" }).click();

    expect(props.ai?.onEnable).toHaveBeenCalledOnce();
  });

  test("shows download progress while the model downloads", async () => {
    const screen = await renderWithProviders(
      <SuggestionBar
        {...makeProps({
          ai: makeAI({ kind: "downloading", percent: 43 }),
        })}
      />,
    );

    await expect
      .element(screen.getByText("Downloading AI model… 43% complete"))
      .toBeVisible();
  });

  test("omits the download percentage while progress is unknown", async () => {
    const screen = await renderWithProviders(
      <SuggestionBar
        {...makeProps({
          ai: makeAI({ kind: "downloading", percent: null }),
        })}
      />,
    );

    await expect
      .element(screen.getByText("Downloading AI model…", { exact: true }))
      .toBeVisible();
  });
});
