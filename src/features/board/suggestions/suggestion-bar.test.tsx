import { expectNoA11yViolations } from "@shared/testing/axe";
import { renderWithProviders } from "@shared/testing/render-with-providers";
import type { ComponentProps } from "react";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { showClassicScrollbars } from "../testing/show-classic-scrollbars";
import { SuggestionBar } from "./suggestion-bar";
import type { SuggestionStatus } from "./suggestion-status";

type SuggestionBarProps = ComponentProps<typeof SuggestionBar>;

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

function makeAIProps(
  status: SuggestionStatus,
  phrases: readonly string[] = [],
) {
  return {
    ...makeProps({ phrases }),
    ai: { status, onEnable: vi.fn() },
  };
}

describe("SuggestionBar", () => {
  test("axe checks pass for suggestions with the Enable button", async () => {
    const props = makeAIProps({ kind: "not-enabled" }, ["Hello", "Goodbye"]);
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    await expect
      .element(screen.getByRole("button", { name: "Hello" }))
      .toBeVisible();

    await expectNoA11yViolations(screen.container);
  });

  test("axe checks pass for suggestions while more phrases are pending", async () => {
    const props = makeAIProps({ kind: "pending" }, ["Hello"]);
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    await expect
      .element(screen.getByTestId("suggestions-pending"))
      .toBeVisible();

    await expectNoA11yViolations(screen.container);
  });

  test("shows the pending dots only while a source is still answering", async () => {
    const props = makeAIProps({ kind: "pending" });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    await expect
      .element(screen.getByTestId("suggestions-pending"))
      .toBeVisible();

    await screen.rerender(
      <SuggestionBar {...makeAIProps({ kind: "idle" }, ["Hello"])} />,
    );

    await expect
      .element(screen.getByTestId("suggestions-pending"))
      .not.toBeInTheDocument();
  });

  test("pending dots hide and reappear when the first suggestion arrives", async () => {
    const props = makeAIProps({ kind: "pending" });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);
    const dots = screen.getByTestId("suggestions-pending");
    await expect.element(dots, { timeout: 3000 }).toHaveStyle({ opacity: "1" });

    await screen.rerender(<SuggestionBar {...props} phrases={["Hello"]} />);

    await expect.element(dots).toHaveStyle({ opacity: "0" });
    await expect.element(dots, { timeout: 3000 }).toHaveStyle({ opacity: "1" });
  });

  test("axe checks pass for suggestion error state", async () => {
    const screen = await renderWithProviders(
      <SuggestionBar {...makeAIProps({ kind: "failed" })} />,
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
      const props = makeAIProps({ kind: "not-enabled" }, ["Hello"]);
      const screen = await renderWithProviders(<SuggestionBar {...props} />);

      await userEvent.tab();
      await expect
        .element(screen.getByRole("button", { name: "Hello" }))
        .toHaveFocus();
      await userEvent.keyboard(`{${key}}`);
      expect(props.onPhraseSelect).toHaveBeenCalledExactlyOnceWith(
        "Hello",
        "en",
      );

      await userEvent.tab();
      await expect
        .element(screen.getByRole("button", { name: "Enable AI suggestions" }))
        .toHaveFocus();
      await userEvent.keyboard(`{${key}}`);
      expect(props.ai.onEnable).toHaveBeenCalledOnce();
    },
  );

  test.each(["ltr", "rtl"])(
    "keeps the first phrase visible before Enable and scrolls to Enable on Tab in %s",
    async (dir) => {
      const props = makeAIProps({ kind: "not-enabled" }, ["I want it."]);
      const screen = await renderWithProviders(
        <div dir={dir} style={{ width: 164 }}>
          <SuggestionBar {...props} />
        </div>,
      );
      const group = screen.getByRole("group", { name: "Suggestions" });
      const phrase = group
        .getByRole("button", { name: "I want it." })
        .element();
      const enable = group.getByRole("button", {
        name: "Enable AI suggestions",
      });
      const viewport = group.element().getBoundingClientRect();
      const initial = phrase.getBoundingClientRect();
      expect(initial.left).toBeGreaterThanOrEqual(viewport.left);
      expect(initial.right).toBeLessThanOrEqual(viewport.right);

      phrase.focus();
      await userEvent.tab();
      await expect.element(enable).toHaveFocus();
      const bounds = enable.element().getBoundingClientRect();
      // Scroll offsets round to pixels while text widths can be fractional.
      const end = dir === "rtl" ? "left" : "right";
      expect(Math.abs(bounds[end] - viewport[end])).toBeLessThanOrEqual(1);
      expect(bounds.width).toBeLessThanOrEqual(viewport.width);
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

  test("fits three full touch targets and two grid gaps without scrolling", async () => {
    const props = makeProps({ phrases: ["I", "a", "it"] });
    const screen = await renderWithProviders(
      <div style={{ width: 160 }}>
        <SuggestionBar {...props} />
      </div>,
    );
    const group = screen.getByRole("group", { name: "Suggestions" });
    const row = group.element();
    expect(row.scrollWidth).toBe(row.clientWidth);
    for (const button of group.getByRole("button").all()) {
      expect(
        button.element().getBoundingClientRect().width,
      ).toBeGreaterThanOrEqual(48);
    }
  });

  test.each(["ltr", "rtl"])(
    "lets the row scroll through long phrases and focuses their start in %s",
    async (dir) => {
      const phrases =
        dir === "rtl"
          ? ["אני רוצה יוגורט עם תותים", "אני רוצה יוגורט עם אוכמניות"]
          : [
              "I want yogurt with strawberries.",
              "I want yogurt with blueberries.",
            ];
      const screen = await renderWithProviders(
        <div dir={dir} style={{ width: 120 }}>
          <SuggestionBar {...makeProps({ phrases })} />
        </div>,
      );
      const group = screen
        .getByRole("group", { name: "Suggestions" })
        .element();
      const buttons = screen.getByRole("button");
      const first = buttons.first();
      const second = buttons.last();
      const viewport = group.getBoundingClientRect();
      const start = dir === "rtl" ? "right" : "left";
      const initial = first.element().getBoundingClientRect();
      expect(initial.width).toBeGreaterThan(viewport.width);

      first.element().focus();
      await userEvent.tab();
      await expect.element(second).toHaveFocus();
      const bounds = second.element().getBoundingClientRect();
      expect(bounds.width).toBeGreaterThan(viewport.width);
      expect(bounds[start]).toBeCloseTo(initial[start], 0);

      second.element().scrollIntoView({ inline: "end" });
      const end = dir === "rtl" ? "left" : "right";
      const edge = second.element().getBoundingClientRect()[end];
      expect(Math.abs(edge - viewport[end])).toBeLessThanOrEqual(1);

      await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
      await expect.element(first).toHaveFocus();
      expect(first.element().getBoundingClientRect()[start]).toBeCloseTo(
        initial[start],
        0,
      );

      // WebKit needs the key held until native scrolling starts.
      const arrow = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
      await userEvent.keyboard(`{${arrow}>}`);
      try {
        await expect.poll(() => Math.abs(group.scrollLeft)).toBeGreaterThan(0);
        await expect.element(first).toHaveFocus();
      } finally {
        await userEvent.keyboard(`{/${arrow}}`);
      }
    },
  );

  test.each([266, 288])(
    "keeps the full focus ring visible when tabbing between phrases in a %ipx row",
    async (width) => {
      showClassicScrollbars();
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
        const { outlineWidth, outlineOffset } = getComputedStyle(
          button.element(),
        );
        const reach = parseFloat(outlineWidth) + parseFloat(outlineOffset);
        const viewport = group.getBoundingClientRect();
        expect(buttonBounds.height).toBe(48);
        expect(parseFloat(outlineWidth)).toBeGreaterThanOrEqual(2);
        expect(buttonBounds.left - viewport.left).toBeGreaterThanOrEqual(reach);
        expect(viewport.right - buttonBounds.right).toBeGreaterThanOrEqual(
          reach,
        );
        expect(buttonBounds.top - viewport.top).toBeGreaterThanOrEqual(reach);
        const bottomGap =
          viewport.top + group.clientHeight - buttonBounds.bottom;
        expect(bottomGap).toBe(2);
        expect(bottomGap).toBeGreaterThanOrEqual(reach);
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

  test("calls onEnable when the user clicks Enable AI suggestions", async () => {
    const props = makeAIProps({ kind: "not-enabled" });
    const screen = await renderWithProviders(<SuggestionBar {...props} />);

    await screen.getByRole("button", { name: "Enable AI suggestions" }).click();

    expect(props.ai.onEnable).toHaveBeenCalledOnce();
  });

  test("shows download progress while the model downloads", async () => {
    const screen = await renderWithProviders(
      <SuggestionBar {...makeAIProps({ kind: "downloading", percent: 43 })} />,
    );

    await expect
      .element(screen.getByText("Downloading AI model… 43% complete"))
      .toBeVisible();
  });

  test("omits the download percentage while progress is unknown", async () => {
    const screen = await renderWithProviders(
      <SuggestionBar
        {...makeAIProps({ kind: "downloading", percent: null })}
      />,
    );

    await expect
      .element(screen.getByText("Downloading AI model…", { exact: true }))
      .toBeVisible();
  });
});
