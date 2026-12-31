import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useUILocale } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { drawerSectionHeadingSx } from "@shared/ui/drawer-layout";
import { SettingsSegments } from "@shared/ui/settings-segments";
import { SettingsSlider } from "@shared/ui/settings-slider";
import { SettingsSwitch } from "@shared/ui/settings-switch";
import like from "./preview/like.svg";
import music from "./preview/music.svg";
import what from "./preview/what.svg";
import { tileColorStyle, tileSx } from "./tile-appearance";
import { TileContent } from "./tile-content";
import {
  setTileBordersVisible,
  setTileBrightness,
  setTileLabelPlacement,
  setTileSaturation,
  TILE_BRIGHTNESS,
  TILE_SATURATION,
  type TilePreferences,
  useTilePreferences,
} from "./tile-preferences-store";

// Ten steps each, so the sliders feel alike despite their different ranges.
const BRIGHTNESS_STEP = 0.05;
const SATURATION_STEP = 0.1;

// Keep the preview available even if Everyday 24 is no longer installed.
const previewTiles = [
  {
    label: m.tilePreviewMusic,
    imageSrc: music,
    backgroundColor: "#fce5d3",
    borderColor: "#db9e70",
  },
  {
    label: m.tilePreviewLike,
    imageSrc: like,
    backgroundColor: "#cef3e5",
    borderColor: "#64b497",
  },
  {
    label: m.tilePreviewWhat,
    imageSrc: what,
    backgroundColor: "#e5d6ff",
    borderColor: "#ac90e0",
    isFolder: true,
  },
];

export function TileSettings() {
  const t = useTranslate();
  const uiLocale = useUILocale();
  const preferences = useTilePreferences();

  const percentFormat = new Intl.NumberFormat(uiLocale, { style: "percent" });

  return (
    <>
      <TilePreview preferences={preferences} />

      <Stack
        spacing={2}
        sx={{
          // Scroll below the preview, with room for focus rings and slider thumbs.
          overflowY: "auto",
          scrollPaddingBlock: "16px",
          mx: -2,
          px: 2,
          mb: -3,
          pb: 3,
        }}
      >
        <SettingsSegments
          label={t(m.tileLabelPlacement)}
          value={preferences.labelPlacement}
          onChange={setTileLabelPlacement}
          options={[
            { value: "top", label: t(m.tileLabelTop) },
            { value: "bottom", label: t(m.tileLabelBottom) },
            { value: "hidden", label: t(m.tileLabelHidden) },
          ]}
        />

        <SettingsSwitch
          label={t(m.tileBorders)}
          checked={preferences.areBordersVisible}
          onChange={setTileBordersVisible}
        />

        <SettingsSlider
          label={t(m.tileBrightness)}
          value={preferences.brightness}
          onChange={setTileBrightness}
          min={TILE_BRIGHTNESS.min}
          max={TILE_BRIGHTNESS.max}
          step={BRIGHTNESS_STEP}
          formatValue={(value) => percentFormat.format(value)}
        />

        <SettingsSlider
          label={t(m.tileSaturation)}
          value={preferences.saturation}
          onChange={setTileSaturation}
          min={TILE_SATURATION.min}
          max={TILE_SATURATION.max}
          step={SATURATION_STEP}
          formatValue={(value) => percentFormat.format(value)}
        />
      </Stack>
    </>
  );
}

interface TilePreviewProps {
  preferences: TilePreferences;
}

function TilePreview({ preferences }: TilePreviewProps) {
  const t = useTranslate();

  return (
    <Box inert>
      <Typography variant="subtitle2" sx={drawerSectionHeadingSx}>
        {t(m.tilePreview)}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 1,
        }}
      >
        {previewTiles.map((tile) => (
          <Box
            key={tile.imageSrc}
            style={tileColorStyle(tile, preferences)}
            sx={(theme) => ({
              ...tileSx(theme),
              height: "auto",
              aspectRatio: "1",
            })}
          >
            <TileContent
              label={t(tile.label)}
              imageSrc={tile.imageSrc}
              labelPlacement={preferences.labelPlacement}
              isFolder={tile.isFolder}
            />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
