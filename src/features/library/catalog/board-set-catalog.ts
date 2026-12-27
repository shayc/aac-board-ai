import { deriveBoardSetIdFromURL } from "../import/import-from-url";

export interface CatalogBoardSet {
  readonly id: string;
  readonly name: string;
  readonly url: string;
}

const starterURL = `${import.meta.env.BASE_URL}boards/everyday-24.obz`;

export const starterBoardSet: CatalogBoardSet = {
  id: deriveBoardSetIdFromURL(starterURL),
  name: "Everyday 24",
  url: starterURL,
};

export function listDownloadableBoardSets(
  storedBoardSets: readonly { id: string }[],
): CatalogBoardSet[] {
  const isStored = storedBoardSets.some(({ id }) => id === starterBoardSet.id);

  return isStored ? [] : [starterBoardSet];
}
