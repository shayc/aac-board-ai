import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { flipForRTL, useEndSide, useStartSide } from "@shared/theme/rtl";
import { safeAreaGutter } from "@shared/theme/safe-area";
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

const DRAWER_BASE_WIDTH = "320px";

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
  onExited?: () => void;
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
  onExited,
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
      onTransitionExited={onExited}
      anchor={anchor}
      slotProps={{
        backdrop: { invisible: hasInvisibleBackdrop },
        paper: {
          "aria-label": title,
          sx: [
            {
              width: safeAreaGutter(DRAWER_BASE_WIDTH, anchor),
              maxWidth: "100%",
              containerType: back ? "size" : undefined,
            },
            hasInvisibleBackdrop && innerEdgeSx(anchor),
          ],
        },
      }}
    >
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
            <Box sx={{ height: "100%", px: 2 }}>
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
  const backButton = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    backButton.current?.focus();
  }, []);

  // MUI treats the left drawer anchor as inline start in RTL.
  const closeTooltipPlacement = anchor === "left" ? endSide : startSide;

  return (
    <>
      <Toolbar
        component="header"
        sx={{
          flexShrink: 0,
          borderBottom: 1,
          borderColor: isScrolled ? "divider" : "transparent",
          "@container (width < 15rem)": {
            flexWrap: "wrap",
            justifyContent: "space-between",
            "& h2": { order: 1, flexBasis: "100%", lineHeight: 1.2 },
          },
        }}
      >
        {back && (
          <Tooltip title={back.label}>
            <IconButton
              ref={backButton}
              aria-label={back.label}
              aria-describedby={headingId}
              size="large"
              edge="start"
              onClick={back.onClick}
              sx={{ mr: 1 }}
            >
              <ArrowBackIcon sx={flipForRTL} />
            </IconButton>
          </Tooltip>
        )}
        <Typography
          id={headingId}
          component="h2"
          variant="h6"
          sx={{ flexGrow: 1, overflowWrap: "anywhere" }}
        >
          {title}
        </Typography>

        <Tooltip title={closeLabel} placement={closeTooltipPlacement}>
          <IconButton
            aria-label={closeLabel}
            size="large"
            edge="end"
            onClick={onClose}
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
