export const OBZ_EXTENSION = ".obz";
export const OBF_EXTENSION = ".obf";

export const BOARD_FILE_EXTENSIONS_BY_MIME_TYPE: Record<string, string[]> = {
  "application/zip": [OBZ_EXTENSION],
  "application/json": [OBF_EXTENSION],
};

const BOARD_FILE_EXTENSIONS = Object.values(
  BOARD_FILE_EXTENSIONS_BY_MIME_TYPE,
).flat();

export const BOARD_FILE_ACCEPT = [
  ...BOARD_FILE_EXTENSIONS,
  ...Object.keys(BOARD_FILE_EXTENSIONS_BY_MIME_TYPE),
  "application/octet-stream",
].join(",");

export function hasBoardFileExtension(fileName: string): boolean {
  return findBoardFileExtension(fileName) !== undefined;
}

export function stripBoardFileExtension(fileName: string): string {
  const extension = findBoardFileExtension(fileName);

  return extension ? fileName.slice(0, -extension.length) : fileName;
}

function findBoardFileExtension(fileName: string): string | undefined {
  const name = fileName.toLowerCase();

  return BOARD_FILE_EXTENSIONS.find((extension) => name.endsWith(extension));
}
