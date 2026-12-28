import React from 'react';
import { Activity, ShieldCheck, AlertTriangle } from 'lucide-react';
import {
  computeAllocatedTotals,
  getResourceMeta,
} from '../../algorithms/bankersAlgorithm';
import { useGameStore } from '../../game/store';

export const ResourcePanel: React.FC = () => {
  const systemState = useGameStore((s) => s.systemState);
  const safetyResult = useGameStore((s) => s.safetyResult);
  const workVector = useGameStore((s) => s.workVector);
  const manualSequenceLabels = useGameStore((s) => s.manualSequenceLabels);
  const mode = useGameStore((s) => s.mode);

  const numResources = systemState.available.length;
  const allocatedTotals = computeAllocatedTotals(systemState.allocation, numResources);

  return (
    <div
      className="hud-panel"
      style={{
        borderRadius: '8px',
        padding: '0.55rem 0.9rem',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.85rem',
        pointerEvents: 'auto',
      }}
    >
      {/* Live Resource Conservation Bars */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.85rem',
          flex: 1,
          minWidth: 260,
        }}
      >
        {systemState.available.map((avail, j) => {
          const meta = getResourceMeta(j, systemState.resourceLabels[j]);
          const alloc = allocatedTotals[j];
          const total = systemState.total[j];
          const pctAlloc = total > 0 ? Math.round((alloc / total) * 100) : 0;
          const workVal = workVector[j] ?? avail;

          return (
            <div key={j} style={{ minWidth: 145, flex: 1 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  marginBottom: '0.2rem',
                }}
              >
                <span
                  className="font-display"
                  style={{
                    fontSize: '0.68rem',
                    letterSpacing: '0.08em',
                    color: meta.color,
                    fontWeight: 700,
                  }}
                >
                  {meta.shortName}
                </span>
                <span className="font-mono" style={{ fontSize: '0.68rem', color: '#e2f1ff' }}>
                  <b style={{ color: '#34d399' }}>{avail}</b>
                  <span style={{ color: '#64748b' }}>+{alloc}</span>
                  <span style={{ color: '#64748b' }}>=</span>
                  <b>{total}</b>
                </span>
              </div>

              <div
                style={{
                  height: 7,
                  borderRadius: 4,
                  background: 'rgba(16, 185, 129, 0.25)',
                  border: '1px solid rgba(56, 189, 248, 0.2)',
                  overflow: 'hidden',
                  position: 'relative',
                }}
                title={`Available: ${avail} | Allocated: ${alloc} | Total: ${total} ${meta.unit}`}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${pctAlloc}%`,
                    background: meta.color,
                    transition: 'width 0.35s ease',
                    boxShadow: `0 0 10px ${meta.color}`,
                  }}
                />
              </div>

              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.6rem',
                  color: '#8fb3d4',
                  marginTop: '0.16rem',
                }}
              >
                <span>AVAIL: {avail}</span>
                <span style={{ color: '#fde68a' }}>WORK: {workVal}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Safety Status Pill */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.65rem',
          paddingLeft: '0.75rem',
          borderLeft: '1px solid rgba(56, 189, 248, 0.2)',
        }}
      >
        <div style={{ textAlign: 'right' }}>
          <div
            className="font-mono"
            style={{ fontSize: '0.6rem', color: '#7dd3fc', letterSpacing: '0.08em' }}
          >
            {manualSequenceLabels.length > 0 ? 'SEQUENCE' : 'STATE STATUS'}
          </div>
          <div
            className="font-mono"
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              color: safetyResult.isSafe ? '#34d399' : '#f87171',
              display: 'flex',
              alignItems: 'center',
              gap: '0.3rem',
              justifyContent: 'flex-end',
            }}
          >
            {manualSequenceLabels.length > 0 ? (
              <span style={{ color: '#a7f3d0' }}>{manualSequenceLabels.join(' → ')}</span>
            ) : safetyResult.isSafe ? (
              <>
                <ShieldCheck size={13} /> SAFE
              </>
            ) : (
              <>
                <AlertTriangle size={13} /> UNSAFE
              </>
            )}
          </div>
        </div>
        {mode !== 'TRAINING' && (
          <Activity
            size={18}
            color={safetyResult.isSafe ? '#34d399' : '#f87171'}
            style={{ flexShrink: 0 }}
          />
        )}
      </div>
    </div>
  );
};
