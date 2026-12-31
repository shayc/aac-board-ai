import { ChevronRightIcon } from "@shared/ui/icons";
import { AACSymbol, type SymbolLabelPlacement } from "../aac-symbol";
import { folderChevronSx } from "./tile-appearance";

interface TileContentProps {
  label: string;
  imageSrc?: string;
  labelPlacement: SymbolLabelPlacement;
  isFolder?: boolean;
}

export function TileContent({
  label,
  imageSrc,
  labelPlacement,
  isFolder,
}: TileContentProps) {
  return (
    <>
      <AACSymbol
        label={label}
        imageSrc={imageSrc}
        labelPlacement={labelPlacement}
      />
      {isFolder && (
        <ChevronRightIcon
          sx={(theme) => folderChevronSx(theme, labelPlacement)}
        />
      )}
    </>
  );
}
