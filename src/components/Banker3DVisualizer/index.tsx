import React from 'react';
import { getProcessMeta, getResourceMeta } from '../../algorithms/bankersAlgorithm';
import { getEligibleProcesses } from '../../algorithms/safetyCheck';
import { useGameStore } from '../../game/store';

/**
 * Interactive Banker's Algorithm Node-Flow Visualizer.
 * Visualizes processes as nodes, resource pools as glowing containers (CPU/RAM/BW),
 * allocation counts as weighted flow links, and live safety/eligible/finished states.
 * Connected directly to the real tested Banker's Algorithm store state.
 */
export const Banker3DVisualizer: React.FC = () => {
  const systemState = useGameStore((s) => s.systemState);
  const workVector = useGameStore((s) => s.workVector);
  const finishFlags = useGameStore((s) => s.finishFlags);
  const safetyResult = useGameStore((s) => s.safetyResult);
  const selectedProcessIndex = useGameStore((s) => s.selectedProcessIndex);
  const selectProcess = useGameStore((s) => s.selectProcess);

  const n = systemState.allocation.length;
  const m = systemState.available.length;
  const eligibleSet = new Set(getEligibleProcesses(systemState, finishFlags, workVector));

  const W = 680;
  const H = 260;
  const procSpacing = W / (n + 1);
  const resSpacing = W / (m + 1);
  const procY = 66;
  const resY = 198;

  return (
    <div
      style={{
        background: 'rgba(2, 10, 24, 0.85)',
        border: `1px solid ${safetyResult.isSafe ? 'rgba(52,211,153,0.4)' : 'rgba(248,113,113,0.5)'}`,
        borderRadius: '8px',
        padding: '0.6rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '0.35rem',
          fontSize: '0.68rem',
        }}
      >
        <span className="font-display" style={{ color: '#7dd3fc', letterSpacing: '0.08em' }}>
          LIVE PROCESS ↔ RESOURCE FLOW GRAPH
        </span>
        <span
          className="font-mono"
          style={{
            color: safetyResult.isSafe ? '#6ee7b7' : '#fca5a5',
            fontWeight: 700,
          }}
        >
          {safetyResult.isSafe
            ? `SAFE SEQ: ${safetyResult.safeSequenceLabels.join(' → ')}`
            : 'UNSAFE STATE — NO FULL SEQUENCE'}
        </span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {/* Allocation Edges */}
        {systemState.allocation.map((allocRow, i) => {
          const px = procSpacing * (i + 1);
          const finished = Boolean(finishFlags[i]);
          return allocRow.map((val, j) => {
            if (val <= 0) return null;
            const rx = resSpacing * (j + 1);
            const rm = getResourceMeta(j, systemState.resourceLabels[j]);
            const isSel = selectedProcessIndex === i;
            return (
              <g key={`${i}-${j}`}>
                <path
                  d={`M ${rx} ${resY - 24} C ${rx} ${(resY + procY) / 2}, ${px} ${(resY + procY) / 2}, ${px} ${procY + 26}`}
                  fill="none"
                  stroke={finished ? '#10b981' : rm.color}
                  strokeWidth={Math.min(5, 1.2 + val * 0.9)}
                  strokeOpacity={finished ? 0.25 : isSel ? 0.95 : 0.42}
                  strokeDasharray={finished ? '4 4' : undefined}
                />
                <text
                  x={(rx + px) / 2}
                  y={(resY + procY) / 2}
                  textAnchor="middle"
                  fill={isSel ? '#ffffff' : rm.color}
                  fontFamily="JetBrains Mono"
                  fontSize="9"
                  fontWeight="700"
                >
                  {val}
                </text>
              </g>
            );
          });
        })}

        {/* Process Nodes */}
        {systemState.processLabels.map((lbl, i) => {
          const px = procSpacing * (i + 1);
          const meta = getProcessMeta(i, lbl);
          const finished = Boolean(finishFlags[i]);
          const eligible = eligibleSet.has(i);
          const isSel = selectedProcessIndex === i;
          const border = finished ? '#10b981' : eligible ? '#22d3ee' : isSel ? '#fbbf24' : '#f87171';
          return (
            <g key={lbl} onClick={() => selectProcess(i)} style={{ cursor: 'pointer' }}>
              <rect
                x={px - 44}
                y={procY - 26}
                width="88"
                height="52"
                rx="8"
                fill={finished ? 'rgba(6, 56, 40, 0.92)' : 'rgba(6, 20, 44, 0.92)'}
                stroke={border}
                strokeWidth={isSel ? 2.8 : 1.8}
              />
              <text x={px} y={procY - 7} textAnchor="middle" fill="#f0f9ff" fontFamily="Orbitron" fontSize="11" fontWeight="700">
                {lbl}
              </text>
              <text x={px} y={procY + 7} textAnchor="middle" fill={finished ? '#6ee7b7' : '#bae6fd'} fontFamily="JetBrains Mono" fontSize="8.5">
                N:[{systemState.need[i].join(',')}]
              </text>
              <text x={px} y={procY + 19} textAnchor="middle" fill={border} fontFamily="Orbitron" fontSize="7.2" fontWeight="700">
                {finished ? 'FINISHED' : eligible ? 'ELIGIBLE' : meta.shortName}
              </text>
            </g>
          );
        })}

        {/* Resource Container Pools */}
        {systemState.available.map((avail, j) => {
          const rx = resSpacing * (j + 1);
          const rm = getResourceMeta(j, systemState.resourceLabels[j]);
          const total = systemState.total[j];
          const work = workVector[j] ?? avail;
          const pct = total > 0 ? Math.min(1, avail / total) : 0;
          return (
            <g key={j}>
              <rect
                x={rx - 54}
                y={resY - 24}
                width="108"
                height="48"
                rx="7"
                fill="rgba(8, 18, 36, 0.95)"
                stroke={rm.color}
                strokeWidth="2"
              />
              <rect
                x={rx - 48}
                y={resY + 11}
                width={Math.max(4, pct * 96)}
                height="6"
                rx="3"
                fill={rm.color}
              />
              <text x={rx} y={resY - 6} textAnchor="middle" fill={rm.color} fontFamily="Orbitron" fontSize="11" fontWeight="800">
                {rm.shortName}
              </text>
              <text x={rx} y={resY + 6} textAnchor="middle" fill="#e2f1ff" fontFamily="JetBrains Mono" fontSize="9">
                Avail {avail}/{total} · W:{work}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
