import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot,
  Play,
  X,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  Sliders,
  Compass,
  Award,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { getMissionById } from '../../game/CampaignManager';
import type { HelpLevel } from '../../data/missions';
import { useDeviceCapabilities } from '../../utils/deviceCapabilities';

const HELP_DESCRIPTIONS: Record<HelpLevel, { label: string; desc: string; color: string }> = {
  DISCOVERY: {
    label: 'DISCOVERY',
    desc: 'Shows formulas, live comparisons & automatic ATLAS explanations.',
    color: '#38bdf8',
  },
  GUIDED: {
    label: 'GUIDED',
    desc: 'Clean HUD — request hints on demand when you get stuck.',
    color: '#fbbf24',
  },
  CHALLENGE: {
    label: 'CHALLENGE',
    desc: 'Independent recovery — hints hidden, pure Banker’s Algorithm.',
    color: '#a855f7',
  },
};

export const StoryOverlay: React.FC = () => {
  const chapterBriefingMissionId = useGameStore((s) => s.chapterBriefingMissionId);
  const dismissChapterBriefing = useGameStore((s) => s.dismissChapterBriefing);
  const helpLevel = useGameStore((s) => s.helpLevel);
  const setHelpLevel = useGameStore((s) => s.setHelpLevel);
  const showLearningReport = useGameStore((s) => s.showLearningReport);
  const setShowLearningReport = useGameStore((s) => s.setShowLearningReport);
  const learningMetrics = useGameStore((s) => s.learningMetrics);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const xp = useGameStore((s) => s.xp);
  const enterMode = useGameStore((s) => s.enterMode);
  const replayCurrentMission = useGameStore((s) => s.replayCurrentMission);
  const caps = useDeviceCapabilities();
  const isCompact = caps.width < 768 || caps.height <= 500;
  const isNarrow = caps.width < 560;

  const briefingMission =
    chapterBriefingMissionId !== null ? getMissionById(chapterBriefingMissionId) : null;

  const atlasRestored = completedMissionIds.includes(5);
  const conceptEntries = Object.entries(learningMetrics.conceptStats);
  const totalDecisions = learningMetrics.correctDecisions + learningMetrics.incorrectAttempts;
  const overallAccuracy =
    totalDecisions > 0 ? Math.round((learningMetrics.correctDecisions / totalDecisions) * 100) : 0;

  return (
    <>
      {/* Cinematic Story Chapter Briefing (ATLAS AI dialogue + Adaptive Help level selector) */}
      <AnimatePresence>
        {briefingMission && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 62,
              background: caps.hasTouch ? 'rgba(1, 6, 16, 0.88)' : 'rgba(1, 6, 16, 0.78)',
              backdropFilter: caps.hasTouch ? 'none' : 'blur(9px)',
              display: 'flex',
              alignItems: isCompact ? 'flex-start' : 'center',
              justifyContent: 'center',
              overflowY: 'auto',
              padding: isCompact
                ? 'max(0.65rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right)) max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left))'
                : '1.25rem',
              pointerEvents: 'auto',
            }}
          >
            <motion.div
              initial={{ scale: 0.94, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="hud-panel-solid"
              style={{
                maxWidth: 600,
                width: '100%',
                maxHeight: 'calc(100dvh - max(1.4rem, env(safe-area-inset-top)) - max(1.4rem, env(safe-area-inset-bottom)))',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                margin: isCompact ? 'auto 0' : undefined,
                borderRadius: '12px',
                padding: isCompact ? '0.9rem 1rem' : '1.65rem 1.85rem',
                borderColor: 'rgba(56,189,248,0.58)',
              }}
            >
              <div style={{ flex: 1, overflowY: 'auto', paddingRight: isCompact ? '0.15rem' : 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div className="badge" style={{ background: 'rgba(14,165,233,0.18)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.4)', fontSize: isCompact ? '0.55rem' : '0.62rem' }}>
                  <Compass size={11} /> {briefingMission.chapterLabel ?? briefingMission.code} · {briefingMission.sectorName ?? 'NEXUS-9'}
                </div>
                <span className="font-mono" style={{ fontSize: isCompact ? '0.6rem' : '0.68rem', color: '#94a3b8' }}>YEAR 2149</span>
              </div>

              <h2 className="font-display glow-cyan" style={{ fontSize: isCompact ? 'clamp(1.05rem, 4.2vw, 1.32rem)' : '1.55rem', color: '#f0f9ff', marginTop: isCompact ? '0.4rem' : '0.6rem', letterSpacing: '0.06em' }}>
                {briefingMission.title.toUpperCase()}
              </h2>
              <div style={{ fontSize: isCompact ? '0.76rem' : '0.86rem', color: '#7dd3fc', marginBottom: isCompact ? '0.55rem' : '0.95rem' }}>
                {briefingMission.subtitle}
              </div>

              {/* ATLAS AI Story Dialogue */}
              <div
                style={{
                  background: 'rgba(3, 14, 30, 0.85)',
                  border: '1px solid rgba(56,189,248,0.28)',
                  borderRadius: '8px',
                  padding: isCompact ? '0.62rem 0.72rem' : '0.9rem 1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: isCompact ? '0.36rem' : '0.52rem',
                  marginBottom: isCompact ? '0.65rem' : '1rem',
                }}
              >
                {(briefingMission.atlasDialogue ?? [briefingMission.storyIntro]).map((line, i) => (
                  <div key={i} style={{ display: 'flex', gap: '0.48rem', alignItems: 'flex-start', fontSize: isCompact ? '0.75rem' : '0.84rem', color: '#e2f1ff', lineHeight: 1.36 }}>
                    <Bot size={14} color="#22d3ee" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{line.replace(/^ATLAS:\s*/, '')}</span>
                  </div>
                ))}
              </div>

              {/* Concepts taught through this chapter */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.34rem', marginBottom: isCompact ? '0.65rem' : '1rem' }}>
                {briefingMission.conceptFocus.map((c) => (
                  <span
                    key={c}
                    className="font-mono"
                    style={{
                      fontSize: isCompact ? '0.58rem' : '0.64rem',
                      padding: isCompact ? '0.16rem 0.42rem' : '0.2rem 0.5rem',
                      borderRadius: '4px',
                      background: 'rgba(16,185,129,0.12)',
                      border: '1px solid rgba(52,211,153,0.35)',
                      color: '#6ee7b7',
                    }}
                  >
                    {c}
                  </span>
                ))}
              </div>

              {/* Adaptive Help Level Picker */}
              <div style={{ marginBottom: isCompact ? '0.5rem' : '1.15rem' }}>
                <div className="font-display" style={{ fontSize: isCompact ? '0.58rem' : '0.64rem', color: '#94a3b8', letterSpacing: '0.1em', marginBottom: '0.35rem' }}>
                  ADAPTIVE ASSISTANCE LEVEL
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: isNarrow ? '1fr' : 'repeat(3, 1fr)', gap: isCompact ? '0.38rem' : '0.45rem' }}>
                  {(['DISCOVERY', 'GUIDED', 'CHALLENGE'] as HelpLevel[]).map((lvl) => {
                    const active = helpLevel === lvl;
                    const meta = HELP_DESCRIPTIONS[lvl];
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setHelpLevel(lvl)}
                        style={{
                          textAlign: 'left',
                          padding: isCompact ? '0.42rem 0.52rem' : '0.5rem 0.6rem',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          border: `1.5px solid ${active ? meta.color : 'rgba(148,163,184,0.22)'}`,
                          background: active ? `${meta.color}22` : 'rgba(4,12,26,0.72)',
                          color: '#f0f9ff',
                        }}
                      >
                        <div className="font-display" style={{ fontSize: isCompact ? '0.6rem' : '0.64rem', fontWeight: 700, color: active ? meta.color : '#cbd5e1' }}>
                          {meta.label}
                        </div>
                        <div style={{ fontSize: isCompact ? '0.62rem' : '0.65rem', color: '#94a3b8', marginTop: '0.12rem', lineHeight: 1.24 }}>
                          {meta.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              </div>

              <div style={{ flexShrink: 0, paddingTop: isCompact ? '0.65rem' : 0 }}>
              <button
                type="button"
                onClick={dismissChapterBriefing}
                className="cyber-btn cyber-btn-primary"
                style={{ width: '100%', padding: isCompact ? '0.62rem' : '0.78rem', fontSize: isCompact ? '0.74rem' : '0.82rem' }}
              >
                <Play size={15} /> BEGIN {briefingMission.chapterLabel ?? briefingMission.code}
              </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Personalized Learning Report & Final ATLAS Recovery Summary */}
      <AnimatePresence>
        {showLearningReport && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 66,
              background: caps.hasTouch ? 'rgba(1, 5, 14, 0.9)' : 'rgba(1, 5, 14, 0.84)',
              backdropFilter: caps.hasTouch ? 'none' : 'blur(10px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: isCompact
                ? 'max(0.65rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right)) max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left))'
                : '1.25rem',
              pointerEvents: 'auto',
            }}
          >
            <motion.div
              initial={{ scale: 0.94, y: 18 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="hud-panel-solid"
              style={{
                maxWidth: 660,
                width: '100%',
                maxHeight: 'calc(100dvh - max(1.4rem, env(safe-area-inset-top)) - max(1.4rem, env(safe-area-inset-bottom)))',
                overflowY: 'auto',
                borderRadius: '12px',
                padding: isCompact ? '1rem' : '1.65rem 1.85rem',
                borderColor: atlasRestored ? '#34d399' : '#38bdf8',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem' }}>
                <div>
                  <div className="badge" style={{ background: atlasRestored ? 'rgba(16,185,129,0.2)' : 'rgba(14,165,233,0.18)', color: atlasRestored ? '#6ee7b7' : '#7dd3fc', marginBottom: '0.45rem' }}>
                    {atlasRestored ? <><Sparkles size={11} /> ATLAS CORE RESTORED</> : <><Award size={11} /> DIAGNOSTIC PROGRESS</>}
                  </div>
                  <h2 className="font-display" style={{ fontSize: '1.35rem', color: '#f0f9ff' }}>
                    NEXUS-9 RECOVERY &amp; LEARNING REPORT
                  </h2>
                </div>
                <button type="button" onClick={() => setShowLearningReport(false)} className="cyber-btn-ghost" style={{ padding: '0.25rem' }}>
                  <X size={16} />
                </button>
              </div>

              {/* High-level KPI strip */}
              <div style={{ display: 'grid', gridTemplateColumns: isNarrow ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '0.55rem', margin: '1rem 0' }}>
                {[
                  { label: 'CHAPTERS', value: `${completedMissionIds.length}/5`, color: '#38bdf8' },
                  { label: 'ACCURACY', value: totalDecisions > 0 ? `${overallAccuracy}%` : '—', color: overallAccuracy >= 75 ? '#34d399' : '#fbbf24' },
                  { label: 'REQUESTS', value: String(learningMetrics.requestsEvaluated), color: '#c084fc' },
                  { label: 'HINTS USED', value: String(learningMetrics.hintsUsed), color: '#fde68a' },
                ].map((k) => (
                  <div key={k.label} style={{ background: 'rgba(4,14,30,0.8)', border: '1px solid rgba(56,189,248,0.22)', borderRadius: '7px', padding: '0.65rem 0.5rem', textAlign: 'center' }}>
                    <div className="font-display" style={{ fontSize: '1.15rem', fontWeight: 800, color: k.color }}>{k.value}</div>
                    <div className="font-mono" style={{ fontSize: '0.6rem', color: '#94a3b8', marginTop: '0.15rem' }}>{k.label}</div>
                  </div>
                ))}
              </div>

              {/* Per-concept mastery breakdown */}
              <div style={{ background: 'rgba(3,12,26,0.78)', border: '1px solid rgba(56,189,248,0.2)', borderRadius: '8px', padding: '0.9rem 1rem', marginBottom: '0.95rem' }}>
                <div className="font-display" style={{ fontSize: '0.68rem', color: '#7dd3fc', letterSpacing: '0.09em', marginBottom: '0.6rem' }}>
                  CONCEPT MASTERY ANALYSIS
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {conceptEntries.map(([concept, stat]) => {
                    const tot = stat.right + stat.wrong;
                    const pct = tot > 0 ? Math.round((stat.right / tot) * 100) : null;
                    const status =
                      pct === null ? 'NOT TESTED YET' : pct >= 80 ? 'STRONG' : pct >= 55 ? 'DEVELOPING' : 'NEEDS PRACTICE';
                    const col =
                      pct === null ? '#64748b' : pct >= 80 ? '#34d399' : pct >= 55 ? '#fbbf24' : '#f87171';
                    return (
                      <div key={concept}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '0.2rem' }}>
                          <span style={{ color: '#e2f1ff', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            {pct !== null && pct >= 80 ? <CheckCircle2 size={13} color="#34d399" /> : pct !== null && pct < 55 ? <AlertTriangle size={13} color="#f87171" /> : null}
                            {concept}
                          </span>
                          <span className="font-mono" style={{ fontSize: '0.68rem', color: col }}>
                            {status}{pct !== null ? ` (${stat.right}/${tot})` : ''}
                          </span>
                        </div>
                        <div style={{ height: 5, borderRadius: 3, background: 'rgba(15,23,42,0.8)', overflow: 'hidden' }}>
                          <div style={{ width: `${pct ?? 0}%`, height: '100%', background: col, transition: 'width 0.3s ease' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Safe sequences discovered */}
              <div style={{ background: 'rgba(3,12,26,0.78)', border: '1px solid rgba(52,211,153,0.22)', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem' }}>
                <div className="font-display" style={{ fontSize: '0.66rem', color: '#6ee7b7', marginBottom: '0.35rem' }}>
                  SAFE SEQUENCES DISCOVERED ({learningMetrics.safeSequencesDiscovered.length})
                </div>
                {learningMetrics.safeSequencesDiscovered.length === 0 ? (
                  <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                    Complete Chapter 3 or Chapter 5 to record your dynamically verified Safe Sequences.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
                    {learningMetrics.safeSequencesDiscovered.map((seq, idx) => (
                      <div key={idx} className="font-mono" style={{ fontSize: '0.76rem', color: '#a7f3d0' }}>
                        #{idx + 1}: {seq.join(' → ')}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.55rem' }}>
                <div className="font-mono" style={{ fontSize: '0.7rem', color: '#fde68a' }}>
                  Total XP: {xp} · Correct: {learningMetrics.correctDecisions} · Mistakes: {learningMetrics.incorrectAttempts}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" onClick={() => { setShowLearningReport(false); replayCurrentMission(); }} className="cyber-btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <RotateCcw size={13} /> REPLAY
                  </button>
                  <button type="button" onClick={() => { setShowLearningReport(false); enterMode('FREEPLAY'); }} className="cyber-btn cyber-btn-primary">
                    <Sliders size={13} /> FREE PLAY LAB
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
