import React from 'react';
import { motion, AnimatePresence, MotionStyle } from 'framer-motion';
import {
  Trophy,
  X,
  ArrowRight,
  RotateCcw,
  Home,
  Shield,
  Cpu,
  Search,
  Layers,
  Lock,
  Crown,
  Volume2,
  VolumeX,
  Play,
  Settings,
  AlertTriangle,
  Save,
  MapPin,
  Maximize2,
  Terminal,
  Map,
} from 'lucide-react';
import { ACHIEVEMENTS, CAMPAIGN_MISSIONS, useGameStore } from '../../game/store';
import { isMissionUnlocked } from '../../game/CampaignManager';
import { computeRank } from '../../game/ScoreManager';
import type { GraphicsQualityTier } from '../../scenes/graphicsConfig';
import type { HelpLevel } from '../../data/missions';
import { ENVIRONMENT_LIST } from '../../scenes/environmentRegistry';
import { useDeviceCapabilities } from '../../utils/deviceCapabilities';

const AchievementIcon: React.FC<{ icon: string; unlocked: boolean }> = ({ icon, unlocked }) => {
  const color = unlocked ? '#fbbf24' : '#475569';
  switch (icon) {
    case 'shield':
      return <Shield size={20} color={color} />;
    case 'cpu':
      return <Cpu size={20} color={color} />;
    case 'search':
      return <Search size={20} color={color} />;
    case 'layers':
      return <Layers size={20} color={color} />;
    case 'lock':
      return <Lock size={20} color={color} />;
    default:
      return <Crown size={20} color={color} />;
  }
};

export const GameModals: React.FC = () => {
  const paused = useGameStore((s) => s.paused);
  const showHowToPlay = useGameStore((s) => s.showHowToPlay);
  const showAchievements = useGameStore((s) => s.showAchievements);
  const showSettings = useGameStore((s) => s.showSettings);
  const showMissionSelect = useGameStore((s) => s.showMissionSelect);
  const showMap = useGameStore((s) => s.showMap);
  const activeEnvironmentId = useGameStore((s) => s.activeEnvironmentId);
  const gameOver = useGameStore((s) => s.gameOver);
  const missionCompleteData = useGameStore((s) => s.missionCompleteData);
  const unlockedAchievements = useGameStore((s) => s.unlockedAchievements);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const currentMissionId = useGameStore((s) => s.currentMissionId);
  const xp = useGameStore((s) => s.xp);
  const muted = useGameStore((s) => s.muted);
  const ambientVolume = useGameStore((s) => s.ambientVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const graphicsTier = useGameStore((s) => s.graphicsTier);
  const helpLevel = useGameStore((s) => s.helpLevel);
  const autoHintsEnabled = useGameStore((s) => s.autoHintsEnabled);
  const atlasVoiceEnabled = useGameStore((s) => s.atlasVoiceEnabled);

  const setPaused = useGameStore((s) => s.setPaused);
  const setShowHowToPlay = useGameStore((s) => s.setShowHowToPlay);
  const setShowAchievements = useGameStore((s) => s.setShowAchievements);
  const setShowSettings = useGameStore((s) => s.setShowSettings);
  const setShowMissionSelect = useGameStore((s) => s.setShowMissionSelect);
  const setShowMap = useGameStore((s) => s.setShowMap);
  const setShowLearningReport = useGameStore((s) => s.setShowLearningReport);
  const setEnvironment = useGameStore((s) => s.setEnvironment);
  const toggleAcademicMode = useGameStore((s) => s.toggleAcademicMode);
  const retryAfterGameOver = useGameStore((s) => s.retryAfterGameOver);
  const enterMode = useGameStore((s) => s.enterMode);
  const nextMission = useGameStore((s) => s.nextMission);
  const replayCurrentMission = useGameStore((s) => s.replayCurrentMission);
  const dismissMissionComplete = useGameStore((s) => s.dismissMissionComplete);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setAmbientVolume = useGameStore((s) => s.setAmbientVolume);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);
  const setGraphicsTier = useGameStore((s) => s.setGraphicsTier);
  const setHelpLevel = useGameStore((s) => s.setHelpLevel);
  const setAutoHintsEnabled = useGameStore((s) => s.setAutoHintsEnabled);
  const setAtlasVoiceEnabled = useGameStore((s) => s.setAtlasVoiceEnabled);
  const saveCheckpoint = useGameStore((s) => s.saveCheckpoint);
  const resetAllProgress = useGameStore((s) => s.resetAllProgress);

  const rank = computeRank(xp);
  const { hasTouch } = useDeviceCapabilities();

  const backdropStyle: MotionStyle = {
    position: 'fixed',
    inset: 0,
    zIndex: 60,
    background: hasTouch ? 'rgba(1, 5, 14, 0.88)' : 'rgba(1, 5, 14, 0.78)',
    backdropFilter: hasTouch ? 'none' : 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflowY: 'auto',
    padding: hasTouch
      ? 'max(0.65rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right)) max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left))'
      : '1.25rem',
    pointerEvents: 'auto',
  };

  return (
    <>
      {/* Mission Complete Celebration Modal */}
      <AnimatePresence>
        {missionCompleteData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={backdropStyle}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="hud-panel-solid"
              style={{
                maxWidth: 480,
                width: '100%',
                borderRadius: '12px',
                padding: '1.8rem',
                textAlign: 'center',
                borderColor: '#34d399',
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: '50%',
                  background: 'rgba(16,185,129,0.2)',
                  border: '2px solid #34d399',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 0.9rem',
                  boxShadow: '0 0 28px rgba(16,185,129,0.45)',
                }}
              >
                <Trophy size={30} color="#34d399" />
              </div>

              <div className="badge" style={{ background: 'rgba(16,185,129,0.2)', color: '#6ee7b7', marginBottom: '0.5rem' }}>
                {missionCompleteData.mission.code} CLEARED
              </div>
              <h2 className="font-display glow-green" style={{ fontSize: '1.45rem', color: '#f0f9ff' }}>
                {missionCompleteData.mission.title}
              </h2>

              <div
                className="font-mono"
                style={{
                  margin: '1.1rem 0',
                  background: 'rgba(4, 16, 36, 0.8)',
                  border: '1px solid rgba(56,189,248,0.25)',
                  borderRadius: '8px',
                  padding: '0.85rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#93c5fd' }}>Mission XP</span>
                  <b style={{ color: '#fde68a' }}>+{missionCompleteData.xpEarned} XP</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#93c5fd' }}>Flawless Bonus</span>
                  <b style={{ color: missionCompleteData.perfectBonus > 0 ? '#34d399' : '#64748b' }}>
                    {missionCompleteData.perfectBonus > 0
                      ? `+${missionCompleteData.perfectBonus} XP`
                      : `0 XP (${missionCompleteData.mistakes} error${missionCompleteData.mistakes === 1 ? '' : 's'})`}
                  </b>
                </div>
                {missionCompleteData.safeSequenceLabels &&
                  missionCompleteData.safeSequenceLabels.length > 0 && (
                    <div style={{ borderTop: '1px solid rgba(56,189,248,0.2)', paddingTop: '0.4rem', color: '#6ee7b7' }}>
                      Safe Seq: {missionCompleteData.safeSequenceLabels.join(' → ')}
                    </div>
                  )}
              </div>

              <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button type="button" onClick={replayCurrentMission} className="cyber-btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <RotateCcw size={14} /> REPLAY
                </button>
                <button type="button" onClick={dismissMissionComplete} className="cyber-btn-ghost">
                  STAY HERE
                </button>
                {missionCompleteData.nextMissionId === null && (
                  <button
                    type="button"
                    onClick={() => {
                      dismissMissionComplete();
                      setShowLearningReport(true);
                    }}
                    className="cyber-btn cyber-btn-success"
                  >
                    <Trophy size={14} /> LEARNING REPORT
                  </button>
                )}
                <button type="button" onClick={nextMission} className="cyber-btn cyber-btn-primary">
                  {missionCompleteData.nextMissionId ? 'NEXT CHAPTER' : 'FREE PLAY LAB'} <ArrowRight size={14} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pause Menu Modal */}
      <AnimatePresence>
        {paused && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={backdropStyle}>
            <div className="hud-panel-solid" style={{ maxWidth: 400, width: '100%', maxHeight: 'calc(100dvh - 24px)', overflowY: 'auto', borderRadius: '10px', padding: hasTouch ? '1rem' : '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 className="font-display" style={{ fontSize: '1.05rem', color: '#f0f9ff' }}>COMMAND PAUSED</h3>
                <button type="button" onClick={() => setPaused(false)} className="cyber-btn-ghost" style={{ padding: '0.25rem' }}>
                  <X size={16} />
                </button>
              </div>

              <div style={{ background: 'rgba(4,16,36,0.75)', borderRadius: '6px', padding: '0.7rem', marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="font-mono" style={{ fontSize: '0.72rem', color: '#93c5fd' }}>AUDIO MIX</span>
                  <button type="button" onClick={toggleMute} className="cyber-btn-ghost" style={{ padding: '0.2rem 0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.68rem' }}>
                    {muted ? <VolumeX size={12} /> : <Volume2 size={12} />} {muted ? 'MUTED' : 'ACTIVE'}
                  </button>
                </div>
                <label style={{ fontSize: '0.7rem', color: '#93c5fd' }}>
                  SFX Volume ({Math.round(sfxVolume * 100)}%)
                  <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : sfxVolume} onChange={(e) => setSfxVolume(parseFloat(e.target.value))} style={{ width: '100%', accentColor: '#22d3ee' }} />
                </label>
                <label style={{ fontSize: '0.7rem', color: '#93c5fd' }}>
                  Ambient Hum ({Math.round(ambientVolume * 100)}%)
                  <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : ambientVolume} onChange={(e) => setAmbientVolume(parseFloat(e.target.value))} style={{ width: '100%', accentColor: '#a855f7' }} />
                </label>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.46rem' }}>
                <button type="button" onClick={() => setPaused(false)} className="cyber-btn cyber-btn-primary">
                  <Play size={14} /> RESUME
                </button>
                <button type="button" onClick={() => { setPaused(false); setShowMissionSelect(true); }} className="cyber-btn">
                  <Trophy size={14} /> MISSIONS
                </button>
                <button type="button" onClick={() => { setPaused(false); setShowMap(true); }} className="cyber-btn">
                  <Map size={14} /> FACILITY MAP (FAST TRAVEL)
                </button>
                <button type="button" onClick={() => { setPaused(false); toggleAcademicMode(); }} className="cyber-btn">
                  <Terminal size={14} /> {hasTouch ? 'ACADEMIC DATA' : 'ACADEMIC DATA [TAB]'}
                </button>
                <button type="button" onClick={() => { setPaused(false); setShowLearningReport(true); }} className="cyber-btn">
                  <Trophy size={14} /> LEARNING REPORT
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (document.fullscreenElement) {
                      document.exitFullscreen().catch(() => {});
                    } else {
                      document.documentElement.requestFullscreen().catch(() => {});
                    }
                  }}
                  className="cyber-btn"
                >
                  <Maximize2 size={14} /> {document.fullscreenElement ? 'EXIT FULLSCREEN' : 'FULLSCREEN'}
                </button>
                <button type="button" onClick={saveCheckpoint} className="cyber-btn cyber-btn-success">
                  <Save size={14} /> SAVE CHECKPOINT
                </button>
                <button type="button" onClick={() => { setPaused(false); setShowSettings(true); }} className="cyber-btn">
                  <Settings size={14} /> SETTINGS
                </button>
                <button type="button" onClick={() => { setPaused(false); replayCurrentMission(); }} className="cyber-btn">
                  <RotateCcw size={14} /> RESTART CHECKPOINT
                </button>
                <button type="button" onClick={returnToTitle} className="cyber-btn-ghost" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
                  <Home size={14} /> MAIN MENU
                </button>
                <button type="button" onClick={resetAllProgress} className="cyber-btn-ghost" style={{ fontSize: '0.72rem', color: '#fca5a5', borderColor: 'rgba(248,113,113,0.3)' }}>
                  RESET SAVED PROGRESS
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* How To Play Modal */}
      <AnimatePresence>
        {showHowToPlay && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={backdropStyle}>
            <div className="hud-panel-solid" style={{ maxWidth: 620, width: '100%', maxHeight: 'calc(100dvh - 24px)', overflowY: 'auto', borderRadius: '10px', padding: hasTouch ? '1rem' : '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                <h3 className="font-display glow-cyan" style={{ fontSize: '1.08rem', color: '#f0f9ff' }}>
                  HOW TO PLAY — COMMAND BRIEFING
                </h3>
                <button type="button" onClick={() => setShowHowToPlay(false)} className="cyber-btn-ghost" style={{ padding: '0.25rem' }}>
                  <X size={16} />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', fontSize: '0.9rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                <p>
                  You command a 5-node futuristic Cyber Defence Operations Center (<b>P0–P4</b>). Every node competes for finite <b>CPU</b>, <b>RAM</b>, and <b>Network Bandwidth</b> units. Your objective: keep the network in a <b>SAFE STATE</b> using the real <b>Banker&apos;s Algorithm</b>.
                </p>
                <div style={{ background: 'rgba(14,165,233,0.1)', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '6px', padding: '0.75rem' }}>
                  <div className="font-display" style={{ fontSize: '0.68rem', color: '#22d3ee', marginBottom: '0.3rem' }}>THIRD-PERSON CONTROLS (ALEX)</div>
                  <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <li><b>W / A / S / D</b> (or Arrow Keys) to move Alex around the Cyber Defence Facility.</li>
                    <li><b>Mouse Orbit</b> (click the 3D scene to lock cursor, or click-and-drag on trackpads) to rotate the camera around Alex.</li>
                    <li><b>Shift</b> to sprint between server bays.</li>
                    <li><b>E</b> to access any nearby server station or facility terminal.</li>
                    <li><b>TAB</b> to toggle Academic Transparency Mode; <b>ESC</b> to close terminal or pause.</li>
                  </ul>
                </div>
                <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(52,211,153,0.3)', borderRadius: '6px', padding: '0.75rem' }}>
                  <div className="font-display" style={{ fontSize: '0.68rem', color: '#34d399', marginBottom: '0.3rem' }}>BANKER&apos;S RULES</div>
                  <div className="font-mono" style={{ fontSize: '0.78rem', color: '#a7f3d0', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div>1. Need[i] = Max[i] − Allocation[i]</div>
                    <div>2. Safety Check: find Pi where Need[i] ≤ Work, then Work += Allocation[i]</div>
                    <div>3. Request Check: verify Request ≤ Need AND Request ≤ Available → tentative alloc → safety check → commit OR rollback!</div>
                  </div>
                </div>
                <div style={{ background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(192,132,252,0.35)', borderRadius: '6px', padding: '0.75rem' }}>
                  <div className="font-display" style={{ fontSize: '0.68rem', color: '#d8b4fe', marginBottom: '0.3rem' }}>ESA PRESENTATION TIP</div>
                  Toggle <b>ACADEMIC MODE</b> in the top bar during your faculty demo to reveal live Allocation/Max/Need matrices, Work/Finish traces, step-by-step comparisons, and the execution log. Use <b>FREE PLAY</b> to plug in custom faculty test inputs!
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button type="button" onClick={() => setShowHowToPlay(false)} className="cyber-btn cyber-btn-primary">
                  UNDERSTOOD
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Achievements Drawer */}
      <AnimatePresence>
        {showAchievements && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={backdropStyle}>
            <div className="hud-panel-solid" style={{ maxWidth: 560, width: '100%', maxHeight: 'calc(100dvh - 24px)', overflowY: 'auto', borderRadius: '10px', padding: hasTouch ? '1rem' : '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <div>
                  <h3 className="font-display" style={{ fontSize: '1.05rem', color: '#f0f9ff' }}>COMMENDATIONS &amp; RANK</h3>
                  <div className="font-mono" style={{ fontSize: '0.72rem', color: '#fde68a' }}>
                    LVL {rank.level} · {rank.title} · {xp} XP
                  </div>
                </div>
                <button type="button" onClick={() => setShowAchievements(false)} className="cyber-btn-ghost" style={{ padding: '0.25rem' }}>
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {ACHIEVEMENTS.map((a) => {
                  const unlocked = unlockedAchievements.includes(a.id);
                  return (
                    <div
                      key={a.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.68rem 0.8rem',
                        borderRadius: '7px',
                        border: `1px solid ${unlocked ? 'rgba(251,191,36,0.5)' : 'rgba(148,163,184,0.18)'}`,
                        background: unlocked ? 'rgba(245,158,11,0.12)' : 'rgba(8,18,38,0.65)',
                        opacity: unlocked ? 1 : 0.65,
                      }}
                    >
                      <AchievementIcon icon={a.icon} unlocked={unlocked} />
                      <div style={{ flex: 1 }}>
                        <div className="font-display" style={{ fontSize: '0.74rem', color: unlocked ? '#fde68a' : '#94a3b8' }}>
                          {a.title}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>{a.description}</div>
                      </div>
                      <span className="font-mono" style={{ fontSize: '0.68rem', color: unlocked ? '#6ee7b7' : '#64748b' }}>
                        {unlocked ? 'UNLOCKED' : `+${a.xpBonus} XP`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Modal (Graphics Tier + Separate Ambient/SFX Audio) */}
      <AnimatePresence>
        {showSettings && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={backdropStyle}>
            <div className="hud-panel-solid" style={{ maxWidth: 460, width: '100%', borderRadius: '10px', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 className="font-display glow-cyan" style={{ fontSize: '1.05rem', color: '#f0f9ff' }}>SETTINGS &amp; PERFORMANCE</h3>
                <button type="button" onClick={() => setShowSettings(false)} className="cyber-btn-ghost" style={{ padding: '0.25rem' }}>
                  <X size={16} />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div>
                  <div className="font-display" style={{ fontSize: '0.68rem', color: '#7dd3fc', marginBottom: '0.4rem' }}>
                    GRAPHICS PRESET (8 GB MACBOOK AIR SAFE)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                    {(['low', 'balanced', 'high'] as GraphicsQualityTier[]).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setGraphicsTier(tier)}
                        className={graphicsTier === tier ? 'cyber-btn cyber-btn-primary' : 'cyber-btn-ghost'}
                        style={{ padding: '0.52rem', textTransform: 'uppercase' }}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94b8d8', marginTop: '0.35rem' }}>
                    {graphicsTier === 'low'
                      ? 'Shadows off, DPR 1.0, lowest memory use.'
                      : graphicsTier === 'balanced'
                        ? 'Recommended default: 1024 shadows, DPR up to 1.5.'
                        : '2048 shadows, higher DPR (may run warmer on Intel Air).'}
                  </div>
                </div>
                <div style={{ background: 'rgba(4,16,36,0.75)', borderRadius: '6px', padding: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="font-display" style={{ fontSize: '0.68rem', color: '#7dd3fc' }}>AUDIO LEVELS</span>
                    <button type="button" onClick={toggleMute} className="cyber-btn-ghost" style={{ padding: '0.2rem 0.5rem', fontSize: '0.68rem' }}>
                      {muted ? 'UNMUTE' : 'MUTE ALL'}
                    </button>
                  </div>
                  <label style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>
                    Effects &amp; Footsteps ({Math.round(sfxVolume * 100)}%)
                    <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : sfxVolume} onChange={(e) => setSfxVolume(parseFloat(e.target.value))} style={{ width: '100%', accentColor: '#22d3ee' }} />
                  </label>
                  <label style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>
                    Ambient Server Hum ({Math.round(ambientVolume * 100)}%)
                    <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : ambientVolume} onChange={(e) => setAmbientVolume(parseFloat(e.target.value))} style={{ width: '100%', accentColor: '#a855f7' }} />
                  </label>
                </div>
                <div>
                  <div className="font-display" style={{ fontSize: '0.68rem', color: '#7dd3fc', marginBottom: '0.4rem' }}>
                    LEARNING &amp; GUIDANCE MODE
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
                    {([
                      { id: 'DISCOVERY' as HelpLevel, lbl: 'GUIDED' },
                      { id: 'GUIDED' as HelpLevel, lbl: 'STANDARD' },
                      { id: 'CHALLENGE' as HelpLevel, lbl: 'CHALLENGE' },
                    ]).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setHelpLevel(m.id)}
                        className={helpLevel === m.id ? 'cyber-btn cyber-btn-primary' : 'cyber-btn-ghost'}
                        style={{ padding: '0.48rem', fontSize: '0.66rem' }}
                      >
                        {m.lbl}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.48rem', fontSize: '0.74rem', color: '#cbd5e1' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={autoHintsEnabled} onChange={(e) => setAutoHintsEnabled(e.target.checked)} />
                      Auto-hints when stuck
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={atlasVoiceEnabled} onChange={(e) => setAtlasVoiceEnabled(e.target.checked)} />
                      ATLAS Voice (TTS)
                    </label>
                  </div>
                </div>
                <button type="button" onClick={() => setShowSettings(false)} className="cyber-btn cyber-btn-primary">
                  DONE
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mission Select Modal */}
      <AnimatePresence>
        {showMissionSelect && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={backdropStyle}>
            <div className="hud-panel-solid" style={{ maxWidth: 560, width: '100%', maxHeight: 'calc(100dvh - 24px)', overflowY: 'auto', borderRadius: '10px', padding: hasTouch ? '1rem' : '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <h3 className="font-display glow-cyan" style={{ fontSize: '1.05rem', color: '#f0f9ff' }}>SELECT MISSION</h3>
                <button type="button" onClick={() => setShowMissionSelect(false)} className="cyber-btn-ghost" style={{ padding: '0.25rem' }}>
                  <X size={16} />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {CAMPAIGN_MISSIONS.map((m) => {
                  const unlocked = isMissionUnlocked(m.id, completedMissionIds);
                  const done = completedMissionIds.includes(m.id);
                  const active = currentMissionId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        setShowMissionSelect(false);
                        enterMode('CAMPAIGN', m.id);
                      }}
                      style={{
                        textAlign: 'left',
                        cursor: unlocked ? 'pointer' : 'not-allowed',
                        padding: '0.75rem 0.9rem',
                        borderRadius: '7px',
                        border: `1px solid ${active ? '#22d3ee' : done ? '#34d399' : 'rgba(56,189,248,0.22)'}`,
                        background: active ? 'rgba(14,165,233,0.2)' : done ? 'rgba(16,185,129,0.12)' : 'rgba(6,18,38,0.7)',
                        color: '#f0f9ff',
                        opacity: unlocked ? 1 : 0.48,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div className="font-display" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                          {m.code}: {m.title}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#94b8d8' }}>{m.subtitle}</div>
                      </div>
                      <span className="font-mono" style={{ fontSize: '0.7rem', color: done ? '#6ee7b7' : '#fde68a' }}>
                        {done ? 'CLEARED' : `+${m.xpReward} XP`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Facility Map & Fast Travel Modal (replaces permanent website navbar!) */}
      <AnimatePresence>
        {showMap && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={backdropStyle}>
            <div className="hud-panel-solid" style={{ maxWidth: 620, width: '100%', borderRadius: '10px', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
                <div>
                  <h3 className="font-display glow-cyan" style={{ fontSize: '1.06rem', color: '#f0f9ff' }}>
                    FACILITY MAP — SECTOR TRAVEL
                  </h3>
                  <div className="font-mono" style={{ fontSize: '0.7rem', color: '#7dd3fc' }}>
                    Use airlock doors inside each room or fast-travel directly
                  </div>
                </div>
                <button type="button" onClick={() => setShowMap(false)} className="cyber-btn-ghost" style={{ padding: '0.25rem' }}>
                  <X size={16} />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.65rem' }}>
                {ENVIRONMENT_LIST.map((env) => {
                  const here = env.id === activeEnvironmentId;
                  return (
                    <button
                      key={env.id}
                      type="button"
                      onClick={() => setEnvironment(env.id)}
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: '0.9rem 1rem',
                        borderRadius: '8px',
                        border: `1.5px solid ${here ? '#22d3ee' : 'rgba(56,189,248,0.28)'}`,
                        background: here ? 'rgba(14,165,233,0.22)' : 'rgba(6,18,38,0.78)',
                        color: '#f0f9ff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.3rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="font-display" style={{ fontSize: '0.78rem', fontWeight: 700, color: here ? '#7dd3fc' : '#e2f1ff' }}>
                          {env.name.toUpperCase()}
                        </span>
                        {here && (
                          <span className="font-mono" style={{ fontSize: '0.62rem', color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                            <MapPin size={11} /> HERE
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#94b8d8' }}>{env.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over / Retry Screen */}
      <AnimatePresence>
        {gameOver && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={backdropStyle}>
            <div className="hud-panel-solid" style={{ maxWidth: 440, width: '100%', borderRadius: '12px', padding: '1.8rem', textAlign: 'center', borderColor: '#ef4444' }}>
              <AlertTriangle size={40} color="#ef4444" style={{ margin: '0 auto 0.7rem' }} />
              <h2 className="font-display glow-red" style={{ fontSize: '1.35rem', color: '#fee2e2' }}>
                NETWORK INTEGRITY LOST
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#cbd5e1', margin: '0.7rem 0 1.2rem' }}>
                Unsafe resource decisions dropped system stability to 0%. Retry the mission to keep the facility in a safe state!
              </p>
              <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center' }}>
                <button type="button" onClick={retryAfterGameOver} className="cyber-btn cyber-btn-primary">
                  <RotateCcw size={14} /> RETRY MISSION
                </button>
                <button type="button" onClick={returnToTitle} className="cyber-btn-ghost">
                  MAIN MENU
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
