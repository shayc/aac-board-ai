import { expect, test } from "@playwright/test";

test.use({
  launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
  viewport: { width: 615, height: 823 },
});

test("the horizontal scrollbar disappears when all six columns fit", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue" }).click();
  const scroller = page
    .getByRole("grid", { name: "Everyday 24" })
    .locator("..");
  const measure = () =>
    scroller.evaluate((element: HTMLElement) => ({
      overflows: element.scrollWidth > element.clientWidth,
      hasScrollbar: element.offsetHeight > element.clientHeight,
    }));

  // Six 88px tiles, five 8px gaps and two 24px margins need 616px.
  await expect.poll(measure).toEqual({ overflows: true, hasScrollbar: true });
  await page.setViewportSize({ width: 616, height: 823 });
  await expect.poll(measure).toEqual({ overflows: false, hasScrollbar: false });
});
