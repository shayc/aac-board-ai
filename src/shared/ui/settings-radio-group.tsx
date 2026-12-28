import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import { useId } from "react";

interface SettingsRadioOption<Value extends string> {
  value: Value;
  label: string;
}

interface SettingsRadioGroupProps<Value extends string> {
  label: string;
  helperText?: string;
  value: Value;
  onChange: (value: Value) => void;
  options: readonly SettingsRadioOption<Value>[];
}

export function SettingsRadioGroup<Value extends string>({
  label,
  helperText,
  value,
  onChange,
  options,
}: SettingsRadioGroupProps<Value>) {
  const labelId = useId();
  const helperTextId = useId();

  function selectOption(selectedValue: string) {
    const selected = options.find((option) => option.value === selectedValue);
    if (selected) {
      onChange(selected.value);
    }
  }

  return (
    <FormControl>
      <FormLabel id={labelId} sx={{ color: "text.primary" }}>
        {label}
      </FormLabel>

      <RadioGroup
        aria-labelledby={labelId}
        aria-describedby={helperText ? helperTextId : undefined}
        value={value}
        onChange={(event) => selectOption(event.target.value)}
      >
        {options.map((option) => (
          <FormControlLabel
            key={option.value}
            value={option.value}
            control={<Radio />}
            label={option.label}
            sx={{ minHeight: 48, mr: 0 }}
          />
        ))}
      </RadioGroup>

      {helperText && (
        <FormHelperText id={helperTextId} sx={{ mx: 0, typography: "body2" }}>
          {helperText}
        </FormHelperText>
      )}
    </FormControl>
  );
}
