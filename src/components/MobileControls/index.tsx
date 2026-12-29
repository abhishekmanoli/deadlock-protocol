import React, { useEffect, useRef, useState } from 'react';
import { Pause, Terminal, RotateCw, Zap, Hand, X, ArrowDownToLine, HelpCircle } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { mobileInput, resetMobileInput } from '../../game/mobileInput';
import { useDeviceCapabilities } from '../../utils/deviceCapabilities';

const JOYSTICK_RADIUS = 52;

function formatCompactTargetLabel(label: string): string {
  const upper = label.toUpperCase();
  if (upper.includes('BANKER 3D VISUALIZER')) return 'BANKER LAB';
  if (upper.includes('MISSION BRIEFING')) return 'BRIEFING';
  if (upper.includes('ACADEMIC SECURITY')) return 'ACADEMIC';
  return label;
}

export const MobileControls: React.FC = () => {
  const caps = useDeviceCapabilities();
  const screen = useGameStore((s) => s.screen);
  const paused = useGameStore((s) => s.paused);
  const activeTerminal = useGameStore((s) => s.activeTerminal);
  const academicMode = useGameStore((s) => s.academicMode);
  const showGuidanceHelp = useGameStore((s) => s.showGuidanceHelp);
  const showMap = useGameStore((s) => s.showMap);
  const showSettings = useGameStore((s) => s.showSettings);
  const showLearningReport = useGameStore((s) => s.showLearningReport);
  const chapterBriefingMissionId = useGameStore((s) => s.chapterBriefingMissionId);
  const nearbyTarget = useGameStore((s) => s.nearbyTarget);
  const isCrouching = useGameStore((s) => s.isCrouching);

  const setPaused = useGameStore((s) => s.setPaused);
  const toggleAcademicMode = useGameStore((s) => s.toggleAcademicMode);
  const toggleGuidanceHelp = useGameStore((s) => s.toggleGuidanceHelp);
  const openTerminal = useGameStore((s) => s.openTerminal);
  const setCrouching = useGameStore((s) => s.setCrouching);
  const mode = useGameStore((s) => s.mode);
  const isShortLandscape = !caps.isPortrait && caps.height <= 500;
  const isNarrowPortrait = caps.isPortrait && caps.width < 600;
  const joyRadius = isShortLandscape ? 40 : isNarrowPortrait ? 44 : JOYSTICK_RADIUS;
  const btnSize = isShortLandscape ? 42 : isNarrowPortrait ? 46 : 52;
  const actSize = isShortLandscape ? 54 : isNarrowPortrait ? 60 : 66;
  const navBtnSize = isShortLandscape ? 32 : 34;

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprintOn, setSprintOn] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });
  const camOrigin = useRef({ x: 0, y: 0 });
  const camDragging = useRef(false);

  const canControl =
    caps.hasTouch &&
    screen === 'PLAYING' &&
    !paused &&
    !activeTerminal &&
    !academicMode &&
    !showGuidanceHelp &&
    !showMap &&
    !showSettings &&
    !showLearningReport &&
    chapterBriefingMissionId === null;

  useEffect(() => {
    if (!canControl) {
      joyPointerId.current = null;
      camPointerId.current = null;
      setKnob({ x: 0, y: 0 });
      setSprintOn(false);
      resetMobileInput();
    }
  }, [canControl]);

  // Reset active touch vectors on screen rotation or pause/visibility change so input never sticks.
  useEffect(() => {
    const clearStuckTouch = () => {
      joyPointerId.current = null;
      camPointerId.current = null;
      setKnob({ x: 0, y: 0 });
      resetMobileInput();
    };
    window.addEventListener('orientationchange', clearStuckTouch);
    document.addEventListener('visibilitychange', clearStuckTouch);
    return () => {
      window.removeEventListener('orientationchange', clearStuckTouch);
      document.removeEventListener('visibilitychange', clearStuckTouch);
    };
  }, []);

  if (!canControl) return null;

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    mobileInput.active = true;
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const dx = cx - joyOrigin.current.x;
    const dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(joyRadius, dist);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 0.001 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0.001 ? Math.sin(ang) * clamped : 0;
    setKnob({ x: kx, y: ky });
    mobileInput.moveX = kx / joyRadius;
    mobileInput.moveY = -ky / joyRadius; // up on screen = forward (+1)
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    mobileInput.moveX = 0;
    mobileInput.moveY = 0;
  };

  const onCamDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== null) return;
    e.stopPropagation();
    camPointerId.current = e.pointerId;
    camDragging.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    camOrigin.current = { x: e.clientX, y: e.clientY };
    camLast.current = { x: e.clientX, y: e.clientY };
  };

  const onCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    // Ignore tiny tap jitter (< 4px) so accidental taps never rotate the initial desktop-matched camera view
    if (!camDragging.current) {
      if (Math.hypot(e.clientX - camOrigin.current.x, e.clientY - camOrigin.current.y) < 4) return;
      camDragging.current = true;
      camLast.current = { x: e.clientX, y: e.clientY };
      return;
    }
    mobileInput.lookDeltaX += e.clientX - camLast.current.x;
    mobileInput.lookDeltaY += e.clientY - camLast.current.y;
    camLast.current = { x: e.clientX, y: e.clientY };
  };

  const onCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    camPointerId.current = null;
    camDragging.current = false;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 24,
        pointerEvents: 'none',
        touchAction: 'none',
      }}
    >
      {/* Compact dismissible rotate-device hint for portrait phones (clear of Alex, objective & minimap) */}
      {caps.deviceClass === 'mobile' && caps.isPortrait && !rotateDismissed && (
        <div
          className="mobile-hud-chip"
          style={{
            position: 'fixed',
            top: 'max(132px, calc(env(safe-area-inset-top) + 126px))',
            left: '50%',
            transform: 'translateX(-50%)',
            borderRadius: '999px',
            padding: '0.2rem 0.44rem 0.2rem 0.6rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.32rem',
            fontSize: '0.58rem',
            color: '#dbeafe',
            whiteSpace: 'nowrap',
            borderColor: 'rgba(56,189,248,0.42)',
            pointerEvents: 'auto',
            zIndex: 30,
          }}
        >
          <RotateCw size={11} color="#22d3ee" />
          <span className="font-display" style={{ letterSpacing: '0.06em' }}>ROTATE</span>
          <button
            type="button"
            onClick={() => setRotateDismissed(true)}
            aria-label="Dismiss rotate hint"
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              display: 'flex',
              padding: '0.18rem',
              minWidth: 22,
              minHeight: 22,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Right-half multi-touch camera drag surface (isolated from left virtual joystick) */}
      <div
        onPointerDown={onCamDown}
        onPointerMove={onCamMove}
        onPointerUp={onCamUp}
        onPointerCancel={onCamUp}
        style={{
          position: 'fixed',
          top: 90,
          right: 0,
          bottom: 0,
          width: '55vw',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      />

      {/* Touch Pause + Academic + Help quick buttons (never overlap top-left card on 360px portrait!) */}
      <div
        style={{
          position: 'fixed',
          top: isNarrowPortrait
            ? 'max(54px, calc(env(safe-area-inset-top) + 50px))'
            : isShortLandscape
              ? 'max(6px, env(safe-area-inset-top))'
              : 'max(10px, env(safe-area-inset-top))',
          left: isNarrowPortrait ? 'max(10px, env(safe-area-inset-left))' : '50%',
          transform: isNarrowPortrait ? 'none' : 'translateX(-50%)',
          display: 'flex',
          gap: '0.38rem',
          pointerEvents: 'auto',
        }}
      >
        {mode === 'CAMPAIGN' && (
          <button
            type="button"
            onClick={() => toggleGuidanceHelp()}
            aria-label="Open ATLAS Help"
            style={{
              width: navBtnSize,
              height: navBtnSize,
              borderRadius: '50%',
              border: '1px solid rgba(56,189,248,0.52)',
              background: 'rgba(4, 12, 26, 0.88)',
              color: '#7dd3fc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <HelpCircle size={15} />
          </button>
        )}
        <button
          type="button"
          onClick={() => toggleAcademicMode()}
          aria-label="Open Academic Data"
          style={{
            width: navBtnSize,
            height: navBtnSize,
            borderRadius: '50%',
            border: '1px solid rgba(168,85,247,0.52)',
            background: 'rgba(4, 12, 26, 0.88)',
            color: '#d8b4fe',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Terminal size={15} />
        </button>
        <button
          type="button"
          onClick={() => setPaused(true)}
          aria-label="Pause Game"
          style={{
            width: navBtnSize,
            height: navBtnSize,
            borderRadius: '50%',
            border: '1px solid rgba(56,189,248,0.52)',
            background: 'rgba(4, 12, 26, 0.88)',
            color: '#7dd3fc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Pause size={15} />
        </button>
      </div>

      {/* LEFT THUMB: Ergonomic Virtual Joystick (solid crisp surface — no blur overhead on Android) */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        aria-label="Movement Joystick"
        style={{
          position: 'fixed',
          left: isShortLandscape ? 'max(14px, env(safe-area-inset-left))' : 'max(16px, env(safe-area-inset-left))',
          bottom: isShortLandscape ? 'max(12px, env(safe-area-inset-bottom))' : 'max(20px, env(safe-area-inset-bottom))',
          width: joyRadius * 2 + 12,
          height: joyRadius * 2 + 12,
          borderRadius: '50%',
          background: 'rgba(4, 12, 26, 0.62)',
          border: '1.5px solid rgba(56, 189, 248, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      >
        <div
          style={{
            width: isShortLandscape ? 36 : isNarrowPortrait ? 40 : 44,
            height: isShortLandscape ? 36 : isNarrowPortrait ? 40 : 44,
            borderRadius: '50%',
            background: 'rgba(14, 165, 233, 0.72)',
            border: '1.5px solid #bae6fd',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            transition: joyPointerId.current === null ? 'transform 0.1s ease-out' : 'none',
          }}
        />
      </div>

      {/* Compact context interact pill centered between joystick & ACT on landscape so it never competes with ACT */}
      {nearbyTarget && !isNarrowPortrait && (
        <div
          className="mobile-hud-chip font-display"
          style={{
            position: 'fixed',
            bottom: 'max(14px, env(safe-area-inset-bottom))',
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: '0.6rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: nearbyTarget.color,
            borderColor: nearbyTarget.color,
            padding: '0.22rem 0.56rem',
            whiteSpace: 'nowrap',
            maxWidth: 'calc(100vw - 320px)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            pointerEvents: 'none',
          }}
        >
          {formatCompactTargetLabel(nearbyTarget.label)}
        </div>
      )}

      {/* RIGHT THUMB: Sprint / Crouch / Interact Action Cluster */}
      <div
        style={{
          position: 'fixed',
          right: isShortLandscape ? 'max(14px, env(safe-area-inset-right))' : 'max(16px, env(safe-area-inset-right))',
          bottom: isShortLandscape ? 'max(12px, env(safe-area-inset-bottom))' : 'max(20px, env(safe-area-inset-bottom))',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: isShortLandscape ? '0.38rem' : '0.48rem',
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', gap: '0.44rem', pointerEvents: 'auto' }}>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              setCrouching(!isCrouching);
            }}
            aria-label="Toggle Crouch"
            style={{
              width: btnSize,
              height: btnSize,
              borderRadius: '50%',
              border: `1.5px solid ${isCrouching ? '#a855f7' : 'rgba(148,163,184,0.48)'}`,
              background: isCrouching ? 'rgba(168,85,247,0.42)' : 'rgba(4, 12, 26, 0.82)',
              color: '#e2f1ff',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.6rem',
              fontFamily: 'Orbitron, sans-serif',
            }}
          >
            <ArrowDownToLine size={15} />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              const next = !sprintOn;
              setSprintOn(next);
              mobileInput.sprint = next;
            }}
            aria-label="Toggle Sprint"
            style={{
              width: btnSize + 4,
              height: btnSize + 4,
              borderRadius: '50%',
              border: `1.5px solid ${sprintOn ? '#fbbf24' : 'rgba(56,189,248,0.52)'}`,
              background: sprintOn ? 'rgba(251,191,36,0.4)' : 'rgba(4, 12, 26, 0.82)',
              color: sprintOn ? '#fde68a' : '#7dd3fc',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.56rem',
              fontFamily: 'Orbitron, sans-serif',
              fontWeight: 700,
              gap: '1px',
            }}
          >
            <Zap size={15} />
            <span>RUN</span>
          </button>
        </div>

        {/* Compact context pill positioned neatly between joystick & ACT on narrow portrait */}
        {nearbyTarget && isNarrowPortrait && (
          <div
            className="mobile-hud-chip font-display"
            style={{
              position: 'fixed',
              bottom: 'max(16px, env(safe-area-inset-bottom))',
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: '0.58rem',
              fontWeight: 700,
              letterSpacing: '0.04em',
              color: nearbyTarget.color,
              borderColor: nearbyTarget.color,
              padding: '0.18rem 0.48rem',
              whiteSpace: 'nowrap',
              maxWidth: 'calc(100vw - 196px)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              pointerEvents: 'none',
            }}
          >
            {formatCompactTargetLabel(nearbyTarget.label)}
          </div>
        )}

        {/* Context-sensitive Interact Button ([E] equivalent) */}
        <button
          type="button"
          disabled={!nearbyTarget}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (!nearbyTarget) return;
            openTerminal({
              kind: nearbyTarget.kind,
              processIndex: nearbyTarget.processIndex,
              doorId: nearbyTarget.doorId,
              portalTargetEnv: nearbyTarget.portalTargetEnv,
            });
          }}
          aria-label="Interact"
          style={{
            pointerEvents: 'auto',
            width: actSize,
            height: actSize,
            borderRadius: '50%',
            border: `2px solid ${nearbyTarget ? nearbyTarget.color : 'rgba(100,116,139,0.4)'}`,
            background: nearbyTarget ? 'rgba(6, 26, 48, 0.9)' : 'rgba(4, 12, 26, 0.62)',
            color: nearbyTarget ? '#fff' : '#64748b',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'Orbitron, sans-serif',
            fontSize: '0.6rem',
            fontWeight: 800,
            gap: '1px',
          }}
        >
          <Hand size={isShortLandscape ? 18 : 20} />
          <span>ACT</span>
        </button>
      </div>
    </div>
  );
};
