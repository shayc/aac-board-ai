import { renderWithProviders } from "@shared/testing/render-with-providers";
import { assert, describe, expect, test, vi } from "vitest";
import { SettingsRadioGroup } from "./settings-radio-group";

type Size = "small" | "large";

const SIZE_OPTIONS = [
  { value: "small", label: "Small" },
  { value: "large", label: "Large" },
] as const;

describe("SettingsRadioGroup", () => {
  test("reports the value of the option that is selected", async () => {
    const onChange = vi.fn<(size: Size) => void>();
    const screen = await renderWithProviders(
      <SettingsRadioGroup
        label="Size"
        value="small"
        onChange={onChange}
        options={SIZE_OPTIONS}
      />,
    );

    await screen.getByRole("radio", { name: "Large" }).click();

    expect(onChange).toHaveBeenCalledExactlyOnceWith("large");
  });

  test("ignores a radio whose value is not one of the options", async () => {
    const onChange = vi.fn<(size: Size) => void>();
    const screen = await renderWithProviders(
      <SettingsRadioGroup
        label="Size"
        value="small"
        onChange={onChange}
        options={SIZE_OPTIONS}
      />,
    );

    const large = screen.getByRole("radio", { name: "Large" }).element();
    assert(large instanceof HTMLInputElement);
    large.value = "huge";
    large.click();

    expect(onChange).not.toHaveBeenCalled();
  });
});
