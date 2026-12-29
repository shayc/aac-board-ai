import { menuItemClasses } from "@mui/material/MenuItem";
import Select, { selectClasses } from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { type ReactNode, useId } from "react";
import { drawerMenuItemSx } from "./drawer-layout";

const WRAP_LABEL = { whiteSpace: "normal", overflowWrap: "anywhere" } as const;
const menuListSx = {
  [`& .${menuItemClasses.root}`]: { ...drawerMenuItemSx, ...WRAP_LABEL },
};

interface SettingsSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  action?: ReactNode;
  disabled?: boolean;
}

export function SettingsSelect({
  label,
  value,
  onChange,
  children,
  action,
  disabled,
}: SettingsSelectProps) {
  const labelId = useId();

  return (
    <Stack spacing={1}>
      <Typography id={labelId}>{label}</Typography>
      <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
        <Select
          labelId={labelId}
          value={value}
          disabled={disabled}
          displayEmpty
          onChange={(event) => onChange(event.target.value)}
          size="small"
          fullWidth
          SelectDisplayProps={{
            style: {
              ...WRAP_LABEL,
              paddingBlock: "12.5px",
              // The dropdown icon scales with text, but its default inset is fixed.
              paddingInlineEnd: "calc(1.5em + 8px)",
            },
          }}
          MenuProps={{ slotProps: { list: { sx: menuListSx } } }}
          sx={{
            minWidth: 0,
            // Keep the current value legible even when there are no alternatives.
            [`& .${selectClasses.select}.${selectClasses.disabled}`]: {
              color: "text.secondary",
              WebkitTextFillColor: "currentColor",
            },
          }}
        >
          {children}
        </Select>
        {action}
      </Stack>
    </Stack>
  );
}
