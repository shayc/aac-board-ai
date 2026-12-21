import IconButton from "@mui/material/IconButton";
import { keyframes } from "@mui/material/styles";
import SvgIcon from "@mui/material/SvgIcon";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import visuallyHidden from "@mui/utils/visuallyHidden";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { buttonFeedbackTransition } from "@shared/theme/button-feedback";
import { useStartSide } from "@shared/theme/rtl";
import { LockIcon, LockOpenIcon } from "@shared/ui/icons";
import { useEffect, useId, useState } from "react";

const RESET_DELAY_MS = 5000;
const SEGMENT_DURATION_MS = 200;
const UNLOCK_HINTS = [
  { tooltip: m.interfaceUnlockHint, status: m.interfaceUnlockHint },
  { tooltip: m.interfaceUnlockTwoMoreShort, status: m.interfaceUnlockTwoMore },
  { tooltip: m.interfaceUnlockOneMoreShort, status: m.interfaceUnlockOneMore },
];
const SEGMENT_ANGLES = [0, 120, 240];
const arcGeometry = { cx: 24, cy: 24, r: 17.4, pathLength: 360 };

const drawSegment = keyframes`
  from { stroke-dasharray: 0 360; }
`;

interface InterfaceLockButtonProps {
  isLocked: boolean;
  onChange: (isLocked: boolean) => void;
}

interface UnlockAttempt {
  count: number;
  expiresAt: number;
}

export function InterfaceLockButton({
  isLocked,
  onChange,
}: InterfaceLockButtonProps) {
  const t = useTranslate();
  const startSide = useStartSide();
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
  );
  const statusId = useId();
  const [attempt, setAttempt] = useState<UnlockAttempt | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);

  useEffect(() => {
    if (!attempt) {
      return;
    }

    const timeoutId = setTimeout(
      () => setAttempt(null),
      attempt.expiresAt - Date.now(),
    );
    return () => clearTimeout(timeoutId);
  }, [attempt]);

  // The parent unlocks immediately. The open look and relocking wait for the last
  // arc, so a quick extra press can't lock a button that still looks locked.
  useEffect(() => {
    if (!isFinishing) {
      return;
    }

    const timeoutId = setTimeout(
      () => setIsFinishing(false),
      SEGMENT_DURATION_MS,
    );
    return () => clearTimeout(timeoutId);
  }, [isFinishing]);

  if (!isLocked && attempt) {
    setAttempt(null);
  }

  const label = isLocked ? t(m.interfaceUnlock) : t(m.interfaceLock);
  const isOpen = !isLocked && (prefersReducedMotion || !isFinishing);
  const Icon = isOpen ? LockOpenIcon : LockIcon;
  const filled = isLocked ? (attempt?.count ?? 0) : SEGMENT_ANGLES.length;
  const hint = UNLOCK_HINTS[filled];
  const tooltip = t(hint?.tooltip ?? m.interfaceLock);
  const status = t(hint?.status ?? m.interfaceLockHint);

  function handleClick() {
    if (!isLocked) {
      if (!isFinishing) {
        onChange(true);
      }
      return;
    }

    // Background tabs can delay the reset timer past the next press.
    const now = Date.now();
    const count = attempt && now < attempt.expiresAt ? attempt.count + 1 : 1;
    if (count === SEGMENT_ANGLES.length) {
      setAttempt(null);
      setIsFinishing(true);
      onChange(false);
      return;
    }

    setAttempt({ count, expiresAt: now + RESET_DELAY_MS });
  }

  return (
    <>
      <Tooltip title={tooltip} describeChild placement={startSide}>
        <IconButton
          size="large"
          aria-label={label}
          aria-describedby={statusId}
          onClick={handleClick}
          onKeyDown={(event) => {
            if (event.repeat && event.key === "Enter") {
              event.preventDefault();
            }
          }}
          sx={(theme) => ({
            touchAction: "manipulation",
            // Swapping icons under a stationary pointer can reopen a dismissed tooltip.
            "& svg": { pointerEvents: "none" },
            ...(isOpen && {
              color: theme.vars.palette.common.white,
              "&, &:hover": {
                backgroundColor: "#a34a08",
                ...theme.applyStyles("dark", { backgroundColor: "#b65713" }),
              },
            }),
            "@media (prefers-reduced-motion: no-preference)": {
              transition: buttonFeedbackTransition(theme, [
                "color",
                "background-color",
              ]),
            },
          })}
        >
          <Icon />
          {!isOpen && <UnlockProgressRing filled={filled} />}
        </IconButton>
      </Tooltip>
      <span id={statusId} role="status" style={visuallyHidden}>
        {status}
      </span>
    </>
  );
}

function UnlockProgressRing({ filled }: { filled: number }) {
  return (
    <SvgIcon
      viewBox="0 0 48 48"
      color="primary"
      sx={(theme) => ({
        position: "absolute",
        fontSize: 48,
        "@media (prefers-reduced-motion: no-preference)": {
          "& circle[data-filled]": {
            animation: `${drawSegment} ${SEGMENT_DURATION_MS}ms ${theme.transitions.easing.easeOut}`,
          },
          "& circle": {
            transition:
              filled === 0
                ? buttonFeedbackTransition(theme, ["opacity"])
                : "none",
          },
        },
        "& circle:not([data-filled])": { opacity: 0 },
        // A tap doesn't open the tooltip, so the ring also shows the presses left.
        "& circle[data-track]": {
          color: theme.vars.palette.outline,
          opacity: filled === 0 ? 0 : 1,
        },
      })}
    >
      {/* Each 94° arc starts 13° past a third's boundary to leave room for round caps. */}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        transform="rotate(-77 24 24)"
      >
        <circle
          {...arcGeometry}
          data-track
          strokeWidth="1.5"
          strokeDasharray="94 26"
        />
        {SEGMENT_ANGLES.map((angle, index) => (
          <circle
            key={angle}
            {...arcGeometry}
            data-filled={index < filled || undefined}
            strokeDasharray="94 360"
            transform={`rotate(${angle} 24 24)`}
          />
        ))}
      </g>
    </SvgIcon>
  );
}
