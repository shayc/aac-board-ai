import IconButton from "@mui/material/IconButton";
import { keyframes } from "@mui/material/styles";
import SvgIcon from "@mui/material/SvgIcon";
import Tooltip from "@mui/material/Tooltip";
import visuallyHidden from "@mui/utils/visuallyHidden";
import { m } from "@paraglide/messages.js";
import { useTranslate } from "@shared/language/use-translate";
import { buttonFeedbackTransition } from "@shared/theme/button-feedback";
import { useStartSide } from "@shared/theme/rtl";
import { LockIcon, LockOpenIcon } from "@shared/ui/icons";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

const PRESSES_TO_UNLOCK = 3;
const RESET_DELAY_MS = 5000;
const RELOCK_DELAY_MS = 500;
const SEGMENT_DURATION_MS = 200;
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
  const hintId = useId();
  const [attempt, setAttempt] = useState<UnlockAttempt | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const relockableAtRef = useRef(0);

  useEffect(() => {
    if (!attempt) {
      return;
    }

    const timeoutId = setTimeout(
      () => setAttempt(null),
      attempt.expiresAt - performance.now(),
    );
    return () => clearTimeout(timeoutId);
  }, [attempt]);

  // The parent unlocks immediately. Only the visual change waits for the last arc.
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
  const isOpen = !isLocked && !isFinishing;
  const Icon = isOpen ? LockOpenIcon : LockIcon;
  const filled = isLocked ? (attempt?.count ?? 0) : PRESSES_TO_UNLOCK;
  const hint = isLocked
    ? t(getUnlockHint(PRESSES_TO_UNLOCK - filled))
    : t(m.interfaceLockHint);

  function handleClick() {
    const now = performance.now();
    if (!isLocked) {
      // Someone pressing until it opens often presses once more.
      if (now >= relockableAtRef.current) {
        onChange(true);
      }
      return;
    }

    // Background tabs can delay the reset timer past the next press.
    const count = attempt && now < attempt.expiresAt ? attempt.count + 1 : 1;
    if (count === PRESSES_TO_UNLOCK) {
      relockableAtRef.current = now + RELOCK_DELAY_MS;
      setAttempt(null);
      setIsFinishing(true);
      onChange(false);
      return;
    }

    setAttempt({ count, expiresAt: now + RESET_DELAY_MS });
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.repeat && event.key === "Enter") {
      event.preventDefault();
    }
  }

  return (
    <>
      <Tooltip
        title={isLocked ? hint : label}
        describeChild
        placement={startSide}
      >
        <IconButton
          size="large"
          aria-label={label}
          aria-describedby={hintId}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          sx={(theme) => ({
            padding: theme.typography.pxToRem(12),
            touchAction: "manipulation",
            // Swapping icons under a stationary pointer can reopen a dismissed tooltip.
            "& svg": { pointerEvents: "none" },
            ...(isOpen && {
              color: theme.vars.palette.common.white,
              "&, &:hover": {
                backgroundColor: theme.vars.palette.unlocked,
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
      <span id={hintId} role="status" style={visuallyHidden}>
        {hint}
      </span>
    </>
  );
}

function getUnlockHint(pressesLeft: number) {
  switch (pressesLeft) {
    case 2:
      return m.interfaceUnlockTwoMore;
    case 1:
      return m.interfaceUnlockOneMore;
    default:
      return m.interfaceUnlockHint;
  }
}

function UnlockProgressRing({ filled }: { filled: number }) {
  return (
    <SvgIcon
      viewBox="0 0 48 48"
      color="primary"
      sx={(theme) => ({
        position: "absolute",
        width: "100%",
        height: "100%",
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
        "& circle[data-track]": { stroke: theme.vars.palette.outline },
        "@media (forced-colors: active)": {
          color: "Highlight",
          "& circle[data-track]": { stroke: "ButtonText" },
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
        {/* A tap doesn't open the tooltip, so the ring also shows the presses left. */}
        <circle
          {...arcGeometry}
          data-track
          opacity={filled === 0 ? 0 : 1}
          strokeWidth="1.5"
          strokeDasharray="94 26"
        />
        {SEGMENT_ANGLES.map((angle, index) => (
          <circle
            key={angle}
            {...arcGeometry}
            data-filled={index < filled || undefined}
            opacity={index < filled ? 1 : 0}
            strokeDasharray="94 360"
            transform={`rotate(${angle} 24 24)`}
          />
        ))}
      </g>
    </SvgIcon>
  );
}
