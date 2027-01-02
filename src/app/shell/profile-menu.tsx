import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { useEndSide, useStartSide } from "@shared/theme/rtl";
import { AccountCircleIcon, SettingsIcon } from "@shared/ui/icons";
import { useId, useState } from "react";

interface ProfileMenuProps {
  onOpenSettings: () => void;
}

export function ProfileMenu({ onOpenSettings }: ProfileMenuProps) {
  const t = useTranslate();
  const startSide = useStartSide();
  const endSide = useEndSide();
  const menuId = useId();
  const [anchorElement, setAnchorElement] = useState<HTMLElement | null>(null);

  const isOpen = anchorElement !== null;
  const label = t(m.profileMenuLabel);

  function handleClose() {
    setAnchorElement(null);
  }

  function handleSettingsClick() {
    handleClose();
    onOpenSettings();
  }

  return (
    <>
      <Tooltip title={label} placement={startSide}>
        <IconButton
          aria-label={label}
          aria-controls={isOpen ? menuId : undefined}
          aria-haspopup="menu"
          aria-expanded={isOpen ? "true" : undefined}
          size="large"
          onClick={(event) => setAnchorElement(event.currentTarget)}
        >
          <AccountCircleIcon />
        </IconButton>
      </Tooltip>

      <Menu
        id={menuId}
        open={isOpen}
        onClose={handleClose}
        anchorEl={anchorElement}
        anchorOrigin={{ vertical: "bottom", horizontal: endSide }}
        transformOrigin={{ vertical: "top", horizontal: endSide }}
        slotProps={{
          list: { "aria-label": label },
          paper: { sx: { minWidth: 200, mt: 0.5 } },
        }}
      >
        {/* MUI removes its 48px minimum at the sm breakpoint. */}
        <MenuItem
          onClick={handleSettingsClick}
          sx={{ minHeight: { sm: 48 }, marginInline: 1 }}
        >
          <ListItemIcon>
            <SettingsIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t(m.settingsTitle)}</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}
