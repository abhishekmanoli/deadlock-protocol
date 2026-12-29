import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Sliders,
  GraduationCap,
  HelpCircle,
  SkipForward,
  ShieldAlert,
  Settings,
  Map,
  RotateCcw,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { audioEngine } from '../../game/audioEngine';
import { useDeviceCapabilities } from '../../utils/deviceCapabilities';

const BOOT_LINES = [
  'YEAR 2149 // NEXUS-9 MUNICIPAL GRID ONLINE.',
  'ATLAS CENTRAL AI: CORRUPTED UPDATE DETECTED.',
  'WARNING: UNSAFE RESOURCE ALLOCATION IN PROGRESS.',
  'FIVE CRITICAL INFRASTRUCTURE SECTORS COMPETING.',
  'DEPLOYING SYSTEMS RECOVERY ENGINEER: ALEX.',
];

export const IntroSequence: React.FC = () => {
  const enterMode = useGameStore((s) => s.enterMode);
  const newGame = useGameStore((s) => s.newGame);
  const continueGame = useGameStore((s) => s.continueGame);
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const currentMissionId = useGameStore((s) => s.currentMissionId);
  const setShowHowToPlay = useGameStore((s) => s.setShowHowToPlay);
  const setShowSettings = useGameStore((s) => s.setShowSettings);
  const setShowMissionSelect = useGameStore((s) => s.setShowMissionSelect);
  const xp = useGameStore((s) => s.xp);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);

  const [phase, setPhase] = useState<'BOOT' | 'TITLE'>('BOOT');
  const [visibleLines, setVisibleLines] = useState<number>(0);
  const caps = useDeviceCapabilities();
  const isCompactMenu = caps.hasTouch && (caps.width < 960 || caps.height <= 500);
  const isShortLandscape = isCompactMenu && !caps.isPortrait && caps.height <= 500;
  const isNarrowPortrait = isCompactMenu && caps.isPortrait && caps.width < 600;

  useEffect(() => {
    if (phase !== 'BOOT') return;
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 1;
      setVisibleLines(idx);
      audioEngine.playBootTick();
      if (idx >= BOOT_LINES.length) {
        window.clearInterval(timer);
        window.setTimeout(() => {
          setPhase('TITLE');
        }, 700);
      }
    }, 520);
    return () => window.clearInterval(timer);
  }, [phase]);

  const skipIntro = () => {
    audioEngine.playClick();
    setPhase('TITLE');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 40,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'auto',
      }}
    >
      <AnimatePresence mode="wait">
        {phase === 'BOOT' ? (
          <motion.div
            key="boot"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.65 }}
            style={{
              position: 'fixed',
              inset: 0,
              background: '#01040b',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: isCompactMenu ? 'max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right)) max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left))' : '2rem',
              overflowY: 'auto',
            }}
          >
            <div
              className="scanlines"
              style={{ position: 'absolute', inset: 0 }}
            />
            <div
              style={{
                maxWidth: 680,
                width: '100%',
                border: '1px solid rgba(34, 211, 238, 0.25)',
                background: 'rgba(3, 12, 28, 0.84)',
                padding: isCompactMenu ? '1.1rem 1.15rem' : '2rem 2.2rem',
                borderRadius: '8px',
                boxShadow: '0 0 60px rgba(6, 182, 212, 0.14)',
                position: 'relative',
              }}
            >
              <div
                className="font-mono"
                style={{
                  fontSize: '0.72rem',
                  color: '#38bdf8',
                  letterSpacing: '0.18em',
                  marginBottom: '1.25rem',
                  opacity: 0.8,
                }}
              >
                // KERNEL BOOT :: DEADLOCK_AVOIDANCE_PROTOCOL v4.2
              </div>

              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.8rem',
                  minHeight: '165px',
                }}
              >
                {BOOT_LINES.slice(0, visibleLines).map((line, idx) => {
                  const isWarning = line.startsWith('WARNING');
                  const isUnknown = line.includes('UNKNOWN');
                  return (
                    <motion.div
                      key={line}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25 }}
                      style={{
                        fontSize: '0.96rem',
                        letterSpacing: '0.07em',
                        color: isWarning
                          ? '#f87171'
                          : isUnknown
                            ? '#fbbf24'
                            : '#7dd3fc',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.6rem',
                      }}
                    >
                      <span style={{ opacity: 0.55 }}>&gt;</span>
                      {isWarning && <ShieldAlert size={16} />}
                      <span>{line}</span>
                      {idx === visibleLines - 1 && (
                        <span className="cursor-blink" style={{ color: '#22d3ee' }}>
                          ▊
                        </span>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              <div
                style={{
                  marginTop: '1.8rem',
                  height: 3,
                  background: 'rgba(14, 165, 233, 0.16)',
                  overflow: 'hidden',
                  borderRadius: 2,
                }}
              >
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: `${(visibleLines / BOOT_LINES.length) * 100}%` }}
                  transition={{ duration: 0.45 }}
                  style={{
                    height: '100%',
                    background: 'linear-gradient(90deg, #06b6d4, #a855f7, #ef4444)',
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={skipIntro}
              className="cyber-btn-ghost"
              style={{ marginTop: '1.4rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <SkipForward size={14} /> SKIP INTRO
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: isCompactMenu ? 'space-between' : 'space-between',
              overflowY: 'auto',
              padding: isShortLandscape
                ? 'max(0.55rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right)) max(0.5rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left))'
                : isNarrowPortrait
                  ? 'max(1rem, env(safe-area-inset-top)) max(0.9rem, env(safe-area-inset-right)) max(1rem, env(safe-area-inset-bottom)) max(0.9rem, env(safe-area-inset-left))'
                  : '2.2rem 1.5rem 2.4rem',
              gap: isShortLandscape ? '0.35rem' : isNarrowPortrait ? '0.75rem' : undefined,
              background: isCompactMenu
                ? 'radial-gradient(circle at 50% 48%, rgba(2, 8, 22, 0.45) 0%, rgba(2, 6, 17, 0.8) 68%, rgba(2, 6, 17, 0.94) 100%)'
                : 'radial-gradient(circle at 50% 48%, rgba(2, 8, 22, 0.2) 0%, rgba(2, 6, 17, 0.72) 70%, rgba(2, 6, 17, 0.9) 100%)',
            }}
          >
            {/* Top Status Strip */}
            <div
              style={{
                width: '100%',
                maxWidth: 1120,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.4rem',
              }}
            >
              <div
                className="font-mono"
                style={{
                  fontSize: isCompactMenu ? '0.58rem' : '0.7rem',
                  letterSpacing: isCompactMenu ? '0.09em' : '0.16em',
                  color: '#38bdf8',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.42rem',
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: '#22d3ee',
                    boxShadow: '0 0 10px #22d3ee',
                    flexShrink: 0,
                  }}
                />
                <span>{isCompactMenu ? "BANKER'S ALGORITHM :: 3D SIM" : "BANKER'S ALGORITHM :: LIVE 3D SIMULATION"}</span>
              </div>
              {xp > 0 && (
                <div
                  className="font-mono"
                  style={{
                    fontSize: isCompactMenu ? '0.6rem' : '0.72rem',
                    color: '#a7f3d0',
                    background: 'rgba(16, 185, 129, 0.16)',
                    border: '1px solid rgba(52, 211, 153, 0.38)',
                    padding: isCompactMenu ? '0.18rem 0.48rem' : '0.28rem 0.65rem',
                    borderRadius: '4px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {completedMissionIds.length}/5 MISSIONS · {xp} XP
                </div>
              )}
            </div>

            {/* Center Title & CTA */}
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.1 }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                width: '100%',
                maxWidth: isCompactMenu ? 720 : 780,
              }}
            >
              <div
                className="badge"
                style={{
                  background: 'rgba(14, 165, 233, 0.16)',
                  border: '1px solid rgba(56, 189, 248, 0.45)',
                  color: '#7dd3fc',
                  marginBottom: isShortLandscape ? '0.35rem' : isNarrowPortrait ? '0.65rem' : '1rem',
                  fontSize: isCompactMenu ? '0.56rem' : '0.62rem',
                }}
              >
                OS PRACTICAL ESA :: DEADLOCK AVOIDANCE
              </div>

              <h1
                className="font-display glow-cyan"
                style={{
                  fontSize: isShortLandscape
                    ? 'clamp(1.6rem, 4.4vw, 2.35rem)'
                    : isNarrowPortrait
                      ? 'clamp(1.55rem, 7.6vw, 2.15rem)'
                      : 'clamp(2.2rem, 5.6vw, 4.4rem)',
                  fontWeight: 900,
                  lineHeight: 1.05,
                  letterSpacing: isCompactMenu ? '0.07em' : '0.1em',
                  color: '#f0f9ff',
                }}
              >
                DEADLOCK PROTOCOL
              </h1>
              <h2
                className="font-display"
                style={{
                  fontSize: isShortLandscape
                    ? 'clamp(0.76rem, 1.8vw, 0.96rem)'
                    : isNarrowPortrait
                      ? 'clamp(0.8rem, 3.6vw, 1.02rem)'
                      : 'clamp(1.05rem, 2.2vw, 1.55rem)',
                  fontWeight: 700,
                  letterSpacing: isCompactMenu ? '0.28em' : '0.42em',
                  color: '#22d3ee',
                  marginTop: isShortLandscape ? '0.2rem' : '0.5rem',
                  textShadow: '0 0 18px rgba(34, 211, 238, 0.5)',
                }}
              >
                CYBER DEFENCE
              </h2>

              <p
                style={{
                  marginTop: isShortLandscape ? '0.35rem' : isNarrowPortrait ? '0.65rem' : '1.15rem',
                  fontSize: isShortLandscape ? '0.78rem' : isNarrowPortrait ? '0.88rem' : '1.05rem',
                  letterSpacing: isCompactMenu ? '0.03em' : '0.06em',
                  color: '#bae6fd',
                  maxWidth: 580,
                  fontWeight: 500,
                  textShadow: '0 2px 12px rgba(0,0,0,0.85)',
                }}
              >
                &ldquo;ONE WRONG ALLOCATION. THE ENTIRE NETWORK COULD COLLAPSE.&rdquo;
              </p>

              {/* Main Menu Buttons (responsive grid on mobile, exact original flex row on desktop) */}
              <div
                style={
                  isCompactMenu
                    ? {
                        marginTop: isShortLandscape ? '0.65rem' : '1.25rem',
                        display: 'grid',
                        gridTemplateColumns: isShortLandscape ? 'repeat(4, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))',
                        gap: isShortLandscape ? '0.42rem' : '0.55rem',
                        width: '100%',
                        maxWidth: isShortLandscape ? 680 : 360,
                      }
                    : {
                        marginTop: '1.85rem',
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'center',
                        gap: '0.7rem',
                        maxWidth: 740,
                      }
                }
              >
                {hasSavedGame ? (
                  <>
                    <button
                      type="button"
                      onClick={continueGame}
                      className="cyber-btn cyber-btn-primary"
                      style={
                        isCompactMenu
                          ? {
                              gridColumn: isShortLandscape ? 'span 2' : 'span 2',
                              padding: isShortLandscape ? '0.54rem 0.7rem' : '0.72rem 0.9rem',
                              fontSize: isShortLandscape ? '0.68rem' : '0.76rem',
                              minHeight: isShortLandscape ? 38 : 44,
                            }
                          : { padding: '0.82rem 1.7rem', fontSize: '0.84rem' }
                      }
                    >
                      <Play size={isCompactMenu ? 14 : 16} /> CONTINUE (M-0{currentMissionId})
                    </button>
                    <button
                      type="button"
                      onClick={newGame}
                      className="cyber-btn"
                      style={
                        isCompactMenu
                          ? {
                              padding: isShortLandscape ? '0.54rem 0.55rem' : '0.68rem 0.75rem',
                              fontSize: isShortLandscape ? '0.64rem' : '0.7rem',
                              minHeight: isShortLandscape ? 38 : 42,
                            }
                          : { padding: '0.82rem 1.4rem', fontSize: '0.8rem' }
                      }
                    >
                      <RotateCcw size={14} /> NEW GAME
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={newGame}
                    className="cyber-btn cyber-btn-primary"
                    style={
                      isCompactMenu
                        ? {
                            gridColumn: 'span 2',
                            padding: isShortLandscape ? '0.54rem 0.7rem' : '0.74rem 0.9rem',
                            fontSize: isShortLandscape ? '0.68rem' : '0.76rem',
                            minHeight: isShortLandscape ? 38 : 44,
                          }
                        : { padding: '0.85rem 1.9rem', fontSize: '0.86rem' }
                    }
                  >
                    <Play size={isCompactMenu ? 14 : 16} /> NEW GAME
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMissionSelect(true)}
                  className="cyber-btn"
                  style={
                    isCompactMenu
                      ? {
                          padding: isShortLandscape ? '0.52rem 0.48rem' : '0.66rem 0.65rem',
                          fontSize: isShortLandscape ? '0.62rem' : '0.68rem',
                          minHeight: isShortLandscape ? 38 : 42,
                        }
                      : { padding: '0.82rem 1.35rem', fontSize: '0.8rem' }
                  }
                >
                  <Map size={14} /> MISSIONS
                </button>
                <button
                  type="button"
                  onClick={() => enterMode('FREEPLAY')}
                  className="cyber-btn"
                  style={
                    isCompactMenu
                      ? {
                          padding: isShortLandscape ? '0.52rem 0.48rem' : '0.66rem 0.65rem',
                          fontSize: isShortLandscape ? '0.62rem' : '0.68rem',
                          minHeight: isShortLandscape ? 38 : 42,
                        }
                      : { padding: '0.82rem 1.35rem', fontSize: '0.8rem' }
                  }
                >
                  <Sliders size={14} /> FREE PLAY
                </button>
                <button
                  type="button"
                  onClick={() => enterMode('TRAINING')}
                  className="cyber-btn"
                  style={
                    isCompactMenu
                      ? {
                          padding: isShortLandscape ? '0.52rem 0.48rem' : '0.66rem 0.65rem',
                          fontSize: isShortLandscape ? '0.62rem' : '0.68rem',
                          minHeight: isShortLandscape ? 38 : 42,
                        }
                      : { padding: '0.82rem 1.35rem', fontSize: '0.8rem' }
                  }
                >
                  <GraduationCap size={14} /> TRAINING
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="cyber-btn"
                  style={
                    isCompactMenu
                      ? {
                          padding: isShortLandscape ? '0.52rem 0.48rem' : '0.66rem 0.65rem',
                          fontSize: isShortLandscape ? '0.62rem' : '0.68rem',
                          minHeight: isShortLandscape ? 38 : 42,
                        }
                      : { padding: '0.82rem 1.2rem', fontSize: '0.8rem' }
                  }
                >
                  <Settings size={14} /> SETTINGS
                </button>
                <button
                  type="button"
                  onClick={() => setShowHowToPlay(true)}
                  className="cyber-btn"
                  style={
                    isCompactMenu
                      ? {
                          gridColumn: isNarrowPortrait ? 'span 2' : undefined,
                          padding: isShortLandscape ? '0.52rem 0.48rem' : '0.66rem 0.65rem',
                          fontSize: isShortLandscape ? '0.62rem' : '0.68rem',
                          minHeight: isShortLandscape ? 38 : 42,
                        }
                      : { padding: '0.82rem 1.2rem', fontSize: '0.8rem' }
                  }
                >
                  <HelpCircle size={14} /> HOW TO PLAY
                </button>
              </div>
            </motion.div>

            {/* Bottom Legend */}
            <div
              className="font-mono"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: isCompactMenu ? '0.55rem 0.85rem' : '1.25rem',
                fontSize: isCompactMenu ? '0.58rem' : '0.72rem',
                color: 'rgba(186, 230, 253, 0.78)',
                paddingBottom: isCompactMenu ? '2px' : 0,
              }}
            >
              <span><b style={{ color: '#60a5fa' }}>P0</b> AUTH</span>
              <span><b style={{ color: '#22d3ee' }}>P1</b> DB-CORE</span>
              <span><b style={{ color: '#f87171' }}>P2</b> FIREWALL</span>
              <span><b style={{ color: '#c084fc' }}>P3</b> NET-MON</span>
              <span><b style={{ color: '#34d399' }}>P4</b> BACKUP</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
