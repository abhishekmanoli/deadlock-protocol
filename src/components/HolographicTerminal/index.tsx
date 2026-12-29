import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Play,
  Send,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BookOpen,
  RotateCcw,
  GraduationCap,
  Sliders,
} from 'lucide-react';
import { useGameStore, CAMPAIGN_MISSIONS } from '../../game/store';
import { getMissionById, isMissionUnlocked } from '../../game/CampaignManager';
import { getProcessMeta, getResourceMeta } from '../../algorithms/bankersAlgorithm';
import { useDeviceCapabilities } from '../../utils/deviceCapabilities';
import { MatrixVisualizer } from '../MatrixVisualizer';
import { Banker3DVisualizer } from '../Banker3DVisualizer';

const ServerTerminalContent: React.FC<{ processIndex: number }> = ({ processIndex }) => {
  const systemState = useGameStore((s) => s.systemState);
  const workVector = useGameStore((s) => s.workVector);
  const finishFlags = useGameStore((s) => s.finishFlags);
  const mode = useGameStore((s) => s.mode);
  const currentMissionId = useGameStore((s) => s.currentMissionId);
  const currentRequestIndex = useGameStore((s) => s.currentRequestIndex);
  const lastRequestEval = useGameStore((s) => s.lastRequestEval);
  const lastManualStep = useGameStore((s) => s.lastManualStep);
  const helpLevel = useGameStore((s) => s.helpLevel);
  const recordHintUsed = useGameStore((s) => s.recordHintUsed);
  const recordNeedCheck = useGameStore((s) => s.recordNeedCheck);

  const decideCampaignRequest = useGameStore((s) => s.decideCampaignRequest);
  const attemptManualSafeStep = useGameStore((s) => s.attemptManualSafeStep);
  const submitCustomRequest = useGameStore((s) => s.submitCustomRequest);
  const resetSafeSequencePuzzle = useGameStore((s) => s.resetSafeSequencePuzzle);
  const closeTerminal = useGameStore((s) => s.closeTerminal);
  const { hasTouch } = useDeviceCapabilities();

  const mission = getMissionById(currentMissionId);
  const label = systemState.processLabels[processIndex] ?? `P${processIndex}`;
  const meta = getProcessMeta(processIndex, label);
  const alloc = systemState.allocation[processIndex] ?? [];
  const max = systemState.max[processIndex] ?? [];
  const need = systemState.need[processIndex] ?? [];
  const finished = Boolean(finishFlags[processIndex]);

  const activeMissionReq =
    mode === 'CAMPAIGN' &&
    (mission.kind === 'RESOURCE_REQUEST_CHALLENGE' || mission.kind === 'ATTACK_DEFENCE')
      ? mission.requests?.[currentRequestIndex]
      : undefined;
  const isTargetOfPendingRequest =
    activeMissionReq && activeMissionReq.processIndex === processIndex;

  const isSafeSeqMode =
    mode === 'CAMPAIGN' &&
    (mission.kind === 'SAFE_SEQUENCE_PUZZLE' || mission.kind === 'FINAL_CHALLENGE');

  const [reqVec, setReqVec] = useState<number[]>(() => systemState.available.map(() => 0));
  const [hintShown, setHintShown] = useState(false);
  const [needGuess, setNeedGuess] = useState('');
  const [needFeedback, setNeedFeedback] = useState<null | { ok: boolean; msg: string }>(null);
  useEffect(() => {
    setReqVec(systemState.available.map(() => 0));
    setHintShown(false);
    setNeedGuess('');
    setNeedFeedback(null);
  }, [processIndex, systemState.available.length, currentRequestIndex]);

  const isCh1NeedCheck = mode === 'CAMPAIGN' && mission.kind === 'INSPECT_SYSTEMS';
  const targetNeedCpu = need[0] ?? 0;

  const canExecuteNow = need.every((val, j) => val <= (workVector[j] ?? 0));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Identity Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: finished ? '#10b981' : meta.accentColor,
                boxShadow: `0 0 12px ${finished ? '#10b981' : meta.accentColor}`,
              }}
            />
            <span className="font-display" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#f0f9ff' }}>
              PROCESS: {label} · {meta.name.toUpperCase()}
            </span>
          </div>
          <div style={{ fontSize: '0.84rem', color: '#93c5fd', marginTop: '0.15rem' }}>
            {meta.description}
          </div>
        </div>
        <span
          className="badge"
          style={{
            background: finished
              ? 'rgba(16,185,129,0.22)'
              : isTargetOfPendingRequest
                ? 'rgba(245,158,11,0.22)'
                : 'rgba(14,165,233,0.18)',
            border: `1px solid ${finished ? '#34d399' : isTargetOfPendingRequest ? '#fbbf24' : meta.accentColor}`,
            color: finished ? '#6ee7b7' : isTargetOfPendingRequest ? '#fde68a' : '#bae6fd',
          }}
        >
          {finished ? 'FINISH: TRUE' : isTargetOfPendingRequest ? 'REQUEST PENDING' : 'ONLINE'}
        </span>
      </div>

      {/* Live Matrix Row for this Server */}
      <table className="matrix-table" style={{ fontSize: '0.8rem' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>RESOURCE</th>
            <th>ALLOCATION</th>
            <th>MAXIMUM</th>
            <th>NEED (Max−Alloc)</th>
            <th>AVAILABLE</th>
            <th>CURRENT WORK</th>
          </tr>
        </thead>
        <tbody>
          {systemState.available.map((avail, j) => {
            const rm = getResourceMeta(j, systemState.resourceLabels[j]);
            const pass = need[j] <= (workVector[j] ?? avail);
            return (
              <tr key={j}>
                <td style={{ textAlign: 'left', fontWeight: 700, color: rm.color }}>
                  {rm.shortName} <span style={{ color: '#64748b', fontSize: '0.68rem' }}>({rm.unit})</span>
                </td>
                <td style={{ color: '#bae6fd' }}>{alloc[j]}</td>
                <td style={{ color: '#e2e8f0' }}>{max[j]}</td>
                <td style={{ color: pass ? '#6ee7b7' : '#fca5a5', fontWeight: 700 }}>
                  {need[j]}
                </td>
                <td style={{ color: '#34d399' }}>{avail}</td>
                <td style={{ color: '#fde68a', fontWeight: 700 }}>
                  {workVector[j] ?? avail} {pass ? '✓' : '✗'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Mission-specific Interactive Control Area */}
      {isTargetOfPendingRequest && activeMissionReq ? (
        <div
          style={{
            background: 'rgba(66, 32, 6, 0.45)',
            border: '1px solid rgba(251, 191, 36, 0.55)',
            borderRadius: '8px',
            padding: '0.9rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.74rem', color: '#fbbf24', letterSpacing: '0.08em' }}>
            ⚠ INCOMING RESOURCE REQUEST
          </div>
          <div style={{ fontSize: '0.9rem', color: '#fef3c7' }}>{activeMissionReq.flavorText}</div>
          <div
            className="font-mono"
            style={{
              background: 'rgba(2, 8, 22, 0.85)',
              borderRadius: '6px',
              padding: '0.55rem 0.75rem',
              fontSize: '0.82rem',
              color: '#e2f1ff',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <span>REQUEST: <b style={{ color: '#fbbf24' }}>[{activeMissionReq.request.join(', ')}]</b></span>
            <span>NEED: <b style={{ color: '#c084fc' }}>[{need.join(', ')}]</b></span>
            <span>AVAILABLE: <b style={{ color: '#34d399' }}>[{systemState.available.join(', ')}]</b></span>
          </div>
          {/* Adaptive Hint display: auto in DISCOVERY, on-demand in GUIDED, hidden in CHALLENGE */}
          {helpLevel === 'DISCOVERY' ? (
            <div style={{ fontSize: '0.78rem', color: '#fde68a', fontStyle: 'italic' }}>
              ATLAS Discovery Hint: {activeMissionReq.hint}
            </div>
          ) : helpLevel === 'GUIDED' ? (
            hintShown ? (
              <div style={{ fontSize: '0.78rem', color: '#fde68a', fontStyle: 'italic' }}>
                ATLAS Hint: {activeMissionReq.hint}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setHintShown(true);
                  recordHintUsed();
                }}
                className="cyber-btn-ghost"
                style={{ alignSelf: 'flex-start', fontSize: '0.7rem', color: '#fde68a', borderColor: 'rgba(251,191,36,0.4)' }}
              >
                REQUEST ATLAS HINT
              </button>
            )
          ) : null}
          <div style={{ display: 'flex', gap: '0.65rem' }}>
            <button
              type="button"
              onClick={() => decideCampaignRequest(true)}
              className="cyber-btn cyber-btn-success"
              style={{ flex: 1, padding: '0.7rem' }}
            >
              <ShieldCheck size={15} /> GRANT REQUEST
            </button>
            <button
              type="button"
              onClick={() => decideCampaignRequest(false)}
              className="cyber-btn cyber-btn-danger"
              style={{ flex: 1, padding: '0.7rem' }}
            >
              <ShieldAlert size={15} /> DENY / ROLLBACK
            </button>
          </div>
        </div>
      ) : isSafeSeqMode ? (
        <div
          style={{
            background: 'rgba(4, 24, 42, 0.8)',
            border: '1px solid rgba(34, 211, 238, 0.42)',
            borderRadius: '8px',
            padding: '0.9rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.6rem',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.74rem', color: '#7dd3fc' }}>
            SAFETY SEQUENCE EXECUTION
          </div>
          {helpLevel !== 'CHALLENGE' ? (
            <div style={{ fontSize: '0.86rem', color: '#cbd5e1' }}>
              Comparison:{' '}
              <span className="font-mono" style={{ color: canExecuteNow ? '#6ee7b7' : '#fca5a5', fontWeight: 700 }}>
                Need [{need.join(', ')}] {canExecuteNow ? '≤' : '≰'} Work [{workVector.join(', ')}]
              </span>
            </div>
          ) : (
            <div style={{ fontSize: '0.78rem', color: '#c4b5fd' }}>
              CHALLENGE MODE: Compare Need against current Work [{workVector.join(', ')}] yourself.
            </div>
          )}
          <div style={{ display: 'flex', gap: '0.55rem' }}>
            <button
              type="button"
              disabled={finished}
              onClick={() => attemptManualSafeStep(processIndex)}
              className="cyber-btn cyber-btn-success"
              style={{ flex: 1, padding: '0.7rem' }}
            >
              <Play size={15} /> {finished ? 'PROCESS ALREADY FINISHED' : `EXECUTE ${label}`}
            </button>
            <button type="button" onClick={resetSafeSequencePuzzle} className="cyber-btn-ghost" title="Reset Sequence">
              <RotateCcw size={15} />
            </button>
          </div>
          {lastManualStep && lastManualStep.processIndex === processIndex && (
            <div
              className="font-mono"
              style={{
                fontSize: '0.76rem',
                padding: '0.55rem 0.7rem',
                borderRadius: '5px',
                background: lastManualStep.eligible ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
                border: `1px solid ${lastManualStep.eligible ? '#34d399' : '#f87171'}`,
                color: lastManualStep.eligible ? '#a7f3d0' : '#fecaca',
              }}
            >
              {lastManualStep.explanation}
            </div>
          )}
        </div>
      ) : (
        <div
          style={{
            background: 'rgba(4, 20, 44, 0.75)',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            borderRadius: '8px',
            padding: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
          }}
        >
          {isCh1NeedCheck && (
            <div
              style={{
                background: 'rgba(14,165,233,0.12)',
                border: '1px solid rgba(56,189,248,0.36)',
                borderRadius: '6px',
                padding: '0.6rem 0.75rem',
                marginBottom: '0.2rem',
              }}
            >
              <div className="font-display" style={{ fontSize: '0.66rem', color: '#7dd3fc', marginBottom: '0.28rem' }}>
                ATLAS DIAGNOSTIC CHECK — NEED = MAX − ALLOCATION
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.78rem', color: '#e2f1ff' }}>
                <span>
                  CPU Need for {label}: <b>{max[0]} − {alloc[0]} =</b>
                </span>
                <input
                  id={`need-check-${label}`}
                  name={`need-check-${label}`}
                  type="number"
                  value={needGuess}
                  onChange={(e) => setNeedGuess(e.target.value)}
                  className="cyber-input"
                  style={{ width: 64 }}
                  placeholder="?"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseInt(needGuess, 10);
                    const ok = parsed === targetNeedCpu;
                    recordNeedCheck(ok);
                    setNeedFeedback({
                      ok,
                      msg: ok
                        ? `Correct! ${label} still needs ${targetNeedCpu} CPU to finish.`
                        : `Not quite — compute Max (${max[0]}) − Allocation (${alloc[0]}) = ${targetNeedCpu}.`,
                    });
                  }}
                  className="cyber-btn-ghost"
                  style={{ padding: '0.28rem 0.6rem', fontSize: '0.68rem', borderColor: '#38bdf8', color: '#7dd3fc' }}
                >
                  CHECK
                </button>
              </div>
              {needFeedback && (
                <div className="font-mono" style={{ marginTop: '0.35rem', fontSize: '0.72rem', color: needFeedback.ok ? '#6ee7b7' : '#fde68a' }}>
                  {needFeedback.msg}
                </div>
              )}
            </div>
          )}
          <div className="font-display" style={{ fontSize: '0.7rem', color: '#7dd3fc' }}>
            ISSUE MANUAL RESOURCE REQUEST ({label})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${systemState.available.length}, 1fr)`, gap: '0.5rem' }}>
            {systemState.available.map((_, j) => {
              const rm = getResourceMeta(j, systemState.resourceLabels[j]);
              return (
                <label key={j} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <span className="font-mono" style={{ fontSize: '0.68rem', color: rm.color, textAlign: 'center' }}>
                    {rm.shortName}
                  </span>
                  <input
                    id={`req-${label}-${rm.shortName}`}
                    name={`req-${label}-${rm.shortName}`}
                    type="number"
                    min={0}
                    max={Math.max(need[j] + 2, 10)}
                    value={reqVec[j] ?? 0}
                    onChange={(e) => {
                      const v = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                      setReqVec((prev) => prev.map((x, idx) => (idx === j ? v : x)));
                    }}
                    className="cyber-input"
                  />
                </label>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => submitCustomRequest(processIndex, reqVec)}
            className="cyber-btn cyber-btn-primary"
            style={{ width: '100%', padding: '0.62rem' }}
          >
            <Send size={14} /> EVALUATE WITH BANKER&apos;S ALGORITHM
          </button>
        </div>
      )}

      {/* Algorithm Proof Feedback */}
      {lastRequestEval && lastRequestEval.processIndex === processIndex && (
        <div
          style={{
            background: lastRequestEval.granted
              ? 'rgba(16,185,129,0.12)'
              : lastRequestEval.rolledBack
                ? 'rgba(245,158,11,0.12)'
                : 'rgba(239,68,68,0.12)',
            border: `1px solid ${
              lastRequestEval.granted ? '#34d399' : lastRequestEval.rolledBack ? '#fbbf24' : '#f87171'
            }`,
            borderRadius: '6px',
            padding: '0.65rem 0.8rem',
          }}
        >
          <div
            className="font-display"
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              color: lastRequestEval.granted ? '#6ee7b7' : lastRequestEval.rolledBack ? '#fde68a' : '#fca5a5',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              marginBottom: '0.3rem',
            }}
          >
            {lastRequestEval.granted ? <CheckCircle2 size={14} /> : lastRequestEval.rolledBack ? <AlertTriangle size={14} /> : <XCircle size={14} />}
            {lastRequestEval.outcome.replace(/_/g, ' ')}
          </div>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: '#e2f1ff', lineHeight: 1.45 }}>
            {lastRequestEval.detailedSteps.map((s, idx) => (
              <div key={idx}>{s}</div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem', paddingTop: '0.2rem' }}>
        <span className="font-mono" style={{ fontSize: '0.68rem', color: '#7dd3fc', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
          <BookOpen size={12} /> {mode === 'CAMPAIGN' && mission.kind === 'INSPECT_SYSTEMS' ? 'Station logged for Mission 1 inspection!' : hasTouch ? 'Tap Close to resume' : 'Press [ESC] or [E] to exit terminal'}
        </span>
        <button type="button" onClick={closeTerminal} className="cyber-btn-ghost">
          CLOSE &amp; RESUME
        </button>
      </div>
    </div>
  );
};

const BriefingTerminalContent: React.FC = () => {
  const currentMissionId = useGameStore((s) => s.currentMissionId);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const startMission = useGameStore((s) => s.startMission);
  const enterMode = useGameStore((s) => s.enterMode);
  const closeTerminal = useGameStore((s) => s.closeTerminal);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ fontSize: '0.88rem', color: '#bae6fd' }}>
          Select an active operation or enter Training / Free Play Sandbox.
        </div>
        <div style={{ display: 'flex', gap: '0.45rem' }}>
          <button
            type="button"
            onClick={() => {
              closeTerminal();
              enterMode('TRAINING');
            }}
            className="cyber-btn-ghost"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.74rem' }}
          >
            <GraduationCap size={14} /> TRAINING LAB
          </button>
          <button
            type="button"
            onClick={() => {
              closeTerminal();
              enterMode('FREEPLAY');
            }}
            className="cyber-btn-ghost"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.74rem' }}
          >
            <Sliders size={14} /> FREE PLAY
          </button>
        </div>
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
                startMission(m.id);
                closeTerminal();
              }}
              style={{
                textAlign: 'left',
                cursor: unlocked ? 'pointer' : 'not-allowed',
                padding: '0.75rem 0.9rem',
                borderRadius: '7px',
                border: `1px solid ${active ? '#22d3ee' : done ? '#34d399' : 'rgba(56,189,248,0.22)'}`,
                background: active ? 'rgba(14,165,233,0.2)' : done ? 'rgba(16,185,129,0.12)' : 'rgba(6,18,38,0.7)',
                color: '#f0f9ff',
                opacity: unlocked ? 1 : 0.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span className="font-mono" style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: 700 }}>{m.code}</span>
                  <span className="font-display" style={{ fontSize: '0.84rem', fontWeight: 700 }}>{m.title}</span>
                  {done && <span className="badge" style={{ background: 'rgba(16,185,129,0.25)', color: '#6ee7b7' }}>CLEARED</span>}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94b8d8', marginTop: '0.2rem' }}>{m.subtitle}</div>
              </div>
              <span className="font-mono" style={{ fontSize: '0.7rem', color: '#fde68a', whiteSpace: 'nowrap' }}>
                +{m.xpReward} XP
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const HolographicTerminal: React.FC = () => {
  const activeTerminal = useGameStore((s) => s.activeTerminal);
  const closeTerminal = useGameStore((s) => s.closeTerminal);
  const { hasTouch } = useDeviceCapabilities();

  return (
    <AnimatePresence>
      {activeTerminal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 42,
            background: hasTouch ? 'rgba(1, 6, 16, 0.82)' : 'rgba(1, 6, 16, 0.65)',
            backdropFilter: hasTouch ? 'none' : 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: hasTouch
              ? 'max(0.65rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right)) max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left))'
              : '1.25rem',
            pointerEvents: 'auto',
          }}
        >
          <motion.div
            initial={{ scale: 0.94, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            transition={{ duration: 0.18 }}
            className="hud-panel-solid"
            style={{
              width: hasTouch ? 'min(740px, 100%)' : 'min(740px, 95vw)',
              maxHeight: 'calc(100dvh - max(1.4rem, env(safe-area-inset-top)) - max(1.4rem, env(safe-area-inset-bottom)))',
              borderRadius: '10px',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 1.1rem',
                borderBottom: '1px solid rgba(56,189,248,0.28)',
                background: 'rgba(6, 20, 46, 0.85)',
              }}
            >
              <span className="font-display glow-cyan" style={{ fontSize: '0.84rem', fontWeight: 800, letterSpacing: '0.1em', color: '#f0f9ff' }}>
                {activeTerminal.kind === 'SERVER'
                  ? '// HOLOGRAPHIC SERVER TERMINAL'
                  : activeTerminal.kind === 'BRIEFING'
                    ? '// MISSION BRIEFING TERMINAL'
                    : '// RESOURCE MONITORING & FREE PLAY SANDBOX'}
              </span>
              <button type="button" onClick={closeTerminal} className="cyber-btn-ghost" style={{ padding: '0.25rem' }}>
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1rem 1.15rem', overflowY: 'auto' }}>
              {activeTerminal.kind === 'SERVER' && activeTerminal.processIndex !== undefined && (
                <ServerTerminalContent processIndex={activeTerminal.processIndex} />
              )}
              {activeTerminal.kind === 'BRIEFING' && <BriefingTerminalContent />}
              {activeTerminal.kind === 'RESOURCE_MONITOR' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <Banker3DVisualizer />
                  <MatrixVisualizer />
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
