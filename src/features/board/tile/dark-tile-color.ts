const YELLOW_HUE = 92;
const GOLD_HUE = 86;

/** The dark theme's version of a board's tile color. `color` must be opaque. */
export function darkTileColor(color: string): string {
  // 0 for grays, so they stay gray.
  const colorfulness = "c / (c + 0.08)";
  // Vivid colors look lighter than their lightness value, so chroma adds to it.
  const apparentLightness = "pow(min(1, l + 0.6 * c), 1.5)";
  const yellowness = `pow(max(0, cos((h - ${YELLOW_HUE}) * 1deg)), 8)`;

  // Black tiles match uncolored ones. White and pastel tiles stay just light
  // enough to show black symbols. Yellow is a little lighter so it doesn't look
  // brown, but dark enough for the same white label as other tiles.
  const lightness = `0.28 + ${apparentLightness} * (0.2 + ${colorfulness} * (0.07 + 0.04 * ${yellowness}))`;
  // Dark yellow looks heavier than other hues at the same chroma.
  const chroma = `0.22 * ${colorfulness} * (1 - 0.2 * ${yellowness})`;
  // Yellow looks olive when dark, so bend it toward gold.
  const hue = `h - 0.8 * max(0, h - ${GOLD_HUE}) * ${yellowness}`;

  return `oklch(from ${color} calc(${lightness}) calc(${chroma}) calc(${hue}))`;
}
