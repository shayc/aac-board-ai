import { expect, type Page, test } from "@playwright/test";

function collectPageErrors(page: Page): Error[] {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));

  return errors;
}

async function openStarterBoardSetUnderServiceWorker(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("grid", { name: "First Words" })).toBeVisible();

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

async function openLibrary(page: Page) {
  await page
    .getByRole("button", { name: "Unlock interface" })
    .click({ clickCount: 3 });
  await page.getByRole("button", { name: "Open library" }).click();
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

  await expectBoardUsable(offlinePage, "First Words", "want");
  expect([...startupErrors, ...offlineErrors]).toEqual([]);
});

test("an offline link opens a nested board where tiles enable Speak message", async ({
  context,
  page,
}) => {
  const startupErrors = collectPageErrors(page);
  await openStarterBoardSetUnderServiceWorker(page);
  await page.getByRole("button", { name: "food" }).click();
  await expect(page).toHaveURL(/\/boards\/food$/);
  const foodBoardURL = page.url();

  await page.close();
  await context.setOffline(true);

  const offlinePage = await context.newPage();
  const offlineErrors = collectPageErrors(offlinePage);
  await offlinePage.goto(foodBoardURL);

  await expectBoardUsable(offlinePage, "Food", "water");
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

  await openLibrary(page);
  await page.getByRole("link", { name: "First Words" }).hover();
  await page
    .getByRole("button", { name: "More options for First Words" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const starterDownload = page.waitForResponse("**/boards/first-words.obz");
  await page.getByRole("button", { name: "Delete" }).click();

  const response = await starterDownload;
  expect(response.ok()).toBe(true);
  expect(response.fromServiceWorker()).toBe(true);
  await expect(page.getByRole("link", { name: "First Words" })).toBeVisible();

  await page.getByRole("button", { name: "Close library" }).click();

  await expect(page.getByRole("grid", { name: "First Words" })).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("an offline catalog error leaves tile selection working on the current board", async ({
  context,
  page,
}) => {
  const pageErrors = collectPageErrors(page);
  await openStarterBoardSetUnderServiceWorker(page);
  await context.setOffline(true);

  await openLibrary(page);
  await page.getByRole("button", { name: "Download Quick Core 24" }).click();

  await expect(page.getByRole("alert")).toHaveText(
    'Couldn\'t download board set "Quick Core 24"',
  );
  await expect.poll(() => pageErrors.length).toBe(1);

  await page.getByRole("button", { name: "Close library" }).click();
  await expectBoardUsable(page, "First Words", "want");
});

test("default suggestions can replace a restored draft offline", async ({
  context,
  page,
}) => {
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
  await expect(suggestions).toBeVisible();
  await page.reload();
  await expect(message.getByRole("listitem")).toHaveText(["One", "moment"]);
  await suggestions.getByRole("button", { name: "Hi" }).click();
  await expect(message.getByRole("listitem")).toHaveText(["Hi"]);
});
