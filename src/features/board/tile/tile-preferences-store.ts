import { patchState, useExternalStore } from "@shared/stores/external-store";
import { createPersistedStore } from "@shared/stores/persisted-store";
import { isRecord } from "@shared/utils/is-record";
import { parseBoolean } from "@shared/utils/parse-boolean";
import {
  type ClampedNumberOptions,
  parseClampedNumber,
} from "@shared/utils/parse-clamped-number";
import type { SymbolLabelPlacement } from "../aac-symbol";

export interface TilePreferences {
  saturation: number;
  brightness: number;
  areBordersVisible: boolean;
  labelPlacement: SymbolLabelPlacement;
}

export const TILE_SATURATION: ClampedNumberOptions = {
  min: 0,
  max: 1,
  defaultValue: 1,
};

export const TILE_BRIGHTNESS: ClampedNumberOptions = {
  min: 0.5,
  max: 1,
  defaultValue: 1,
};

export function parseTilePreferences(raw: unknown): TilePreferences {
  const stored: Record<string, unknown> = isRecord(raw) ? raw : {};
  const { labelPlacement } = stored;

  return {
    saturation: parseClampedNumber(stored.saturation, TILE_SATURATION),
    brightness: parseClampedNumber(stored.brightness, TILE_BRIGHTNESS),
    areBordersVisible: parseBoolean(stored.areBordersVisible, false),
    labelPlacement:
      labelPlacement === "bottom" || labelPlacement === "hidden"
        ? labelPlacement
        : "top",
  };
}

const tilePreferencesStore = createPersistedStore<TilePreferences>(
  "tile-preferences",
  parseTilePreferences,
);

export function setTileSaturation(saturation: number): void {
  patchState(tilePreferencesStore, { saturation });
}

export function setTileBrightness(brightness: number): void {
  patchState(tilePreferencesStore, { brightness });
}

export function setTileBordersVisible(areBordersVisible: boolean): void {
  patchState(tilePreferencesStore, { areBordersVisible });
}

export function setTileLabelPlacement(
  labelPlacement: SymbolLabelPlacement,
): void {
  patchState(tilePreferencesStore, { labelPlacement });
}

export function useTilePreferences(): TilePreferences {
  return useExternalStore(tilePreferencesStore);
}
