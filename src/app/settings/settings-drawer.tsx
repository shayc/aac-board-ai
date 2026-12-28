import { AppDrawer } from "@app/shell/app-drawer";
import {
  MessageSettings,
  ScanningSettings,
  SuggestionSettings,
  TileSettings,
} from "@features/board";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { shortScreen } from "@shared/theme/short-landscape";
import { ExternalLink } from "@shared/ui/external-link";
import {
  ChatIcon,
  ChevronRightIcon,
  GridViewIcon,
  OpenInNewIcon,
  RecordVoiceOverIcon,
  StarShineIcon,
  SwitchAccessIcon,
} from "@shared/ui/icons";
import { useLayoutEffect, useRef, useState } from "react";
import { version } from "../../../package.json";
import { LanguageSettings } from "./language-settings";
import { SpeechSettings } from "./speech-settings";
import { ThemeSettings } from "./theme-settings";

const SECTIONS = {
  languageAndVoice: {
    title: m.settingsSectionLanguageVoice,
    Icon: RecordVoiceOverIcon,
    Controls: LanguageAndVoice,
  },
  switchAccess: {
    title: m.settingsSectionSwitchAccess,
    Icon: SwitchAccessIcon,
    Controls: ScanningSettings,
  },
  board: {
    title: m.settingsSectionBoard,
    Icon: GridViewIcon,
    Controls: TileSettings,
  },
  message: {
    title: m.settingsSectionMessage,
    Icon: ChatIcon,
    Controls: MessageSettings,
  },
  suggestions: {
    title: m.settingsSectionSuggestions,
    Icon: StarShineIcon,
    Controls: SuggestionSettings,
  },
} as const;

type Section = keyof typeof SECTIONS;
type SettingsView =
  | { section: Section }
  | { section: null; returnTo?: Section };

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsDrawer({ open, onClose }: SettingsDrawerProps) {
  const t = useTranslate();
  const [view, setView] = useState<SettingsView>({ section: null });
  const [wasOpen, setWasOpen] = useState(open);

  // Keep the outgoing section visible during exit. A quick reopen can cancel
  // the exit callback, so reset before rendering the next open drawer.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setView({ section: null });
    }
  }

  const { section } = view;
  const title = section ? SECTIONS[section].title : m.settingsTitle;
  const back = section
    ? {
        label: t(m.settingsBack),
        onClick: () => setView({ section: null, returnTo: section }),
      }
    : undefined;

  return (
    <AppDrawer
      title={t(title)}
      closeLabel={t(m.settingsClose)}
      errorTitle={t(m.settingsLoadFailed)}
      back={back}
      open={open}
      onClose={onClose}
      anchor="right"
      baseWidth={360}
      hasInvisibleBackdrop
    >
      {section === null ? (
        <SettingsMenu
          returnTo={view.returnTo}
          onSelect={(nextSection) => setView({ section: nextSection })}
        />
      ) : (
        <SectionContent section={section} />
      )}
    </AppDrawer>
  );
}

interface SettingsMenuProps {
  returnTo?: Section;
  onSelect: (section: Section) => void;
}

function SettingsMenu({ returnTo, onSelect }: SettingsMenuProps) {
  const t = useTranslate();
  const returnButtonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    returnButtonRef.current?.focus();
  }, []);

  function renderGroup(label: string, sections: Section[]) {
    return (
      <Box>
        <Typography
          component="h3"
          variant="subtitle2"
          sx={(theme) => ({
            color: "text.secondary",
            fontWeight: 600,
            mb: 1,
            [shortScreen(theme)]: { mb: 0.5 },
          })}
        >
          {label}
        </Typography>
        <List
          aria-label={label}
          disablePadding
          sx={{ display: "grid", gap: "2px", hyphens: "auto" }}
        >
          {sections.map(renderRow)}
        </List>
      </Box>
    );
  }

  function renderRow(section: Section) {
    const { title, Icon } = SECTIONS[section];

    return (
      <ListItem
        key={section}
        disablePadding
        sx={{
          bgcolor: "action.hover",
          borderRadius: "4px",
          "&:first-child": { borderRadius: "16px 16px 4px 4px" },
          "&:last-child": { borderRadius: "4px 4px 16px 16px" },
        }}
      >
        <ListItemButton
          component="button"
          sx={(theme) => ({
            minHeight: 56,
            borderRadius: "inherit",
            [shortScreen(theme)]: { minHeight: 48 },
          })}
          ref={returnTo === section ? returnButtonRef : undefined}
          onClick={() => onSelect(section)}
        >
          <ListItemIcon>
            <Icon sx={{ fontSize: 24 }} />
          </ListItemIcon>
          <ListItemText primary={t(title)} />
          <ChevronRightIcon
            color="action"
            sx={{ fontSize: 20, ...flipForRTL }}
          />
        </ListItemButton>
      </ListItem>
    );
  }

  return (
    <Stack
      sx={(theme) => ({
        px: 3,
        pt: 1,
        pb: 2,
        gap: 2.5,
        overflowWrap: "anywhere",
        [shortScreen(theme)]: { pt: 0.5, gap: 1.5 },
      })}
    >
      {renderGroup(t(m.settingsGroupCommunication), [
        "languageAndVoice",
        "message",
        "suggestions",
      ])}
      {renderGroup(t(m.settingsGroupAppearanceAccess), [
        "board",
        "switchAccess",
      ])}
      <ThemeSettings />
      <About />
    </Stack>
  );
}

function About() {
  const t = useTranslate();

  return (
    <Box>
      <Typography
        component="h3"
        variant="subtitle2"
        sx={{ color: "text.secondary", fontWeight: 600 }}
      >
        {t(m.settingsSectionAbout)}
      </Typography>
      <Stack
        direction="row"
        sx={{
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          columnGap: 1,
        }}
      >
        <ExternalLink
          href="https://github.com/shayc/aac-board-ai"
          variant="body2"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: 48,
            gap: 0.5,
            whiteSpace: "normal",
          }}
        >
          {t(m.aboutSourceCode)}
          <OpenInNewIcon sx={{ fontSize: 16 }} />
        </ExternalLink>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t(m.aboutVersion, { version })}
        </Typography>
      </Stack>
    </Box>
  );
}

interface SectionContentProps {
  section: Section;
}

function SectionContent({ section }: SectionContentProps) {
  const t = useTranslate();
  const { title, Controls } = SECTIONS[section];

  return (
    <Stack
      role="group"
      aria-label={t(title)}
      spacing={2}
      sx={{
        px: 3,
        pt: 1,
        pb: 3,
        overflowWrap: "anywhere",
        hyphens: "auto",
      }}
    >
      <Controls />
    </Stack>
  );
}

function LanguageAndVoice() {
  return (
    <>
      <LanguageSettings />
      <SpeechSettings />
    </>
  );
}
