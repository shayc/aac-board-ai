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

  await page.getByRole("button", { name: "Open library" }).click();
  await page.getByRole("link", { name: "First Words" }).hover();
  await page
    .getByRole("button", { name: "More options for First Words" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete" }).click();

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

  await page.getByRole("button", { name: "Open library" }).click();
  await page.getByRole("button", { name: "Download Quick Core 24" }).click();

  await expect(page.getByRole("alert")).toHaveText(
    'Couldn\'t download board set "Quick Core 24"',
  );
  await expect.poll(() => pageErrors.length).toBe(1);

  await page.getByRole("button", { name: "Close library" }).click();
  await expectBoardUsable(page, "First Words", "want");
});

test("a custom quick phrase appends to a tile and survives an offline reload", async ({
  context,
  page,
}) => {
  await openStarterBoardSetUnderServiceWorker(page);
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.getByRole("button", { name: "Quick phrases" }).click();
  await page.getByRole("textbox", { name: "Phrase 1" }).fill("Good morning");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Add phrase" }).click();
  await page.getByRole("textbox", { name: "Phrase 4" }).fill("Please help");
  await page.getByRole("button", { name: "Delete phrase 2" }).click();
  await page.reload();

  const phrases = page.getByRole("group", { name: "Quick phrases" });
  await expect(phrases.getByRole("button")).toHaveText([
    "Good morning",
    "Thank you",
    "Please help",
  ]);
  await page.getByRole("button", { name: "want" }).click();
  await phrases.getByRole("button", { name: "Good morning" }).click();
  const message = page.getByRole("list", { name: "Message" });
  await expect(message.getByRole("listitem")).toHaveText([
    "want",
    "Good",
    "morning",
  ]);
  await page.reload();
  await expect(message.getByRole("listitem")).toHaveText([
    "want",
    "Good",
    "morning",
  ]);
  await expect(phrases).toBeVisible();
});
