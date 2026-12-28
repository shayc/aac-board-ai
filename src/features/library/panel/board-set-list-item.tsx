import IconButton from "@mui/material/IconButton";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import Tooltip from "@mui/material/Tooltip";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { useEndSide } from "@shared/theme/rtl";
import { selectedOptionStyle } from "@shared/theme/selected-option";
import { drawerRowSx } from "@shared/ui/drawer-layout";
import { CheckIcon, GridOnIcon, MoreVertIcon } from "@shared/ui/icons";
import { useEffect, useRef } from "react";
import { Link } from "react-router";

interface BoardSetListItemProps {
  name: string;
  to: string;
  isActive: boolean;
  isFocusRequested: boolean;
  openMenuId: string | undefined;
  onMenuOpen: (element: HTMLElement) => void;
}

export function BoardSetListItem({
  name,
  to,
  isActive,
  isFocusRequested,
  openMenuId,
  onMenuOpen,
}: BoardSetListItemProps) {
  const t = useTranslate();
  const endSide = useEndSide();
  const linkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (isFocusRequested) {
      linkRef.current?.focus();
    }
  }, [isFocusRequested]);

  return (
    <ListItem
      disablePadding
      sx={[drawerRowSx, isActive && selectedOptionStyle]}
    >
      <ListItemButton
        ref={linkRef}
        aria-current={isActive ? "true" : undefined}
        component={Link}
        to={to}
        sx={{
          minHeight: "inherit",
          alignSelf: "stretch",
          borderRadius: "inherit",
          gap: 1.5,
          paddingInlineStart: 2,
          paddingInlineEnd: 1,
          overflowWrap: "anywhere",
          fontWeight: "inherit",
        }}
      >
        {isActive ? <CheckIcon /> : <GridOnIcon color="action" />}
        <bdi>{name}</bdi>
      </ListItemButton>
      <Tooltip title={t(m.libraryMoreOptions)} placement={endSide}>
        <IconButton
          size="large"
          sx={{ marginInlineEnd: 0.25 }}
          aria-label={t(m.libraryMoreOptionsFor, { name })}
          aria-controls={openMenuId}
          aria-haspopup="menu"
          aria-expanded={openMenuId !== undefined ? "true" : undefined}
          onClick={(event) => onMenuOpen(event.currentTarget)}
        >
          <MoreVertIcon />
        </IconButton>
      </Tooltip>
    </ListItem>
  );
}
