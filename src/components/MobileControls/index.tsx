import React, { useEffect, useRef, useState } from 'react';
import { Pause, Terminal, RotateCw, Zap, Hand, X, ArrowDownToLine } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { mobileInput, resetMobileInput } from '../../game/mobileInput';
import { useDeviceCapabilities } from '../../utils/deviceCapabilities';

const JOYSTICK_RADIUS = 52;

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
  const openTerminal = useGameStore((s) => s.openTerminal);
  const setCrouching = useGameStore((s) => s.setCrouching);

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprintOn, setSprintOn] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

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
    const clamped = Math.min(JOYSTICK_RADIUS, dist);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 0.001 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0.001 ? Math.sin(ang) * clamped : 0;
    setKnob({ x: kx, y: ky });
    mobileInput.moveX = kx / JOYSTICK_RADIUS;
    mobileInput.moveY = -ky / JOYSTICK_RADIUS; // up on screen = forward (+1)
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
    camPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    camLast.current = { x: e.clientX, y: e.clientY };
  };

  const onCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    mobileInput.lookDeltaX += e.clientX - camLast.current.x;
    mobileInput.lookDeltaY += e.clientY - camLast.current.y;
    camLast.current = { x: e.clientX, y: e.clientY };
  };

  const onCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    camPointerId.current = null;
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
      {/* Subtle dismissible rotate-device suggestion for portrait phones */}
      {caps.deviceClass === 'mobile' && caps.isPortrait && !rotateDismissed && (
        <div
          className="hud-panel-solid"
          style={{
            position: 'fixed',
            top: 'max(124px, env(safe-area-inset-top))',
            left: '50%',
            transform: 'translateX(-50%)',
            borderRadius: '999px',
            padding: '0.36rem 0.82rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontSize: '0.66rem',
            color: '#e0f2fe',
            pointerEvents: 'auto',
            zIndex: 30,
          }}
        >
          <RotateCw size={13} color="#22d3ee" />
          <span className="font-display">ROTATE FOR LANDSCAPE</span>
          <button
            type="button"
            onClick={() => setRotateDismissed(true)}
            aria-label="Dismiss rotate hint"
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}
          >
            <X size={13} />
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

      {/* Touch Pause + Academic quick buttons (since phones have no ESC/TAB keys) */}
      <div
        style={{
          position: 'fixed',
          top: 'max(14px, env(safe-area-inset-top))',
          left: '50%',
          transform: 'translateX(-50%)',
          display: caps.deviceClass === 'mobile' && caps.isPortrait && !rotateDismissed ? 'none' : 'flex',
          gap: '0.45rem',
          pointerEvents: 'auto',
        }}
      >
        <button
          type="button"
          onClick={() => toggleAcademicMode()}
          aria-label="Open Academic Data"
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: '1px solid rgba(168,85,247,0.5)',
            background: 'rgba(6, 14, 30, 0.72)',
            color: '#d8b4fe',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Terminal size={16} />
        </button>
        <button
          type="button"
          onClick={() => setPaused(true)}
          aria-label="Pause Game"
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: '1px solid rgba(56,189,248,0.5)',
            background: 'rgba(6, 14, 30, 0.72)',
            color: '#7dd3fc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Pause size={16} />
        </button>
      </div>

      {/* LEFT THUMB: Ergonomic Virtual Joystick */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        aria-label="Movement Joystick"
        style={{
          position: 'fixed',
          left: 'max(22px, env(safe-area-inset-left))',
          bottom: 'max(26px, env(safe-area-inset-bottom))',
          width: JOYSTICK_RADIUS * 2 + 12,
          height: JOYSTICK_RADIUS * 2 + 12,
          borderRadius: '50%',
          background: 'rgba(6, 16, 34, 0.44)',
          border: '1.5px solid rgba(56, 189, 248, 0.42)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      >
        <div
          style={{
            width: 46,
            height: 46,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(56,189,248,0.85), rgba(14,165,233,0.45))',
            border: '1.5px solid #bae6fd',
            boxShadow: '0 0 14px rgba(34,211,238,0.45)',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            transition: joyPointerId.current === null ? 'transform 0.1s ease-out' : 'none',
          }}
        />
      </div>

      {/* RIGHT THUMB: Sprint / Crouch / Interact Action Cluster */}
      <div
        style={{
          position: 'fixed',
          right: 'max(22px, env(safe-area-inset-right))',
          bottom: 'max(74px, env(safe-area-inset-bottom))',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '0.6rem',
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', gap: '0.6rem', pointerEvents: 'auto' }}>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              setCrouching(!isCrouching);
            }}
            aria-label="Toggle Crouch"
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              border: `1.5px solid ${isCrouching ? '#a855f7' : 'rgba(148,163,184,0.42)'}`,
              background: isCrouching ? 'rgba(168,85,247,0.34)' : 'rgba(6, 16, 34, 0.56)',
              color: '#e2f1ff',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.52rem',
              fontFamily: 'Orbitron, sans-serif',
            }}
          >
            <ArrowDownToLine size={16} />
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
              width: 56,
              height: 56,
              borderRadius: '50%',
              border: `1.5px solid ${sprintOn ? '#fbbf24' : 'rgba(56,189,248,0.48)'}`,
              background: sprintOn ? 'rgba(251,191,36,0.34)' : 'rgba(6, 16, 34, 0.56)',
              color: sprintOn ? '#fde68a' : '#7dd3fc',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.5rem',
              fontFamily: 'Orbitron, sans-serif',
              fontWeight: 700,
              gap: '2px',
            }}
          >
            <Zap size={17} />
            <span>RUN</span>
          </button>
        </div>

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
            width: 68,
            height: 68,
            borderRadius: '50%',
            border: `2px solid ${nearbyTarget ? nearbyTarget.color : 'rgba(100,116,139,0.35)'}`,
            background: nearbyTarget ? `${nearbyTarget.color}38` : 'rgba(6, 16, 34, 0.4)',
            color: nearbyTarget ? '#fff' : '#64748b',
            boxShadow: nearbyTarget ? `0 0 22px ${nearbyTarget.color}66` : 'none',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'Orbitron, sans-serif',
            fontSize: '0.5rem',
            fontWeight: 800,
            gap: '2px',
          }}
        >
          <Hand size={20} />
          <span>ACT</span>
        </button>
      </div>
    </div>
  );
};
