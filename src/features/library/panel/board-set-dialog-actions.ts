import { buttonClasses } from "@mui/material/Button";

export const boardSetDialogActionsSx = {
  flexWrap: "wrap",
  rowGap: 1,
  pt: 1,
  px: 1.5,
  pb: 1.5,
  [`& .${buttonClasses.root}`]: {
    minHeight: 48,
    px: 2,
    fontSize: "1rem",
    lineHeight: 22 / 16,
    fontWeight: "fontWeightBold",
    overflowWrap: "anywhere",
  },
};
