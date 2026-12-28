import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { flipForRTL, useEndSide, useStartSide } from "@shared/theme/rtl";
import { safeAreaGutter } from "@shared/theme/safe-area";
import { NARROW_DRAWER } from "@shared/ui/drawer-layout";
import { ErrorBoundary } from "@shared/ui/error-boundary";
import { ErrorState } from "@shared/ui/error-state";
import { ArrowBackIcon, CloseIcon } from "@shared/ui/icons";
import {
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

interface DrawerBackAction {
  label: string;
  onClick: () => void;
}

interface AppDrawerProps {
  title: string;
  closeLabel: string;
  errorTitle: string;
  open: boolean;
  onClose: () => void;
  back?: DrawerBackAction;
  anchor: "left" | "right";
  hasInvisibleBackdrop?: boolean;
  children: ReactNode;
}

export function AppDrawer({
  title,
  closeLabel,
  errorTitle,
  open,
  onClose,
  back,
  anchor,
  hasInvisibleBackdrop = false,
  children,
}: AppDrawerProps) {
  return (
    <Drawer
      open={open}
      onClose={(_event, reason) => {
        if (back && reason === "escapeKeyDown") {
          back.onClick();
          return;
        }
        onClose();
      }}
      anchor={anchor}
      slotProps={{
        backdrop: { invisible: hasInvisibleBackdrop },
        paper: {
          "aria-label": title,
          sx: [
            {
              width: safeAreaGutter(360, anchor),
              maxWidth: "100%",
              // Only views with Back need the narrow layout: their header has two
              // actions, and their controls query the drawer too.
              containerType: back ? "size" : undefined,
            },
            hasInvisibleBackdrop && innerEdgeSx(anchor),
            {
              "@media (width < 480px) and (orientation: portrait)": {
                width: "100%",
                border: 0,
                borderRadius: 0,
              },
            },
          ],
        },
      }}
    >
      {/* Remount on navigation so each view starts with fresh scroll state
          and can focus Back or the row that opened the section. */}
      <AppDrawerContent
        key={back ? "detail" : "root"}
        back={back}
        title={title}
        closeLabel={closeLabel}
        anchor={anchor}
        onClose={onClose}
      >
        <ErrorBoundary
          fallback={
            <Box sx={{ height: "100%" }}>
              <ErrorState icon={null} title={errorTitle} />
            </Box>
          }
        >
          {children}
        </ErrorBoundary>
      </AppDrawerContent>
    </Drawer>
  );
}

// With no dimming, the dark drawer matches the page and its shadow does not
// show, so a border marks its edge. The RTL stylis plugin mirrors the side.
function innerEdgeSx(anchor: "left" | "right") {
  const innerBorder = anchor === "left" ? "borderRight" : "borderLeft";

  return { [innerBorder]: 1, borderColor: "divider" };
}

interface AppDrawerContentProps {
  back?: DrawerBackAction;
  title: string;
  closeLabel: string;
  anchor: "left" | "right";
  children: ReactNode;
  onClose: () => void;
}

function AppDrawerContent({
  back,
  title,
  closeLabel,
  anchor,
  children,
  onClose,
}: AppDrawerContentProps) {
  const startSide = useStartSide();
  const endSide = useEndSide();
  const headingId = useId();
  const [isScrolled, setIsScrolled] = useState(false);
  const backButtonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    backButtonRef.current?.focus();
  }, []);

  // MUI treats the left drawer anchor as inline start in RTL.
  const closeTooltipPlacement = anchor === "left" ? endSide : startSide;

  return (
    <>
      <Toolbar
        component="header"
        disableGutters
        sx={{
          px: 2,
          flexShrink: 0,
          borderBottom: 1,
          borderColor: isScrolled ? "divider" : "transparent",
          [NARROW_DRAWER]: {
            flexWrap: "wrap",
            justifyContent: "space-between",
          },
        }}
      >
        {/* Keyboard focus lands here on entry. A tooltip would hide the heading
            or the first setting until the user moves again. */}
        {back && (
          <Tooltip
            title={back.label}
            placement={startSide}
            disableFocusListener
          >
            <IconButton
              ref={backButtonRef}
              aria-label={back.label}
              aria-describedby={headingId}
              size="large"
              onClick={back.onClick}
              sx={{ marginInlineStart: -1, marginInlineEnd: 1 }}
            >
              <ArrowBackIcon sx={flipForRTL} />
            </IconButton>
          </Tooltip>
        )}
        <Typography
          id={headingId}
          component="h2"
          variant="h6"
          sx={{
            flexGrow: 1,
            overflowWrap: "anywhere",
            hyphens: "auto",
            textWrap: "balance",
            [NARROW_DRAWER]: {
              order: 1,
              flexBasis: "100%",
              lineHeight: 1.2,
            },
          }}
        >
          {title}
        </Typography>

        <Tooltip
          title={closeLabel}
          placement={closeTooltipPlacement}
          disableFocusListener
        >
          <IconButton
            aria-label={closeLabel}
            size="large"
            onClick={onClose}
            sx={{ marginInlineEnd: -1 }}
          >
            <CloseIcon />
          </IconButton>
        </Tooltip>
      </Toolbar>

      <Box
        onScroll={(event) => setIsScrolled(event.currentTarget.scrollTop > 0)}
        sx={{
          flexGrow: 1,
          minHeight: 0,
          px: 2,
          overflow: "auto",
          // Let the whole drawer scroll when a wrapped title could fill the screen.
          "@container (height < 16rem)": { flexShrink: 0, overflow: "visible" },
        }}
      >
        {children}
      </Box>
    </>
  );
}
