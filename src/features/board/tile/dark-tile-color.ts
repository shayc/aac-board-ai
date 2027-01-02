// OKLCH hue where yellow turns golden. Hues past it look green when dark.
const YELLOW_HUE = 92;

/**
 * The dark theme's counterpart of a board-defined tile color, as a CSS color.
 * Boards bring any palette, so this is a curve instead of a lookup.
 * `color` must be opaque.
 */
export function darkTileColor(color: string): string {
  // 0 for grays, approaching 1 for vivid colors. Chroma and lightness both
  // follow it, so grays stay gray and no color reaches full intensity.
  const colorfulness = "c / (c + 0.08)";
  // Vivid colors have a low lightness because they are vivid, not because the
  // author chose a dark tile, so chroma counts toward how light a color is.
  // The exponent spreads out pastels, which crowd the light end.
  const paleness = "pow(min(1, l + 0.6 * c), 1.5)";
  // 1 at yellow, fading out before red and green.
  const yellowness = `pow(max(0, cos((h - ${YELLOW_HUE}) * 1deg)), 8)`;

  // Black becomes 0.28, the lightness of an uncolored tile. White becomes 0.48,
  // just light enough for black symbol outlines to keep 3:1 contrast.
  // Colors get 0.07 more, because black outlines fade on many of them without it.
  // Yellow stops looking yellow when dark, so it stays lighter.
  const lightness = `0.28 + ${paleness} * (0.2 + ${colorfulness} * (0.07 + 0.34 * ${yellowness}))`;
  const chroma = `0.22 * ${colorfulness}`;
  // Darkening turns greenish yellows olive, so bend them toward gold.
  const hue = `h - 0.7 * max(0, h - ${YELLOW_HUE}) * ${yellowness}`;

  return `oklch(from ${color} calc(${lightness}) calc(${chroma}) calc(${hue}))`;
}
