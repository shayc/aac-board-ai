import { createServer, type Server } from "node:http";
import { expect, type Page, test } from "@playwright/test";

const IMAGE_HOST_PORT = 4174;
const IMAGE_HOST = `http://127.0.0.1:${IMAGE_HOST_PORT}`;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

let imageHost: Server;
let requestCountByPath: Map<string, number>;

// Behaves like the symbol hosts boards point at: the CORS header is sent only
// to a request that names its origin, and nothing says the two answers differ.
test.beforeEach(async () => {
  requestCountByPath = new Map();
  imageHost = createServer((request, response) => {
    const path = request.url ?? "";
    const requestCount = (requestCountByPath.get(path) ?? 0) + 1;
    requestCountByPath.set(path, requestCount);

    const allowsCORS = path.startsWith("/cors/") && request.headers.origin;
    const headers = {
      "Last-Modified": "Thu, 11 May 2017 06:56:36 GMT",
      ...(allowsCORS && { "Access-Control-Allow-Origin": "*" }),
    };

    if (path.includes("fails-once") && requestCount === 1) {
      response.writeHead(503, headers).end();

      return;
    }

    response.writeHead(200, { ...headers, "Content-Type": "image/png" });
    response.end(PNG);
  });

  await new Promise<void>((resolve) => {
    imageHost.listen(IMAGE_HOST_PORT, "127.0.0.1", resolve);
  });
});

test.afterEach(async () => {
  await new Promise((resolve) => {
    imageHost.close(resolve);
  });
});

async function openBoardWithRemotePicture(page: Page, imagePath: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(
      () => page.evaluate(() => navigator.serviceWorker.controller !== null),
      { timeout: 15_000 },
    )
    .toBe(true);

  await page.getByRole("button", { name: "Open library" }).click();
  const fileChooserOpened = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import board files" }).click();
  const fileChooser = await fileChooserOpened;
  await fileChooser.setFiles({
    name: "remote-picture.obf",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(boardWithRemotePicture(imagePath))),
  });

  await page.getByRole("link", { name: "Remote picture" }).click();
  await page.getByRole("button", { name: "Close library" }).click();
  await expect(
    page.getByRole("grid", { name: "Remote picture" }),
  ).toBeVisible();
}

function boardWithRemotePicture(imagePath: string) {
  return {
    format: "open-board-0.1",
    id: "remote-picture",
    locale: "en",
    name: "Remote picture",
    buttons: [{ id: "1", label: "hello", image_id: "picture" }],
    grid: { rows: 1, columns: 1, order: [["1"]] },
    images: [
      {
        id: "picture",
        url: `${IMAGE_HOST}${imagePath}`,
        content_type: "image/png",
        width: 1,
        height: 1,
      },
    ],
    sounds: [],
  };
}

function tilePicture(page: Page) {
  return page.getByRole("button", { name: "hello" }).locator("img");
}

test("a remote picture whose host failed once loads again and stays offline", async ({
  context,
  page,
}) => {
  await openBoardWithRemotePicture(page, "/cors/fails-once.png");
  await expect(tilePicture(page)).not.toHaveJSProperty("naturalWidth", 0);

  await page.reload();
  await expect(tilePicture(page)).not.toHaveJSProperty("naturalWidth", 0);

  await context.setOffline(true);
  await page.reload();

  await expect(tilePicture(page)).not.toHaveJSProperty("naturalWidth", 0);
  // Still the CORS request: the plain one would be the browser's own stored
  // copy, which the service worker neither verified nor keeps.
  await expect(tilePicture(page)).toHaveJSProperty("crossOrigin", "anonymous");
});

test("a remote picture from a host without CORS headers still shows", async ({
  page,
}) => {
  await openBoardWithRemotePicture(page, "/plain/picture.png");

  await expect(tilePicture(page)).not.toHaveJSProperty("naturalWidth", 0);
});
