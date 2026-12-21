import { AppDrawer } from "@app/shell/app-drawer";
import {
  MessageSettings,
  QuickPhraseSettings,
  ScanningSettings,
  SuggestionSettings,
  TileSettings,
} from "@features/board";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { flipForRTL } from "@shared/theme/rtl";
import { ExternalLink } from "@shared/ui/external-link";
import {
  AccessibilityIcon,
  BoltIcon,
  ChatIcon,
  ChevronRightIcon,
  GridViewIcon,
  OpenInNewIcon,
  RecordVoiceOverIcon,
  StarShineIcon,
} from "@shared/ui/icons";
import { useLayoutEffect, useRef, useState } from "react";
import { version } from "../../../package.json";
import { LanguageSettings } from "./language-settings";
import { SpeechSettings } from "./speech-settings";
import { ThemeSettings } from "./theme-settings";

const SECTIONS = {
  voice: {
    title: m.settingsSectionLanguageVoice,
    Icon: RecordVoiceOverIcon,
    Controls: LanguageAndVoice,
  },
  access: {
    title: m.settingsSectionSwitchAccess,
    Icon: AccessibilityIcon,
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
  phrases: {
    title: m.quickPhrases,
    Icon: BoltIcon,
    Controls: QuickPhraseSettings,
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

  const section = view.section;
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
      onExited={() => setView({ section: null })}
      anchor="right"
      hasInvisibleBackdrop
    >
      {view.section === null ? (
        <SettingsMenu
          returnTo={view.returnTo}
          onSelect={(section) => setView({ section })}
        />
      ) : (
        <SectionContent section={view.section} />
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
  const returnButton = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    returnButton.current?.focus();
  }, []);

  function renderRow(section: Section) {
    const { title, Icon } = SECTIONS[section];

    return (
      <ListItemButton
        key={section}
        component="button"
        ref={returnTo === section ? returnButton : undefined}
        onClick={() => onSelect(section)}
        sx={{ width: "100%" }}
      >
        <ListItemIcon>
          <Icon />
        </ListItemIcon>
        <ListItemText primary={t(title)} />
        <ChevronRightIcon color="action" fontSize="small" sx={flipForRTL} />
      </ListItemButton>
    );
  }

  return (
    <Box sx={{ px: 1, pt: 1, pb: 1.5, overflowWrap: "anywhere" }}>
      {renderRow("voice")}
      {renderRow("access")}
      {renderRow("board")}
      <Divider sx={{ mx: 2, my: 1 }} />
      {renderRow("message")}
      {renderRow("phrases")}
      {renderRow("suggestions")}

      <Stack spacing={2} sx={{ mx: 2, mt: 1 }}>
        <Divider />
        <ThemeSettings />
        <Divider />
        <About />
      </Stack>
    </Box>
  );
}

function About() {
  const t = useTranslate();

  return (
    <Box>
      <Typography
        component="h3"
        variant="subtitle2"
        sx={{ color: "text.secondary", mb: 1.5 }}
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
      spacing={3}
      sx={{
        px: 3,
        pt: 1,
        pb: 3,
        overflowWrap: "anywhere",
        hyphens: "auto",
        "@media (prefers-reduced-motion: no-preference)": {
          transition: "opacity 150ms ease-out",
          "@starting-style": { opacity: 0 },
        },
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
