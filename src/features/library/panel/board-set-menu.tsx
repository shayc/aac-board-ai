import Divider from "@mui/material/Divider";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { drawerMenuItemSx } from "@shared/ui/drawer-layout";
import { DeleteIcon, FileExportIcon, InfoIcon } from "@shared/ui/icons";

interface BoardSetMenuProps {
  id: string;
  anchorElement: HTMLElement | undefined;
  onClose: () => void;
  onShowInfo: () => void;
  onExport: () => void;
  onRequestDelete: () => void;
}

export function BoardSetMenu({
  id,
  anchorElement,
  onClose,
  onShowInfo,
  onExport,
  onRequestDelete,
}: BoardSetMenuProps) {
  const t = useTranslate();

  return (
    <Menu
      id={id}
      open={Boolean(anchorElement)}
      onClose={onClose}
      anchorEl={anchorElement}
    >
      <MenuItem onClick={onShowInfo} sx={drawerMenuItemSx}>
        <ListItemIcon>
          <InfoIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>{t(m.libraryInfo)}</ListItemText>
      </MenuItem>

      <MenuItem onClick={onExport} sx={drawerMenuItemSx}>
        <ListItemIcon>
          <FileExportIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>{t(m.libraryExport)}</ListItemText>
      </MenuItem>

      <Divider />

      <MenuItem
        onClick={onRequestDelete}
        sx={{ ...drawerMenuItemSx, color: "error.main" }}
      >
        <ListItemIcon sx={{ color: "inherit" }}>
          <DeleteIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>{t(m.libraryDelete)}</ListItemText>
      </MenuItem>
    </Menu>
  );
}
