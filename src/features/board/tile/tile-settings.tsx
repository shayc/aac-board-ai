import { m } from "@paraglide/messages.js";
import { useUILocale } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { SettingsSegments } from "@shared/ui/settings-segments";
import { SettingsSlider } from "@shared/ui/settings-slider";
import { SettingsSwitch } from "@shared/ui/settings-switch";
import {
  setTileBordersVisible,
  setTileBrightness,
  setTileLabelPlacement,
  setTileSaturation,
  TILE_BRIGHTNESS,
  TILE_SATURATION,
  useTilePreferences,
} from "./tile-preferences-store";

// Ten steps each, so the sliders feel alike despite their different ranges.
const BRIGHTNESS_STEP = 0.05;
const SATURATION_STEP = 0.1;

export function TileSettings() {
  const t = useTranslate();
  const uiLocale = useUILocale();
  const { saturation, brightness, areBordersVisible, labelPlacement } =
    useTilePreferences();

  const percentFormat = new Intl.NumberFormat(uiLocale, { style: "percent" });

  return (
    <>
      <SettingsSegments
        label={t(m.tileLabelPlacement)}
        value={labelPlacement}
        onChange={setTileLabelPlacement}
        options={[
          { value: "top", label: t(m.tileLabelTop) },
          { value: "bottom", label: t(m.tileLabelBottom) },
          { value: "hidden", label: t(m.tileLabelHidden) },
        ]}
      />

      <SettingsSwitch
        label={t(m.tileBorders)}
        checked={areBordersVisible}
        onChange={setTileBordersVisible}
      />

      <SettingsSlider
        label={t(m.tileBrightness)}
        value={brightness}
        onChange={setTileBrightness}
        min={TILE_BRIGHTNESS.min}
        max={TILE_BRIGHTNESS.max}
        step={BRIGHTNESS_STEP}
        formatValue={(value) => percentFormat.format(value)}
      />

      <SettingsSlider
        label={t(m.tileSaturation)}
        value={saturation}
        onChange={setTileSaturation}
        min={TILE_SATURATION.min}
        max={TILE_SATURATION.max}
        step={SATURATION_STEP}
        formatValue={(value) => percentFormat.format(value)}
      />
    </>
  );
}
