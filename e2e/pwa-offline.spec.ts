import { expect, type Page, test } from "@playwright/test";

function collectPageErrors(page: Page): Error[] {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));

  return errors;
}

async function openStarterBoardSetUnderServiceWorker(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("grid", { name: "Everyday 24" })).toBeVisible();

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(
      () => page.evaluate(() => navigator.serviceWorker.controller !== null),
      { timeout: 15_000 },
    )
    .toBe(true);
}

async function expectBoardUsable(
  page: Page,
  boardName: string,
  tileName: string,
) {
  await expect(page.getByRole("grid", { name: boardName })).toBeVisible();

  const playMessageButton = page.getByRole("button", { name: "Speak message" });
  await expect(playMessageButton).toBeDisabled();

  await page.getByRole("button", { name: tileName }).click();
  await expect(playMessageButton).toBeEnabled();
}

test("a stored board opens offline and tile selection enables Speak message", async ({
  context,
  page,
}) => {
  const startupErrors = collectPageErrors(page);
  await openStarterBoardSetUnderServiceWorker(page);

  await page.close();
  await context.setOffline(true);

  const offlinePage = await context.newPage();
  const offlineErrors = collectPageErrors(offlinePage);
  await offlinePage.goto("/");

  await expectBoardUsable(offlinePage, "Everyday 24", "want");
  expect([...startupErrors, ...offlineErrors]).toEqual([]);
});

test("an offline link opens a nested board where tiles enable Speak message", async ({
  context,
  page,
}) => {
  const startupErrors = collectPageErrors(page);
  await openStarterBoardSetUnderServiceWorker(page);
  await page.getByRole("button", { name: "eat" }).click();
  await expect(page).toHaveURL(/\/boards\/1_406$/);
  const eatBoardURL = page.url();

  await page.close();
  await context.setOffline(true);

  const offlinePage = await context.newPage();
  const offlineErrors = collectPageErrors(offlinePage);
  await offlinePage.goto(eatBoardURL);

  await expectBoardUsable(offlinePage, "Eat", "water");
  expect([...startupErrors, ...offlineErrors]).toEqual([]);
});

test("a draft and its symbol survive an offline reload", async ({
  context,
  page,
}) => {
  const pageErrors = collectPageErrors(page);
  await openStarterBoardSetUnderServiceWorker(page);
  await page.getByRole("button", { name: "want" }).click();
  await context.setOffline(true);

  await page.reload();

  const message = page.getByRole("list", { name: "Message" });
  await expect(message.getByRole("listitem")).toHaveText(["want"]);
  await expect(message.locator("img")).not.toHaveJSProperty("naturalWidth", 0);
  expect(pageErrors).toEqual([]);
});

test("deleting the last board set offline restores the starter board set", async ({
  context,
  page,
}) => {
  const pageErrors = collectPageErrors(page);
  await openStarterBoardSetUnderServiceWorker(page);
  await context.setOffline(true);

  await page.getByRole("button", { name: "Open library" }).click();
  await page.getByRole("link", { name: "Everyday 24" }).hover();
  await page
    .getByRole("button", { name: "More options for Everyday 24" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const starterDownload = page.waitForResponse("**/boards/everyday-24.obz");
  await page.getByRole("button", { name: "Delete" }).click();

  const response = await starterDownload;
  expect(response.ok()).toBe(true);
  expect(response.fromServiceWorker()).toBe(true);
  await expect(page.getByRole("link", { name: "Everyday 24" })).toBeVisible();

  await page.getByRole("button", { name: "Close library" }).click();

  await expect(page.getByRole("grid", { name: "Everyday 24" })).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("an offline file import error leaves tile selection working on the current board", async ({
  context,
  page,
}) => {
  const pageErrors = collectPageErrors(page);
  await openStarterBoardSetUnderServiceWorker(page);
  await context.setOffline(true);

  await page.getByRole("button", { name: "Open library" }).click();
  await expect(page.getByRole("button", { name: /^Download / })).toHaveCount(0);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import board files" }).click();
  await (
    await chooser
  ).setFiles({
    name: "invalid.obz",
    mimeType: "application/zip",
    buffer: Buffer.from("invalid"),
  });

  await expect(page.getByRole("alert")).toHaveText(
    "Couldn't import board file",
  );
  await expect.poll(() => pageErrors.length).toBe(1);

  await page.getByRole("button", { name: "Close library" }).click();
  await expectBoardUsable(page, "Everyday 24", "want");
});

test("suggestions can replace a restored draft offline", async ({
  context,
  page,
}) => {
  // Playwright's Chromium has no built-in AI, so stand in for a downloaded model.
  await page.addInitScript(() => {
    Object.assign(globalThis, {
      Rewriter: {
        availability: () => Promise.resolve("available"),
        create: () =>
          Promise.resolve({
            rewrite: () => Promise.resolve("Good day"),
            destroy: () => undefined,
          }),
      },
    });
  });
  await openStarterBoardSetUnderServiceWorker(page);
  await context.setOffline(true);
  await page.reload();

  const suggestions = page.getByRole("group", { name: "Suggestions" });
  await expect(suggestions.getByRole("button")).toHaveText([
    "Hi",
    "One moment",
    "Thank you",
  ]);
  await suggestions.getByRole("button", { name: "One moment" }).click();
  const message = page.getByRole("list", { name: "Message" });
  await expect(message.getByRole("listitem")).toHaveText(["One", "moment"]);
  await page.reload();
  await expect(message.getByRole("listitem")).toHaveText(["One", "moment"]);
  await suggestions.getByRole("button", { name: "Good day" }).click();
  await expect(message.getByRole("listitem")).toHaveText(["Good", "day"]);
});
