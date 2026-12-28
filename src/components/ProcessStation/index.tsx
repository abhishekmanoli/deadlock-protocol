import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Send,
  Crosshair,
  Play,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { getProcessMeta, getResourceMeta } from '../../algorithms/bankersAlgorithm';
import { useGameStore } from '../../game/store';
import { getMissionById } from '../../game/CampaignManager';

export const ProcessStationPanel: React.FC = () => {
  const systemState = useGameStore((s) => s.systemState);
  const selectedIdx = useGameStore((s) => s.selectedProcessIndex);
  const finishFlags = useGameStore((s) => s.finishFlags);
  const workVector = useGameStore((s) => s.workVector);
  const lastRequestEval = useGameStore((s) => s.lastRequestEval);
  const lastManualStep = useGameStore((s) => s.lastManualStep);
  const focusedCamera = useGameStore((s) => s.focusedCamera);
  const mode = useGameStore((s) => s.mode);
  const currentMissionId = useGameStore((s) => s.currentMissionId);

  const selectProcess = useGameStore((s) => s.selectProcess);
  const toggleFocusedCamera = useGameStore((s) => s.toggleFocusedCamera);
  const submitCustomRequest = useGameStore((s) => s.submitCustomRequest);
  const attemptManualSafeStep = useGameStore((s) => s.attemptManualSafeStep);
  const resetSafeSequencePuzzle = useGameStore((s) => s.resetSafeSequencePuzzle);

  const mission = getMissionById(currentMissionId);
  const isSafeSeqPuzzle =
    mode === 'CAMPAIGN' &&
    (mission.kind === 'SAFE_SEQUENCE_PUZZLE' || mission.kind === 'FINAL_CHALLENGE');

  const safeIndex = Math.min(selectedIdx, systemState.allocation.length - 1);
  const label = systemState.processLabels[safeIndex] ?? `P${safeIndex}`;
  const meta = getProcessMeta(safeIndex, label);
  const allocRow = systemState.allocation[safeIndex] ?? [];
  const maxRow = systemState.max[safeIndex] ?? [];
  const needRow = systemState.need[safeIndex] ?? [];
  const isFinished = Boolean(finishFlags[safeIndex]);

  const [requestVec, setRequestVec] = useState<number[]>(
    () => systemState.available.map(() => 0),
  );

  useEffect(() => {
    setRequestVec((prev) =>
      systemState.available.map((_, j) => {
        if (mode === 'CAMPAIGN' && mission.kind === 'ALLOCATE_CONTROL' && safeIndex === 1) {
          return [1, 0, 2][j] ?? 0;
        }
        return prev[j] !== undefined && prev.length === systemState.available.length ? prev[j] : 0;
      }),
    );
  }, [systemState.available.length, safeIndex, mode, mission.kind]);

  const handleReqChange = (j: number, val: string) => {
    const parsed = Math.max(0, parseInt(val || '0', 10) || 0);
    setRequestVec((prev) => {
      const next = [...prev];
      next[j] = parsed;
      return next;
    });
  };

  const handleSubmitRequest = () => {
    submitCustomRequest(safeIndex, requestVec);
  };

  return (
    <div
      className="hud-panel"
      style={{
        borderRadius: '8px',
        padding: '0.85rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.7rem',
        pointerEvents: 'auto',
        maxHeight: '100%',
        overflowY: 'auto',
      }}
    >
      {/* Quick-select process chips */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
        {systemState.processLabels.map((lbl, idx) => {
          const pm = getProcessMeta(idx, lbl);
          const done = finishFlags[idx];
          const active = idx === safeIndex;
          return (
            <button
              key={lbl}
              type="button"
              onClick={() => selectProcess(idx)}
              className="font-display"
              style={{
                fontSize: '0.64rem',
                fontWeight: 700,
                padding: '0.24rem 0.48rem',
                borderRadius: '4px',
                cursor: 'pointer',
                border: `1px solid ${done ? '#10b981' : active ? pm.accentColor : 'rgba(56,189,248,0.2)'}`,
                background: active
                  ? `${pm.color}33`
                  : done
                    ? 'rgba(16,185,129,0.16)'
                    : 'rgba(6,16,36,0.65)',
                color: done ? '#6ee7b7' : active ? '#fff' : '#8fb3d4',
              }}
            >
              {lbl} {done ? '✓' : ''}
            </button>
          );
        })}
      </div>

      {/* Selected Station Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '0.5rem',
          borderBottom: '1px solid rgba(56,189,248,0.16)',
          paddingBottom: '0.55rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: isFinished ? '#10b981' : meta.accentColor,
                boxShadow: `0 0 10px ${isFinished ? '#10b981' : meta.accentColor}`,
              }}
            />
            <span className="font-display" style={{ fontSize: '0.9rem', fontWeight: 700, color: '#f0f9ff' }}>
              {label}: {meta.shortName}
            </span>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#8fb3d4', marginTop: '0.15rem' }}>
            {meta.name}
          </div>
        </div>
        <button
          type="button"
          onClick={toggleFocusedCamera}
          className="cyber-btn-ghost"
          title="Toggle Focused 3D Camera View"
          style={{ padding: '0.3rem 0.5rem', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
        >
          <Crosshair size={13} color={focusedCamera ? '#22d3ee' : '#8fb3d4'} />
          {focusedCamera ? 'WIDE' : 'FOCUS'}
        </button>
      </div>

      {/* Allocation / Max / Need Matrix Row Table */}
      <table className="matrix-table">
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>RES</th>
            <th>ALLOC</th>
            <th>MAX</th>
            <th>NEED</th>
            <th>WORK</th>
          </tr>
        </thead>
        <tbody>
          {systemState.available.map((_, j) => {
            const rm = getResourceMeta(j, systemState.resourceLabels[j]);
            const okNeedWork = needRow[j] <= (workVector[j] ?? 0);
            return (
              <tr key={j}>
                <td style={{ textAlign: 'left', color: rm.color, fontWeight: 600 }}>
                  {rm.shortName}
                </td>
                <td style={{ color: '#bae6fd' }}>{allocRow[j]}</td>
                <td style={{ color: '#cbd5e1' }}>{maxRow[j]}</td>
                <td style={{ color: okNeedWork ? '#6ee7b7' : '#fca5a5', fontWeight: 700 }}>
                  {needRow[j]}
                </td>
                <td style={{ color: '#fde68a' }}>{workVector[j] ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Safe Sequence Interactive Action OR Resource Request Builder */}
      {isSafeSeqPuzzle ? (
        <div
          style={{
            background: 'rgba(6, 20, 44, 0.72)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            borderRadius: '6px',
            padding: '0.65rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.66rem', color: '#7dd3fc', letterSpacing: '0.08em' }}>
            SAFE SEQUENCE EXECUTION
          </div>
          <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
            Execute <b style={{ color: '#fff' }}>{label}</b> if every row satisfies{' '}
            <span className="font-mono" style={{ color: '#6ee7b7' }}>Need ≤ Work</span>.
          </div>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button
              type="button"
              disabled={isFinished}
              onClick={() => attemptManualSafeStep(safeIndex)}
              className="cyber-btn cyber-btn-success"
              style={{ flex: 1, padding: '0.55rem' }}
            >
              <Play size={13} /> {isFinished ? 'COMPLETED' : `EXECUTE ${label}`}
            </button>
            <button
              type="button"
              onClick={resetSafeSequencePuzzle}
              className="cyber-btn-ghost"
              title="Reset Sequence"
            >
              <RotateCcw size={14} />
            </button>
          </div>
          {lastManualStep && (
            <div
              className="font-mono"
              style={{
                fontSize: '0.68rem',
                padding: '0.45rem 0.55rem',
                borderRadius: '4px',
                background: lastManualStep.eligible
                  ? 'rgba(16, 185, 129, 0.14)'
                  : 'rgba(239, 68, 68, 0.14)',
                border: `1px solid ${
                  lastManualStep.eligible ? 'rgba(52,211,153,0.4)' : 'rgba(248,113,113,0.4)'
                }`,
                color: lastManualStep.eligible ? '#a7f3d0' : '#fecaca',
                lineHeight: 1.4,
              }}
            >
              {lastManualStep.explanation}
            </div>
          )}
        </div>
      ) : (
        <div
          style={{
            background: 'rgba(6, 20, 44, 0.72)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            borderRadius: '6px',
            padding: '0.65rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.66rem', color: '#7dd3fc', letterSpacing: '0.08em' }}>
            ISSUE RESOURCE REQUEST ({label})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${systemState.available.length}, 1fr)`, gap: '0.35rem' }}>
            {systemState.available.map((_, j) => {
              const rm = getResourceMeta(j, systemState.resourceLabels[j]);
              return (
                <label key={j} style={{ display: 'flex', flexDirection: 'column', gap: '0.18rem' }}>
                  <span className="font-mono" style={{ fontSize: '0.6rem', color: rm.color, textAlign: 'center' }}>
                    {rm.shortName}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={Math.max(needRow[j] + 2, 10)}
                    value={requestVec[j] ?? 0}
                    onChange={(e) => handleReqChange(j, e.target.value)}
                    className="cyber-input"
                  />
                </label>
              );
            })}
          </div>
          <button
            type="button"
            onClick={handleSubmitRequest}
            className="cyber-btn cyber-btn-primary"
            style={{ width: '100%', padding: '0.55rem' }}
          >
            <Send size={13} /> RUN BANKER&apos;S REQUEST CHECK
          </button>

          {lastRequestEval && (
            <div
              style={{
                padding: '0.5rem',
                borderRadius: '5px',
                background: lastRequestEval.granted
                  ? 'rgba(16, 185, 129, 0.14)'
                  : lastRequestEval.rolledBack
                    ? 'rgba(245, 158, 11, 0.14)'
                    : 'rgba(239, 68, 68, 0.14)',
                border: `1px solid ${
                  lastRequestEval.granted
                    ? 'rgba(52,211,153,0.4)'
                    : lastRequestEval.rolledBack
                      ? 'rgba(251,191,36,0.45)'
                      : 'rgba(248,113,113,0.4)'
                }`,
              }}
            >
              <div
                className="font-display"
                style={{
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  color: lastRequestEval.granted
                    ? '#6ee7b7'
                    : lastRequestEval.rolledBack
                      ? '#fde68a'
                      : '#fca5a5',
                  marginBottom: '0.25rem',
                }}
              >
                {lastRequestEval.granted ? (
                  <CheckCircle2 size={13} />
                ) : lastRequestEval.rolledBack ? (
                  <AlertTriangle size={13} />
                ) : (
                  <XCircle size={13} />
                )}
                {lastRequestEval.outcome.replace(/_/g, ' ')}
              </div>
              <div style={{ fontSize: '0.73rem', color: '#e2f1ff', lineHeight: 1.38 }}>
                {lastRequestEval.reason}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
