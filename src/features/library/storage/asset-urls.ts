import { getAssetBlob } from "./board-content-storage";
import { normalizeAssetPath } from "./normalize-asset-path";

// Immutable assets keep their URLs until set deletion so messages survive navigation.
const urlsByBoardSetId = new Map<string, Map<string, string>>();
const assetKeysByURL = new Map<string, AssetKey>();

export interface AssetKey {
  readonly boardSetId: string;
  readonly path: string;
}

export function findAssetKey(url: string): AssetKey | undefined {
  return assetKeysByURL.get(url);
}

export async function getAssetURL(
  boardSetId: string,
  path: string,
): Promise<string | undefined> {
  const normalizedPath = normalizeAssetPath(path);
  const cachedURL = urlsByBoardSetId.get(boardSetId)?.get(normalizedPath);
  if (cachedURL) {
    return cachedURL;
  }

  const blob = await getAssetBlob(boardSetId, normalizedPath);
  if (!blob) {
    return undefined;
  }

  return ensureAssetURL(boardSetId, normalizedPath, blob);
}

/**
 * Never rejects: a board or message stays usable without a picture or sound
 * that can't be read, so those keys map to undefined. The failures are
 * reported as one error, because one fault that fails every read would
 * otherwise be reported once per asset.
 */
export async function readAssetURLs<Key extends AssetKey>(
  keys: readonly Key[],
  failureMessage: string,
): Promise<Map<Key, string | undefined>> {
  const results = await Promise.allSettled(
    keys.map((key) => getAssetURL(key.boardSetId, key.path)),
  );

  const errors: unknown[] = [];

  for (const result of results) {
    if (result.status === "rejected") {
      errors.push(result.reason);
    }
  }

  const [firstError] = errors;
  if (errors.length > 0) {
    reportError(
      new AggregateError(errors, `${failureMessage}: ${String(firstError)}`, {
        cause: firstError,
      }),
    );
  }

  return new Map(
    keys.map((key, index) => {
      const result = results[index];

      return [key, result?.status === "fulfilled" ? result.value : undefined];
    }),
  );
}

function ensureAssetURL(
  boardSetId: string,
  normalizedPath: string,
  blob: Blob,
): string {
  const urlsByPath =
    urlsByBoardSetId.get(boardSetId) ?? new Map<string, string>();
  urlsByBoardSetId.set(boardSetId, urlsByPath);

  // A concurrent load of the same asset may have finished during the read.
  const existingURL = urlsByPath.get(normalizedPath);
  if (existingURL) {
    return existingURL;
  }

  const url = URL.createObjectURL(blob);
  urlsByPath.set(normalizedPath, url);
  assetKeysByURL.set(url, { boardSetId, path: normalizedPath });

  return url;
}

export function revokeAssetURLsExcept(boardSetIds: ReadonlySet<string>): void {
  for (const [boardSetId, urlsByPath] of urlsByBoardSetId) {
    if (boardSetIds.has(boardSetId)) {
      continue;
    }

    for (const url of urlsByPath.values()) {
      URL.revokeObjectURL(url);
      assetKeysByURL.delete(url);
    }

    urlsByBoardSetId.delete(boardSetId);
  }
}
