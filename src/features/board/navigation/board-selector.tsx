import type { BoardSummary } from "@features/library";
import Autocomplete, { createFilterOptions } from "@mui/material/Autocomplete";
import Button, { buttonClasses } from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import OutlinedInput from "@mui/material/OutlinedInput";
import Popover from "@mui/material/Popover";
import type { PopperProps } from "@mui/material/Popper";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { m } from "@paraglide/messages.js";
import { useCommunicationLanguage } from "@shared/language/language-store";
import { useTranslate } from "@shared/language/use-translate";
import { ArrowDropDownIcon, CheckIcon, SearchIcon } from "@shared/ui/icons";
import { type ReactNode, type Ref, useRef, useState } from "react";
import { useBoardNavigation } from "./use-board-navigation";

const filterBoards = createFilterOptions<BoardOption>({
  stringify: (option) => withoutHebrewMarks(option.name),
});

interface BoardOption {
  id: string;
  name: string;
}

interface BoardSelectorProps {
  boards: readonly BoardSummary[];
  compact?: boolean;
}

export function BoardSelector({ boards, compact = false }: BoardSelectorProps) {
  const t = useTranslate();
  const { language } = useCommunicationLanguage();
  const { boardId, goToBoard } = useBoardNavigation();
  const [anchorElement, setAnchorElement] = useState<HTMLElement | null>(null);
  const searchFieldRef = useRef<HTMLInputElement>(null);
  const hasFinePointer = useMediaQuery("(pointer: fine)");

  const options = toBoardOptions(boards, language);
  const selectedOption = options.find((option) => option.id === boardId);
  if (!selectedOption) {
    return null;
  }

  const isOpen = anchorElement !== null;

  function handleClose() {
    setAnchorElement(null);
  }

  return (
    <>
      <Typography
        component="h1"
        variant="h6"
        sx={compact ? { fontSize: "0.9375rem" } : undefined}
      >
        <Button
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          color="inherit"
          endIcon={<ArrowDropDownIcon color="action" />}
          onClick={(event) => setAnchorElement(event.currentTarget)}
          sx={{
            maxWidth: "100%",
            py: 1,
            paddingInline: compact ? "12px 4px" : "20px 12px",
            font: "inherit",
            ...(compact && {
              width: "100%",
              minHeight: 48,
              minWidth: 0,
              "@media (width < 400px)": { paddingInline: "8px 0" },
              justifyContent: "space-between",
              borderRadius: "16px",
              bgcolor: "action.hover",
              "&:hover, &[aria-expanded=true]": { bgcolor: "action.selected" },
            }),
            [`& .${buttonClasses.endIcon}`]: { margin: 0 },
            [`& .${buttonClasses.endIcon} > *:nth-of-type(1)`]: {
              fontSize: 24,
            },
          }}
        >
          <Typography component="span" variant="inherit" noWrap>
            {selectedOption.name}
          </Typography>
        </Button>
      </Typography>

      <Popover
        open={isOpen}
        anchorEl={anchorElement}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        transformOrigin={{ vertical: "top", horizontal: "center" }}
        slotProps={{
          transition: {
            // On a touch screen, focusing the field would raise the keyboard
            // over the list.
            onEntering: () => {
              if (hasFinePointer) {
                searchFieldRef.current?.focus();
              }
            },
          },
          paper: {
            role: "dialog",
            "aria-label": t(m.boardSelectorLabel),
            sx: { width: 320, mt: 0.5, pb: 1 },
          },
        }}
        onClose={handleClose}
      >
        <BoardSearch
          searchFieldRef={searchFieldRef}
          options={options}
          selectedOption={selectedOption}
          onSelect={goToBoard}
          onClose={handleClose}
        />
      </Popover>
    </>
  );
}

function toBoardOptions(
  boards: readonly BoardSummary[],
  language: string,
): BoardOption[] {
  const collator = new Intl.Collator(language, { numeric: true });
  return boards
    .map(({ id, name, translatedNames }) => ({
      id,
      name: translatedNames[language] ?? name,
    }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

interface BoardSearchProps {
  searchFieldRef: Ref<HTMLInputElement>;
  options: BoardOption[];
  selectedOption: BoardOption;
  onSelect: (boardId: string) => void;
  onClose: () => void;
}

function BoardSearch({
  searchFieldRef,
  options,
  selectedOption,
  onSelect,
  onClose,
}: BoardSearchProps) {
  const t = useTranslate();
  const [query, setQuery] = useState("");

  return (
    <Autocomplete
      noOptionsText={t(m.boardSelectorNoOptions)}
      options={options}
      filterOptions={(boards, state) =>
        filterBoards(boards, {
          ...state,
          inputValue: withoutHebrewMarks(state.inputValue),
        })
      }
      value={selectedOption}
      onChange={(_event, option) => onSelect(option.id)}
      inputValue={query}
      onInputChange={(_event, value, reason) => {
        // A reset would fill the search field with the current board's name.
        if (reason === "input") {
          setQuery(value);
        }
      }}
      open
      onClose={(_event, reason) => {
        // Picking the current board skips onChange, so handle selection here too.
        if (reason === "selectOption" || reason === "escape") {
          onClose();
        }
      }}
      size="small"
      disableClearable
      forcePopupIcon={false}
      autoHighlight
      slots={{ popper: InlineList }}
      slotProps={{
        paper: { elevation: 0 },
        // Autocomplete labels its listbox by the TextField's visible label,
        // which the search field replaces with its aria-label.
        listbox: {
          // Chromium otherwise adds a Tab stop when the list overflows.
          tabIndex: -1,
          "aria-labelledby": undefined,
          "aria-label": t(m.boardSelectorLabel),
        },
      }}
      getOptionLabel={(option) => option.name}
      getOptionKey={(option) => option.id}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      renderInput={({ slotProps, size, fullWidth }) => (
        <OutlinedInput
          {...slotProps.input}
          inputRef={searchFieldRef}
          placeholder={t(m.boardSelectorSearch)}
          sx={(theme) => ({
            minHeight: 48,
            ...theme.applyStyles("light", {
              "--mui-opacity-inputPlaceholder": 0.7,
            }),
          })}
          size={size}
          fullWidth={fullWidth}
          startAdornment={
            <InputAdornment position="start">
              <SearchIcon />
            </InputAdornment>
          }
          slotProps={{
            input: {
              ...slotProps.htmlInput,
              "aria-label": t(m.boardSelectorSearch),
            },
          }}
        />
      )}
      renderOption={({ key, ...optionProps }, option, { selected }) => (
        <li key={key} {...optionProps}>
          <Typography
            component="span"
            variant="inherit"
            sx={{ flex: 1, overflowWrap: "anywhere" }}
          >
            <bdi>{option.name}</bdi>
          </Typography>

          {selected && (
            <CheckIcon fontSize="small" sx={{ marginInlineStart: 1 }} />
          )}
        </li>
      )}
      sx={{ p: 1 }}
    />
  );
}

// MUI's default accent folding misses Hebrew niqqud.
function withoutHebrewMarks(text: string) {
  return text.replace(/[\p{Script=Hebrew}&&\p{Mark}]/gv, "");
}

// Keeps the options in the popover's flow, under the search field, where
// Autocomplete would float them in a Popper. It only passes elements as children.
function InlineList({ className, children }: PopperProps) {
  return <div className={className}>{children as ReactNode}</div>;
}
