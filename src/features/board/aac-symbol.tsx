import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import visuallyHidden from "@mui/utils/visuallyHidden";
import { useState } from "react";

export const SYMBOL_LABEL_FONT_SIZE_PROPERTY = "--symbol-label-font-size";
export const SYMBOL_IMAGE_SIZE_PROPERTY = "--symbol-image-size";

export type SymbolLabelPlacement = "top" | "bottom" | "hidden";

interface AACSymbolProps {
  label: string;
  imageSrc?: string;
  labelPlacement?: SymbolLabelPlacement;
  isImageVisible?: boolean;
}

export function AACSymbol({
  label,
  imageSrc,
  labelPlacement = "bottom",
  isImageVisible = true,
}: AACSymbolProps) {
  const [failedImageSrc, setFailedImageSrc] = useState<string>();

  const hasLabel = label.trim() !== "";
  const isImageDisplayed =
    Boolean(imageSrc) &&
    imageSrc !== failedImageSrc &&
    (isImageVisible || !hasLabel);
  const isLabelDisplayed = labelPlacement !== "hidden" || !isImageDisplayed;

  return (
    <Box
      component="span"
      sx={{
        display: "flex",
        flexDirection: labelPlacement === "top" ? "column-reverse" : "column",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        gap: 0.5,
        overflow: "hidden",
        textAlign: "center",
      }}
    >
      {isImageDisplayed && (
        <Box
          component="span"
          sx={{
            position: "relative",
            flexGrow: 1,
            height: `var(${SYMBOL_IMAGE_SIZE_PROPERTY}, 54px)`,
            maxHeight: `var(${SYMBOL_IMAGE_SIZE_PROPERTY}, none)`,
            minHeight: 0,
            aspectRatio: "1 / 1",
          }}
        >
          <Box
            component="img"
            alt=""
            src={imageSrc}
            onError={() => setFailedImageSrc(imageSrc)}
            sx={{
              position: "absolute",
              top: 0,
              insetInlineStart: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              pointerEvents: "none",
            }}
          />
        </Box>
      )}

      {hasLabel && (
        <Typography
          component="span"
          noWrap
          variant={isImageDisplayed ? "body2" : "h5"}
          sx={[
            { flexShrink: 0, lineHeight: 1.2, fontWeight: "fontWeightBold" },
            isImageDisplayed &&
              ((theme) => ({
                fontSize: `var(${SYMBOL_LABEL_FONT_SIZE_PROPERTY}, ${theme.typography.body2.fontSize})`,
              })),
            !isLabelDisplayed && visuallyHidden,
          ]}
        >
          {label}
        </Typography>
      )}
    </Box>
  );
}
