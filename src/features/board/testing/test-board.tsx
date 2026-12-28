import useMediaQuery from "@mui/material/useMediaQuery";
import { shortLandscape } from "@shared/theme/short-landscape";
import type { ComponentProps } from "react";
import { CommunicationBoard } from "../communication-board";

export function TestBoard(props: ComponentProps<typeof CommunicationBoard>) {
  const landscape = useMediaQuery(shortLandscape);
  const { id, name } = props.board;
  const controls = {
    boards: [{ id, name: name || id, translatedNames: {} }],
    libraryButton: null,
    settingsButton: null,
  };
  return (
    <CommunicationBoard
      {...props}
      landscape={landscape ? controls : undefined}
    />
  );
}
