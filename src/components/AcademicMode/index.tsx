import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Terminal,
  Trash2,
  Play,
  SkipForward,
  RotateCcw,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { verifyResourceConservation } from '../../algorithms/bankersAlgorithm';

export const AcademicModeOverlay: React.FC = () => {
  const academicMode = useGameStore((s) => s.academicMode);
  const toggleAcademicMode = useGameStore((s) => s.toggleAcademicMode);
  const systemState = useGameStore((s) => s.systemState);
  const safetyResult = useGameStore((s) => s.safetyResult);
  const workVector = useGameStore((s) => s.workVector);
  const finishFlags = useGameStore((s) => s.finishFlags);
  const lastRequestEval = useGameStore((s) => s.lastRequestEval);
  const executionLog = useGameStore((s) => s.executionLog);
  const playbackIndex = useGameStore((s) => s.playbackIndex);

  const stepSafetyTrace = useGameStore((s) => s.stepSafetyTrace);
  const resetSafetyTrace = useGameStore((s) => s.resetSafetyTrace);
  const runFullSafetySimulation = useGameStore((s) => s.runFullSafetySimulation);
  const clearLog = useGameStore((s) => s.clearLog);

  const conserved = verifyResourceConservation(systemState);

  return (
    <AnimatePresence>
      {academicMode && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.22 }}
          style={{
            position: 'fixed',
            top: 'max(10px, env(safe-area-inset-top))',
            right: 'max(10px, env(safe-area-inset-right))',
            bottom: 'max(10px, env(safe-area-inset-bottom))',
            left: 'max(10px, env(safe-area-inset-left))',
            zIndex: 44,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            borderRadius: '10px',
            pointerEvents: 'auto',
          }}
          className="hud-panel-solid"
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.7rem 1.1rem',
              borderBottom: '1px solid rgba(56,189,248,0.28)',
              background: 'rgba(6, 20, 44, 0.85)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Terminal size={17} color="#22d3ee" />
              <span className="font-display" style={{ fontSize: '0.88rem', fontWeight: 800, letterSpacing: '0.09em', color: '#f0f9ff' }}>
                ACADEMIC TRANSPARENCY MODE
              </span>
              <span
                className="badge"
                style={{
                  background: safetyResult.isSafe ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
                  border: `1px solid ${safetyResult.isSafe ? '#34d399' : '#f87171'}`,
                  color: safetyResult.isSafe ? '#6ee7b7' : '#fca5a5',
                }}
              >
                {safetyResult.isSafe ? 'SAFE STATE' : 'UNSAFE STATE'}
              </span>
              <span
                className="badge"
                style={{
                  background: conserved ? 'rgba(14,165,233,0.16)' : 'rgba(239,68,68,0.2)',
                  color: conserved ? '#7dd3fc' : '#fca5a5',
                }}
              >
                {conserved ? 'CONSERVATION VERIFIED' : 'CONSERVATION ERROR'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <button type="button" onClick={runFullSafetySimulation} className="cyber-btn cyber-btn-primary" style={{ padding: '0.35rem 0.7rem', fontSize: '0.64rem' }}>
                <Play size={12} /> RUN ALL
              </button>
              <button type="button" onClick={stepSafetyTrace} className="cyber-btn-ghost" style={{ padding: '0.32rem 0.58rem', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <SkipForward size={12} /> STEP
              </button>
              <button type="button" onClick={resetSafetyTrace} className="cyber-btn-ghost" style={{ padding: '0.32rem 0.5rem' }}>
                <RotateCcw size={12} />
              </button>
              <button type="button" onClick={toggleAcademicMode} className="cyber-btn-ghost" style={{ padding: '0.32rem 0.5rem' }}>
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              overflowX: 'hidden',
              padding: '0.85rem 0.95rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
              gap: '0.85rem',
            }}
          >
            {/* Column 1: Matrices + Vectors */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <div style={{ background: 'rgba(3,11,26,0.72)', border: '1px solid rgba(56,189,248,0.2)', borderRadius: '6px', padding: '0.7rem' }}>
                <div className="font-display" style={{ fontSize: '0.68rem', color: '#7dd3fc', marginBottom: '0.45rem' }}>
                  SYSTEM MATRICES (Need = Max − Allocation)
                </div>
                <table className="matrix-table">
                  <thead>
                    <tr>
                      <th>PROC</th>
                      <th>ALLOCATION</th>
                      <th>MAX</th>
                      <th>NEED</th>
                      <th>FINISH</th>
                    </tr>
                  </thead>
                  <tbody>
                    {systemState.processLabels.map((lbl, i) => (
                      <tr key={lbl} className={finishFlags[i] ? 'matrix-row-finished' : undefined}>
                        <td style={{ fontWeight: 700, color: '#38bdf8' }}>{lbl}</td>
                        <td>[{systemState.allocation[i].join(', ')}]</td>
                        <td>[{systemState.max[i].join(', ')}]</td>
                        <td style={{ color: '#fde68a', fontWeight: 700 }}>[{systemState.need[i].join(', ')}]</td>
                        <td>{finishFlags[i] ? 'TRUE' : 'FALSE'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div
                  className="font-mono"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '0.45rem',
                    marginTop: '0.65rem',
                    fontSize: '0.72rem',
                  }}
                >
                  <div style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(52,211,153,0.3)', borderRadius: '4px', padding: '0.4rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.58rem', color: '#6ee7b7' }}>AVAILABLE</div>
                    <b>[{systemState.available.join(', ')}]</b>
                  </div>
                  <div style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: '4px', padding: '0.4rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.58rem', color: '#fde68a' }}>WORK</div>
                    <b>[{workVector.join(', ')}]</b>
                  </div>
                  <div style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(96,165,250,0.3)', borderRadius: '4px', padding: '0.4rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.58rem', color: '#93c5fd' }}>TOTAL</div>
                    <b>[{systemState.total.join(', ')}]</b>
                  </div>
                </div>
              </div>

              {/* Last Resource Request Evaluation */}
              {lastRequestEval && (
                <div style={{ background: 'rgba(3,11,26,0.72)', border: '1px solid rgba(168,85,247,0.3)', borderRadius: '6px', padding: '0.7rem' }}>
                  <div className="font-display" style={{ fontSize: '0.68rem', color: '#d8b4fe', marginBottom: '0.4rem' }}>
                    LAST RESOURCE-REQUEST CALCULATION ({lastRequestEval.processLabel} → [{lastRequestEval.request.join(', ')}])
                  </div>
                  <div className="font-mono" style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', fontSize: '0.7rem', color: '#e2f1ff' }}>
                    {lastRequestEval.detailedSteps.map((st, idx) => (
                      <div key={idx} style={{ padding: '0.32rem 0.45rem', background: 'rgba(15,23,42,0.7)', borderRadius: '4px', borderLeft: '2px solid #a855f7' }}>
                        {st}
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: '0.45rem', fontSize: '0.74rem', color: '#fde68a' }}>
                    {lastRequestEval.academicNote}
                  </div>
                </div>
              )}

              {/* Academic Distinction Box */}
              <div
                style={{
                  background: 'rgba(14,165,233,0.08)',
                  border: '1px solid rgba(56,189,248,0.32)',
                  borderRadius: '6px',
                  padding: '0.68rem',
                  fontSize: '0.78rem',
                  color: '#bae6fd',
                  lineHeight: 1.45,
                }}
              >
                <div className="font-display" style={{ fontSize: '0.64rem', color: '#22d3ee', marginBottom: '0.25rem' }}>
                  KEY ACADEMIC NOTE (DEADLOCK AVOIDANCE)
                </div>
                {safetyResult.academicNote}
              </div>
            </div>

            {/* Column 2: Safety Algorithm Trace */}
            <div style={{ background: 'rgba(3,11,26,0.72)', border: '1px solid rgba(56,189,248,0.2)', borderRadius: '6px', padding: '0.7rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="font-display" style={{ fontSize: '0.68rem', color: '#7dd3fc' }}>
                  SAFETY ALGORITHM ITERATIONS ({safetyResult.iterations} pass{safetyResult.iterations !== 1 ? 'es' : ''})
                </span>
                <span className="font-mono" style={{ fontSize: '0.66rem', color: safetyResult.isSafe ? '#6ee7b7' : '#fca5a5' }}>
                  {safetyResult.isSafe ? safetyResult.safeSequenceLabels.join(' → ') : 'NO SEQUENCE'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '420px', overflowY: 'auto', paddingRight: '0.2rem' }}>
                {safetyResult.steps.map((step, idx) => {
                  const isActive = idx === playbackIndex;
                  return (
                    <div
                      key={step.stepNumber}
                      style={{
                        padding: '0.5rem 0.6rem',
                        borderRadius: '5px',
                        border: `1px solid ${
                          isActive
                            ? '#22d3ee'
                            : step.eligible
                              ? 'rgba(52,211,153,0.32)'
                              : 'rgba(248,113,113,0.28)'
                        }`,
                        background: isActive
                          ? 'rgba(14,165,233,0.2)'
                          : step.eligible
                            ? 'rgba(6,44,34,0.38)'
                            : 'rgba(69,10,10,0.28)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                        <span className="font-display" style={{ fontSize: '0.66rem', fontWeight: 700, color: step.eligible ? '#6ee7b7' : '#fca5a5', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          {step.eligible ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                          Pass {step.iteration} · Step {step.stepNumber}: Evaluating {step.processLabel}
                        </span>
                        <span className="font-mono" style={{ fontSize: '0.62rem', color: '#93c5fd' }}>
                          Work=[{step.workBefore.join(',')}]
                        </span>
                      </div>
                      <div className="font-mono" style={{ fontSize: '0.68rem', color: '#e2f1ff', lineHeight: 1.38 }}>
                        <div>Need[{step.processLabel}] = [{step.need.join(', ')}] vs Work = [{step.workBefore.join(', ')}]</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.2rem' }}>
                          {step.comparisons.map((c) => (
                            <span
                              key={c.resourceIndex}
                              style={{
                                padding: '0.08rem 0.35rem',
                                borderRadius: '3px',
                                background: c.passed ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.25)',
                                color: c.passed ? '#a7f3d0' : '#fecaca',
                                fontSize: '0.62rem',
                              }}
                            >
                              {c.resourceLabel}: {c.leftValue} {c.passed ? '≤' : '>'} {c.rightValue}
                            </span>
                          ))}
                        </div>
                        {step.eligible && step.workAfter ? (
                          <div style={{ color: '#6ee7b7', marginTop: '0.22rem' }}>
                            RESULT: {step.processLabel} EXECUTES → Work += [{step.allocation.join(', ')}] → [{step.workAfter.join(', ')}]
                          </div>
                        ) : (
                          <div style={{ color: '#fca5a5', marginTop: '0.22rem' }}>
                            RESULT: {step.processLabel} CANNOT EXECUTE YET.
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Column 3: Execution Log */}
            <div style={{ background: 'rgba(3,11,26,0.72)', border: '1px solid rgba(56,189,248,0.2)', borderRadius: '6px', padding: '0.7rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="font-display" style={{ fontSize: '0.68rem', color: '#7dd3fc' }}>
                  LIVE EXECUTION LOG
                </span>
                <button type="button" onClick={clearLog} className="cyber-btn-ghost" style={{ padding: '0.18rem 0.45rem', fontSize: '0.64rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                  <Trash2 size={11} /> CLEAR
                </button>
              </div>
              <div className="font-mono" style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', maxHeight: '420px', overflowY: 'auto' }}>
                {executionLog.length === 0 ? (
                  <div style={{ fontSize: '0.7rem', color: '#64748b' }}>No log events yet.</div>
                ) : (
                  executionLog.map((entry) => {
                    const color =
                      entry.type === 'SAFE' || entry.type === 'SUCCESS'
                        ? '#6ee7b7'
                        : entry.type === 'UNSAFE' || entry.type === 'ERROR'
                          ? '#fca5a5'
                          : entry.type === 'WARNING'
                            ? '#fde68a'
                            : '#93c5fd';
                    return (
                      <div key={entry.id} style={{ padding: '0.35rem 0.48rem', background: 'rgba(10,20,40,0.65)', borderRadius: '4px', borderLeft: `2px solid ${color}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.62rem', color }}>
                          <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            {(entry.type === 'UNSAFE' || entry.type === 'WARNING') && <AlertTriangle size={10} />}
                            {entry.title}
                          </span>
                          <span style={{ color: '#64748b' }}>{entry.timestamp}</span>
                        </div>
                        <div style={{ fontSize: '0.65rem', color: '#cbd5e1', marginTop: '0.12rem', lineHeight: 1.32 }}>
                          {entry.detail}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
