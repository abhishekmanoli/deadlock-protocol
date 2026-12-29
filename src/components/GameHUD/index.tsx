import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Cpu,
  HardDrive,
  Wifi,
  ShieldCheck,
  AlertTriangle,
  Crosshair,
  Bot,
  HelpCircle,
  Navigation,
  X,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { computeRank } from '../../game/ScoreManager';
import { getMissionById } from '../../game/CampaignManager';
import { getProcessMeta } from '../../algorithms/bankersAlgorithm';
import { computeMissionGuidance } from '../../game/guidanceEngine';
import { ENVIRONMENTS } from '../../scenes/environmentRegistry';
import { useDeviceCapabilities } from '../../utils/deviceCapabilities';
import { AcademicModeOverlay } from '../AcademicMode';
import { TrainingSimulator } from '../TrainingSimulator';
import { HolographicTerminal } from '../HolographicTerminal';

/** Sleek translucent circular/rounded PC-game tactical radar showing servers, portals, live waypoint & player heading */
const RadarMinimap: React.FC<{ targetProcessIndex?: number; size?: number; crispMobile?: boolean }> = ({
  targetProcessIndex,
  size = 114,
  crispMobile = false,
}) => {
  const playerX = useGameStore((s) => s.playerX);
  const playerZ = useGameStore((s) => s.playerZ);
  const playerYaw = useGameStore((s) => s.playerYaw);
  const systemState = useGameStore((s) => s.systemState);
  const finishFlags = useGameStore((s) => s.finishFlags);
  const mode = useGameStore((s) => s.mode);
  const currentMissionId = useGameStore((s) => s.currentMissionId);
  const currentRequestIndex = useGameStore((s) => s.currentRequestIndex);
  const activeEnvironmentId = useGameStore((s) => s.activeEnvironmentId);
  const envCfg = ENVIRONMENTS[activeEnvironmentId];

  const mission = getMissionById(currentMissionId);
  const pendingReqIdx =
    mode === 'CAMPAIGN' &&
    (mission.kind === 'RESOURCE_REQUEST_CHALLENGE' || mission.kind === 'ATTACK_DEFENCE')
      ? mission.requests?.[currentRequestIndex]?.processIndex ?? null
      : null;

  const cx = size / 2;
  const cy = size / 2;
  const maxSpan = Math.max(
    Math.abs(envCfg.bounds.minX),
    Math.abs(envCfg.bounds.maxX),
    Math.abs(envCfg.bounds.minZ),
    Math.abs(envCfg.bounds.maxZ),
    6,
  );
  const scale = (size / 2 - 12) / maxSpan;

  const px = cx + playerX * scale;
  const py = cy + playerZ * scale;
  const deg = (-playerYaw * 180) / Math.PI;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: crispMobile ? 'rgba(4, 12, 26, 0.88)' : 'rgba(4, 12, 24, 0.56)',
        backdropFilter: crispMobile ? 'none' : 'blur(8px)',
        WebkitBackdropFilter: crispMobile ? 'none' : 'blur(8px)',
        border: '1px solid rgba(56, 189, 248, 0.42)',
        boxShadow: crispMobile ? '0 2px 10px rgba(0, 0, 0, 0.55)' : '0 4px 18px rgba(0, 0, 0, 0.45)',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Subtle range rings */}
        <circle cx={cx} cy={cy} r={size * 0.36} fill="none" stroke="rgba(56,189,248,0.14)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={size * 0.18} fill="none" stroke="rgba(56,189,248,0.12)" strokeWidth="1" />

        {/* Room footprint */}
        <rect
          x={cx + envCfg.bounds.minX * scale}
          y={cy + envCfg.bounds.minZ * scale}
          width={(envCfg.bounds.maxX - envCfg.bounds.minX) * scale}
          height={(envCfg.bounds.maxZ - envCfg.bounds.minZ) * scale}
          rx="4"
          fill="rgba(12, 28, 52, 0.42)"
          stroke="rgba(56,189,248,0.3)"
          strokeWidth="1"
        />

        {/* Physical airlock portals (small diamonds) */}
        {envCfg.portals.map((pt) => {
          const tx = cx + pt.x * scale;
          const ty = cy + pt.z * scale;
          return (
            <polygon
              key={pt.id}
              points={`${tx},${ty - 4} ${tx + 4},${ty} ${tx},${ty + 4} ${tx - 4},${ty}`}
              fill={pt.color}
              opacity="0.9"
            />
          );
        })}

        {/* Server stations */}
        {systemState.processLabels.map((lbl, i) => {
          const c = envCfg.stationCoords[i];
          if (!c) return null;
          const sx = cx + c.x * scale;
          const sy = cy + c.z * scale;
          const meta = getProcessMeta(i, lbl);
          const done = finishFlags[i];
          const alert = pendingReqIdx === i;
          const isTarget = targetProcessIndex === i;
          return (
            <g key={lbl}>
              {(alert || isTarget) && (
                <circle
                  cx={sx}
                  cy={sy}
                  r={isTarget ? 8.5 : 7}
                  fill="none"
                  stroke={alert ? '#fbbf24' : '#22d3ee'}
                  strokeWidth="1.4"
                  strokeDasharray={isTarget ? '3 2' : undefined}
                  opacity="0.95"
                />
              )}
              <circle
                cx={sx}
                cy={sy}
                r="3.2"
                fill={alert ? '#fbbf24' : done ? '#10b981' : meta.accentColor}
              />
            </g>
          );
        })}

        {/* Player heading wedge & arrow */}
        <g transform={`translate(${px}, ${py}) rotate(${deg})`}>
          <path d="M 0 0 L -8 -16 L 8 -16 Z" fill="rgba(56,189,248,0.28)" />
          <polygon points="0,-5 3.4,3.4 0,1.2 -3.4,3.4" fill="#ffffff" />
        </g>
      </svg>
    </div>
  );
};

export const GameHUD: React.FC = () => {
  const mode = useGameStore((s) => s.mode);
  const currentMissionId = useGameStore((s) => s.currentMissionId);
  const academicMode = useGameStore((s) => s.academicMode);
  const activeTerminal = useGameStore((s) => s.activeTerminal);
  const nearbyTarget = useGameStore((s) => s.nearbyTarget);
  const aiMessage = useGameStore((s) => s.aiMessage);
  const aiTone = useGameStore((s) => s.aiTone);
  const systemState = useGameStore((s) => s.systemState);
  const safetyResult = useGameStore((s) => s.safetyResult);
  const manualSequenceLabels = useGameStore((s) => s.manualSequenceLabels);
  const inspectedProcessIndices = useGameStore((s) => s.inspectedProcessIndices);
  const resolvedRequestIndices = useGameStore((s) => s.resolvedRequestIndices);
  const finishFlags = useGameStore((s) => s.finishFlags);
  const xp = useGameStore((s) => s.xp);
  const systemHealth = useGameStore((s) => s.systemHealth);
  const toasts = useGameStore((s) => s.toasts);
  const globalAlertState = useGameStore((s) => s.globalAlertState);
  const currentZoneName = useGameStore((s) => s.currentZoneName);
  const isCrouching = useGameStore((s) => s.isCrouching);
  const isTransitioning = useGameStore((s) => s.isTransitioning);
  const showGuidanceHelp = useGameStore((s) => s.showGuidanceHelp);
  const toggleGuidanceHelp = useGameStore((s) => s.toggleGuidanceHelp);
  const setShowGuidanceHelp = useGameStore((s) => s.setShowGuidanceHelp);
  const autoHintsEnabled = useGameStore((s) => s.autoHintsEnabled);
  const setAutoHintsEnabled = useGameStore((s) => s.setAutoHintsEnabled);
  const atlasVoiceEnabled = useGameStore((s) => s.atlasVoiceEnabled);
  const setAtlasVoiceEnabled = useGameStore((s) => s.setAtlasVoiceEnabled);
  const recordHintUsed = useGameStore((s) => s.recordHintUsed);
  const activeEnvironmentId = useGameStore((s) => s.activeEnvironmentId);
  const workVector = useGameStore((s) => s.workVector);
  const currentRequestIndex = useGameStore((s) => s.currentRequestIndex);
  const playerX = useGameStore((s) => s.playerX);
  const playerZ = useGameStore((s) => s.playerZ);
  const playerYaw = useGameStore((s) => s.playerYaw);
  const helpLevel = useGameStore((s) => s.helpLevel);

  const [hintTier, setHintTier] = useState<1 | 2 | 3>(1);

  const dismissToast = useGameStore((s) => s.dismissToast);
  const openTerminal = useGameStore((s) => s.openTerminal);

  const rank = computeRank(xp);
  const mission = getMissionById(currentMissionId);
  const caps = useDeviceCapabilities();
  const hasTouch = caps.hasTouch;
  const isShortLandscape = hasTouch && !caps.isPortrait && caps.height <= 500;
  const isNarrowPortrait = hasTouch && caps.isPortrait && caps.width < 600;
  const radarSize = isNarrowPortrait ? 72 : isShortLandscape ? 72 : hasTouch ? 88 : 114;

  const guidance =
    mode === 'CAMPAIGN'
      ? computeMissionGuidance({
          mission,
          env: ENVIRONMENTS[activeEnvironmentId],
          systemState,
          workVector,
          finishFlags,
          inspectedProcessIndices,
          currentRequestIndex,
          playerX,
          playerZ,
          playerYaw,
          helpLevel,
          isMobile: hasTouch,
        })
      : null;

  // Suppress redundant bottom-left ATLAS subtitle on touch devices when it repeats objective / keycaps
  const isRedundantAiMessage =
    hasTouch &&
    /virtual joystick|touch joystick|glowing waypoint|press \[?e\]?|\[tab\]|\[esc\]|press \[?h\]?/i.test(aiMessage);

  const progressText =
    mission.kind === 'INSPECT_SYSTEMS'
      ? `${inspectedProcessIndices.length}/${mission.requiredInspections ?? 5}`
      : mission.kind === 'RESOURCE_REQUEST_CHALLENGE' || mission.kind === 'ATTACK_DEFENCE'
        ? `${resolvedRequestIndices.length}/${mission.requests?.length ?? 0}`
        : `${finishFlags.filter(Boolean).length}/${finishFlags.length}`;

  const showExploreHUD = mode !== 'TRAINING' && !academicMode && !activeTerminal;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 20,
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Subtle cinematic edge vignette */}
      <div className="game-vignette" style={{ position: 'fixed', inset: 0, zIndex: -2 }} />

      {/* Smooth black fade during physical airlock door transitions */}
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 55,
              background: '#020611',
              pointerEvents: 'none',
            }}
          />
        )}
      </AnimatePresence>

      {/* Safe / Unsafe state vignettes */}
      {globalAlertState === 'UNSAFE' && (
        <div className="unsafe-vignette" style={{ position: 'fixed', inset: 0, zIndex: -1 }} />
      )}
      {globalAlertState === 'SAFE' && (
        <div className="safe-vignette" style={{ position: 'fixed', inset: 0, zIndex: -1 }} />
      )}

      {/* ULTRA-MINIMAL PC-GAME CORNER HUD (Zero website navbar, zero dashboard cards!) */}
      {showExploreHUD && (
        <>
          {/* TOP LEFT: Diegetic mission title + compact single-line objective */}
          <div
            className={hasTouch ? 'mobile-hud-chip' : 'game-hud-text'}
            style={{
              position: 'fixed',
              top: hasTouch ? 'max(8px, env(safe-area-inset-top))' : 20,
              left: hasTouch ? 'max(10px, env(safe-area-inset-left))' : 24,
              maxWidth: isNarrowPortrait
                ? 'calc(100vw - 108px)'
                : hasTouch
                  ? isShortLandscape
                    ? 'min(232px, 31vw)'
                    : 'min(260px, 36vw)'
                  : 'min(340px, 50vw)',
              borderLeft: '2.5px solid #22d3ee',
              padding: hasTouch ? '0.32rem 0.56rem' : undefined,
              paddingLeft: hasTouch ? '0.56rem' : '0.68rem',
            }}
          >
            <div
              className="font-display"
              style={{
                fontSize: hasTouch ? 'clamp(0.58rem, 1.8vw, 0.66rem)' : '0.66rem',
                fontWeight: 700,
                letterSpacing: hasTouch ? '0.07em' : '0.14em',
                color: '#7dd3fc',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {mode === 'CAMPAIGN' ? mission.title.toUpperCase() : 'FREE PLAY'}
              </span>
              {mode === 'CAMPAIGN' && (
                <span className="font-mono" style={{ fontSize: '0.62rem', color: '#fde68a', flexShrink: 0 }}>
                  {progressText}
                </span>
              )}
            </div>
            {hasTouch ? (
              <div
                className="font-mono"
                style={{
                  marginTop: '0.14rem',
                  fontSize: 'clamp(0.6rem, 1.9vw, 0.68rem)',
                  color: '#f0f9ff',
                  lineHeight: 1.25,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.28rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {guidance?.target ? (
                  <>
                    <Navigation size={11} color={guidance.target.color} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {guidance.target.shortLabel} · {guidance.distanceMeters.toFixed(1)}m
                    </span>
                  </>
                ) : (
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {guidance?.actionInstruction ?? 'Explore facility sectors.'}
                  </span>
                )}
              </div>
            ) : (
              <>
                <div
                  style={{
                    marginTop: '0.22rem',
                    fontSize: '0.78rem',
                    color: 'rgba(240, 249, 255, 0.92)',
                    lineHeight: 1.32,
                  }}
                >
                  {mode === 'CAMPAIGN' && guidance
                    ? guidance.actionInstruction
                    : 'Explore facility sectors via airlock doors or inspect P0–P4 bays.'}
                </div>
                {guidance?.target && (
                  <div
                    className="font-mono"
                    style={{
                      marginTop: '0.28rem',
                      fontSize: '0.62rem',
                      color: guidance.target.color,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.32rem',
                    }}
                  >
                    <Navigation size={10} /> {guidance.target.shortLabel} · {guidance.distanceMeters.toFixed(1)}m · {guidance.conceptTag}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Subtle off-screen directional edge indicator when objective is behind/beside player */}
          {guidance?.target && guidance.isOffscreen && !isShortLandscape && (
            <div
              className={hasTouch ? 'mobile-hud-chip font-display' : 'game-hud-text font-display'}
              style={{
                position: 'fixed',
                top: '50%',
                left: guidance.relativeBearingRad < 0 ? 14 : undefined,
                right: guidance.relativeBearingRad >= 0 ? 14 : undefined,
                transform: 'translateY(-50%)',
                fontSize: hasTouch ? '0.64rem' : '0.62rem',
                fontWeight: 700,
                color: guidance.target.color,
                background: 'rgba(4,12,26,0.86)',
                border: `1px solid ${guidance.target.color}`,
                borderRadius: '6px',
                padding: '0.25rem 0.48rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.28rem',
              }}
            >
              {guidance.relativeBearingRad < 0 ? '◄' : ''} {guidance.target.shortLabel} {guidance.distanceMeters.toFixed(0)}m {guidance.relativeBearingRad >= 0 ? '►' : ''}
            </div>
          )}

          {/* TOP RIGHT: Compact circular radar + location + thin HP bar (+ desktop keycaps hidden on touch) */}
          <div
            style={{
              position: 'fixed',
              top: hasTouch ? 'max(8px, env(safe-area-inset-top))' : 18,
              right: hasTouch ? 'max(10px, env(safe-area-inset-right))' : 22,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: hasTouch ? '0.18rem' : '0.32rem',
            }}
          >
            <RadarMinimap targetProcessIndex={guidance?.target?.processIndex} size={radarSize} crispMobile={hasTouch} />
            <div
              className={hasTouch ? 'mobile-hud-chip font-display' : 'game-hud-text font-display'}
              style={{
                fontSize: hasTouch ? '0.58rem' : '0.58rem',
                fontWeight: 700,
                letterSpacing: hasTouch ? '0.07em' : '0.12em',
                color: '#e0f2fe',
                textTransform: 'uppercase',
                padding: hasTouch ? '0.12rem 0.4rem' : undefined,
                borderRadius: hasTouch ? '4px' : undefined,
                borderColor: hasTouch ? 'rgba(56,189,248,0.28)' : undefined,
              }}
            >
              {hasTouch ? ENVIRONMENTS[activeEnvironmentId].shortName : currentZoneName}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem' }}>
              <div
                style={{
                  width: hasTouch ? 56 : 72,
                  height: 4,
                  borderRadius: 2,
                  background: 'rgba(15, 23, 42, 0.85)',
                  overflow: 'hidden',
                  border: '1px solid rgba(56,189,248,0.28)',
                }}
              >
                <div
                  style={{
                    width: `${systemHealth}%`,
                    height: '100%',
                    background: systemHealth > 40 ? '#34d399' : '#f87171',
                  }}
                />
              </div>
              <span className={hasTouch ? 'font-mono' : 'game-hud-text font-mono'} style={{ fontSize: '0.64rem', color: '#fde68a', fontWeight: 700 }}>
                L{rank.level}
              </span>
            </div>
            {!hasTouch && (
              <div
                className="game-hud-text font-mono"
                style={{
                  fontSize: '0.54rem',
                  letterSpacing: '0.06em',
                  color: 'rgba(203, 213, 225, 0.76)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <span>[ESC] MENU · [TAB] DATA{isCrouching ? ' · CROUCH' : ''}</span>
                {mode === 'CAMPAIGN' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!showGuidanceHelp) recordHintUsed();
                      toggleGuidanceHelp();
                    }}
                    style={{
                      pointerEvents: 'auto',
                      cursor: 'pointer',
                      background: 'rgba(14,165,233,0.22)',
                      border: '1px solid rgba(56,189,248,0.5)',
                      color: '#7dd3fc',
                      borderRadius: '4px',
                      padding: '0.1rem 0.36rem',
                      fontFamily: 'Orbitron, sans-serif',
                      fontSize: '0.52rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.2rem',
                    }}
                  >
                    <HelpCircle size={9} /> HELP [H]
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Compact Non-Blocking 3-Level ATLAS Guidance Drawer (scrollable & centered on touch/short screens) */}
          <AnimatePresence>
            {showGuidanceHelp && guidance && (
              <motion.div
                initial={{ opacity: 0, x: hasTouch ? 0 : 18, y: hasTouch ? 12 : 0 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                exit={{ opacity: 0, x: hasTouch ? 0 : 18, y: hasTouch ? 12 : 0 }}
                className="hud-panel-solid"
                style={
                  hasTouch
                    ? {
                        position: 'fixed',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: 'min(360px, calc(100vw - 24px))',
                        maxHeight: 'calc(100dvh - max(24px, env(safe-area-inset-top)) - max(24px, env(safe-area-inset-bottom)))',
                        overflowY: 'auto',
                        borderRadius: '10px',
                        padding: '0.85rem 0.95rem',
                        pointerEvents: 'auto',
                        zIndex: 48,
                        borderColor: 'rgba(56,189,248,0.55)',
                      }
                    : {
                        position: 'fixed',
                        top: 210,
                        right: 22,
                        width: 'min(320px, 86vw)',
                        borderRadius: '10px',
                        padding: '0.85rem 0.95rem',
                        pointerEvents: 'auto',
                        zIndex: 35,
                        borderColor: 'rgba(56,189,248,0.55)',
                      }
                }
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <div className="font-display" style={{ fontSize: '0.68rem', fontWeight: 700, color: '#7dd3fc', display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
                    <Bot size={13} color="#22d3ee" /> ATLAS GUIDANCE
                  </div>
                  <button type="button" onClick={() => setShowGuidanceHelp(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                    <X size={14} />
                  </button>
                </div>

                {/* 3 Progressive Hint Level Buttons */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.3rem', marginBottom: '0.55rem' }}>
                  {([
                    { t: 1 as const, lbl: 'SUBTLE' },
                    { t: 2 as const, lbl: 'DETAILED' },
                    { t: 3 as const, lbl: 'WORKED' },
                  ]).map((opt) => (
                    <button
                      key={opt.t}
                      type="button"
                      onClick={() => {
                        setHintTier(opt.t);
                        recordHintUsed();
                      }}
                      className="font-display"
                      style={{
                        fontSize: '0.56rem',
                        fontWeight: 700,
                        padding: '0.28rem',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        border: `1px solid ${hintTier === opt.t ? '#22d3ee' : 'rgba(148,163,184,0.28)'}`,
                        background: hintTier === opt.t ? 'rgba(14,165,233,0.3)' : 'rgba(4,12,26,0.7)',
                        color: hintTier === opt.t ? '#fff' : '#94a3b8',
                      }}
                    >
                      {opt.lbl}
                    </button>
                  ))}
                </div>

                <div style={{ fontSize: '0.78rem', color: '#e2f1ff', lineHeight: 1.4, background: 'rgba(3,12,26,0.8)', borderRadius: '6px', padding: '0.55rem 0.65rem', border: '1px solid rgba(56,189,248,0.2)' }}>
                  {hintTier === 1
                    ? guidance.hints.subtle
                    : hintTier === 2
                      ? guidance.hints.detailed
                      : guidance.hints.stepByStep}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.55rem', fontSize: '0.68rem', color: '#94a3b8' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={autoHintsEnabled}
                      onChange={(e) => setAutoHintsEnabled(e.target.checked)}
                    />
                    Auto-hints
                  </label>
                  <button
                    type="button"
                    onClick={() => setAtlasVoiceEnabled(!atlasVoiceEnabled)}
                    style={{
                      background: 'none',
                      border: '1px solid rgba(56,189,248,0.3)',
                      borderRadius: '4px',
                      color: atlasVoiceEnabled ? '#6ee7b7' : '#94a3b8',
                      cursor: 'pointer',
                      padding: '0.16rem 0.42rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.24rem',
                      fontSize: '0.62rem',
                    }}
                  >
                    {atlasVoiceEnabled ? <Volume2 size={11} /> : <VolumeX size={11} />} Voice {atlasVoiceEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* BOTTOM LEFT: Transient notifications & single concise non-duplicate ATLAS instruction */}
          <div
            style={{
              position: 'fixed',
              bottom: isShortLandscape
                ? 'max(118px, calc(env(safe-area-inset-bottom) + 110px))'
                : hasTouch
                  ? 'max(150px, calc(env(safe-area-inset-bottom) + 138px))'
                  : 22,
              left: hasTouch ? 'max(10px, env(safe-area-inset-left))' : 24,
              maxWidth: isNarrowPortrait
                ? 'calc(100vw - 148px)'
                : isShortLandscape
                  ? 'min(230px, 32vw)'
                  : hasTouch
                    ? 'min(260px, 44vw)'
                    : 'min(360px, 46vw)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem',
            }}
          >
            <AnimatePresence>
              {toasts.slice(-1).map((t) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  onClick={() => dismissToast(t.id)}
                  className={hasTouch ? 'mobile-hud-chip' : 'game-hud-text'}
                  style={{
                    borderLeft: `2px solid ${
                      t.kind === 'ACHIEVEMENT'
                        ? '#fbbf24'
                        : t.kind === 'ERROR'
                          ? '#f87171'
                          : t.kind === 'SUCCESS'
                            ? '#34d399'
                            : '#38bdf8'
                    }`,
                    padding: hasTouch ? '0.28rem 0.5rem' : undefined,
                    paddingLeft: hasTouch ? '0.5rem' : '0.6rem',
                    cursor: 'pointer',
                    pointerEvents: 'auto',
                  }}
                >
                  <div className="font-display" style={{ fontSize: hasTouch ? '0.64rem' : '0.6rem', fontWeight: 700, color: t.kind === 'ACHIEVEMENT' ? '#fde68a' : '#7dd3fc', letterSpacing: '0.07em' }}>
                    {t.title}
                  </div>
                  <div style={{ fontSize: hasTouch ? '0.68rem' : '0.72rem', color: '#e2f1ff' }}>{t.message}</div>
                </motion.div>
              ))}
            </AnimatePresence>

            {!isRedundantAiMessage && (
              <div
                className={hasTouch ? 'mobile-hud-chip' : 'game-hud-text'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.42rem',
                  fontSize: hasTouch ? '0.68rem' : '0.74rem',
                  padding: hasTouch ? '0.26rem 0.52rem' : undefined,
                  color: aiTone === 'ALERT' ? '#fde68a' : aiTone === 'SAFE' ? '#a7f3d0' : 'rgba(224,242,254,0.88)',
                }}
              >
                <Bot size={13} color={aiTone === 'ALERT' ? '#fbbf24' : aiTone === 'SAFE' ? '#34d399' : '#22d3ee'} style={{ flexShrink: 0 }} />
                <span>{aiMessage}</span>
              </div>
            )}
          </div>

          {/* BOTTOM CENTER: Desktop [E] interaction prompt (hidden on touch — ACT button handles mobile interaction!) */}
          <AnimatePresence>
            {nearbyTarget && !hasTouch && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                onClick={() =>
                  openTerminal({
                    kind: nearbyTarget.kind,
                    processIndex: nearbyTarget.processIndex,
                    doorId: nearbyTarget.doorId,
                    portalTargetEnv: nearbyTarget.portalTargetEnv,
                  })
                }
                style={{
                  position: 'fixed',
                  bottom: 24,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  padding: '0.42rem 0.9rem',
                  borderRadius: '6px',
                  border: `1px solid ${nearbyTarget.color}`,
                  background: 'rgba(4, 14, 28, 0.78)',
                  backdropFilter: 'blur(8px)',
                  color: '#f0f9ff',
                  cursor: 'pointer',
                  pointerEvents: 'auto',
                  boxShadow: `0 4px 20px rgba(0,0,0,0.5), 0 0 14px ${nearbyTarget.color}33`,
                }}
              >
                <span
                  className="font-display"
                  style={{
                    background: nearbyTarget.color,
                    color: '#020617',
                    fontSize: '0.72rem',
                    fontWeight: 900,
                    padding: '0.14rem 0.42rem',
                    borderRadius: '3px',
                  }}
                >
                  E
                </span>
                <span className="font-display" style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.07em' }}>
                  {nearbyTarget.promptText}
                </span>
              </motion.button>
            )}
          </AnimatePresence>

          {/* Subtle upper-center reticle only when locked onto an interactable */}
          {nearbyTarget && (
            <div
              style={{
                position: 'fixed',
                top: '44%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                pointerEvents: 'none',
              }}
            >
              <Crosshair
                size={18}
                color={nearbyTarget.color}
                strokeWidth={2}
                style={{ filter: `drop-shadow(0 0 6px ${nearbyTarget.color})` }}
              />
            </div>
          )}

          {/* TELEMETRY: Bottom-right on desktop (unchanged); non-overlapping compact chip on mobile/touch */}
          <div
            className={hasTouch ? 'mobile-hud-chip font-mono' : 'game-hud-text font-mono'}
            style={
              hasTouch
                ? isNarrowPortrait
                  ? {
                      position: 'fixed',
                      top: 'max(96px, calc(env(safe-area-inset-top) + 92px))',
                      left: 'max(10px, env(safe-area-inset-left))',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.42rem',
                      fontSize: '0.62rem',
                      padding: '0.2rem 0.48rem',
                      whiteSpace: 'nowrap',
                      maxWidth: 'calc(100vw - 108px)',
                    }
                  : {
                      position: 'fixed',
                      top: isShortLandscape
                        ? 'max(46px, calc(env(safe-area-inset-top) + 42px))'
                        : 'max(52px, calc(env(safe-area-inset-top) + 48px))',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontSize: '0.66rem',
                      padding: '0.2rem 0.52rem',
                      whiteSpace: 'nowrap',
                    }
                : {
                    position: 'fixed',
                    bottom: 22,
                    right: 24,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    fontSize: '0.72rem',
                    background: 'rgba(4, 12, 24, 0.44)',
                    backdropFilter: 'blur(6px)',
                    border: '1px solid rgba(56, 189, 248, 0.2)',
                    borderRadius: '6px',
                    padding: '0.32rem 0.72rem',
                  }
            }
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
              <Cpu size={12} color="#38bdf8" /> <b style={{ color: '#f0f9ff' }}>{systemState.available[0] ?? 0}</b>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
              <HardDrive size={12} color="#c084fc" /> <b style={{ color: '#f0f9ff' }}>{systemState.available[1] ?? 0}</b>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.24rem' }}>
              <Wifi size={12} color="#34d399" /> <b style={{ color: '#f0f9ff' }}>{systemState.available[2] ?? 0}</b>
            </span>
            <span
              style={{
                borderLeft: '1px solid rgba(148,163,184,0.28)',
                paddingLeft: '0.55rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.24rem',
                fontSize: '0.64rem',
                fontWeight: 700,
                color: safetyResult.isSafe ? '#34d399' : '#f87171',
              }}
            >
              {manualSequenceLabels.length > 0 ? (
                <span>{manualSequenceLabels.join('→')}</span>
              ) : safetyResult.isSafe ? (
                <>
                  <ShieldCheck size={12} /> SAFE
                </>
              ) : (
                <>
                  <AlertTriangle size={12} /> UNSAFE
                </>
              )}
            </span>
          </div>
        </>
      )}

      {/* Interactive Holographic Server / Facility Terminals */}
      <HolographicTerminal />

      {/* Training Simulator Overlay */}
      {mode === 'TRAINING' && !academicMode && <TrainingSimulator />}

      {/* Academic Transparency Mode */}
      <AcademicModeOverlay />
    </div>
  );
};
