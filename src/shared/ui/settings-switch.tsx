import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormHelperText from "@mui/material/FormHelperText";
import Switch from "@mui/material/Switch";
import { useId } from "react";

interface SettingsSwitchProps {
  label: string;
  helperText?: string;
  checked: boolean;
  disabled?: boolean;
  "aria-describedby"?: string;
  onChange: (checked: boolean) => void;
}

export function SettingsSwitch({
  label,
  helperText,
  checked,
  disabled,
  "aria-describedby": describedBy,
  onChange,
}: SettingsSwitchProps) {
  const helperTextId = useId();

  return (
    <FormControl disabled={disabled}>
      <FormControlLabel
        label={label}
        control={
          <Switch
            edge="end"
            slotProps={{
              input: {
                "aria-describedby": helperText ? helperTextId : describedBy,
              },
            }}
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
          />
        }
        labelPlacement="start"
        sx={{ justifyContent: "space-between", minHeight: 48, m: 0 }}
      />
      {helperText && (
        <FormHelperText id={helperTextId} sx={{ mx: 0, typography: "body2" }}>
          {helperText}
        </FormHelperText>
      )}
    </FormControl>
  );
}
