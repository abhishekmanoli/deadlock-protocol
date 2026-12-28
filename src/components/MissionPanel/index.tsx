import React from 'react';
import {
  Target,
  Lightbulb,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  BookOpen,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { getMissionById, isMissionUnlocked } from '../../game/CampaignManager';
import { CAMPAIGN_MISSIONS } from '../../data/missions';
import { computeNeedMatrix } from '../../algorithms/bankersAlgorithm';

export const MissionPanel: React.FC = () => {
  const currentMissionId = useGameStore((s) => s.currentMissionId);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const inspectedProcessIndices = useGameStore((s) => s.inspectedProcessIndices);
  const missionValidAllocations = useGameStore((s) => s.missionValidAllocations);
  const currentRequestIndex = useGameStore((s) => s.currentRequestIndex);
  const resolvedRequestIndices = useGameStore((s) => s.resolvedRequestIndices);
  const currentSafetyCaseIndex = useGameStore((s) => s.currentSafetyCaseIndex);
  const resolvedSafetyCaseIndices = useGameStore((s) => s.resolvedSafetyCaseIndices);
  const finishFlags = useGameStore((s) => s.finishFlags);
  const manualSequenceLabels = useGameStore((s) => s.manualSequenceLabels);
  const workVector = useGameStore((s) => s.workVector);
  const systemState = useGameStore((s) => s.systemState);
  const hintLevel = useGameStore((s) => s.hintLevel);

  const startMission = useGameStore((s) => s.startMission);
  const revealHint = useGameStore((s) => s.revealHint);
  const decideCampaignRequest = useGameStore((s) => s.decideCampaignRequest);
  const diagnoseCampaignSafetyCase = useGameStore((s) => s.diagnoseCampaignSafetyCase);
  const replayCurrentMission = useGameStore((s) => s.replayCurrentMission);

  const mission = getMissionById(currentMissionId);
  const activeReq = mission.requests?.[currentRequestIndex];
  const activeSafetyCase = mission.safetyCases?.[currentSafetyCaseIndex];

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
      {/* Campaign Level Selector Chips */}
      <div style={{ display: 'flex', gap: '0.28rem', flexWrap: 'wrap' }}>
        {CAMPAIGN_MISSIONS.map((m) => {
          const unlocked = isMissionUnlocked(m.id, completedMissionIds);
          const done = completedMissionIds.includes(m.id);
          const active = m.id === currentMissionId;
          return (
            <button
              key={m.id}
              type="button"
              disabled={!unlocked}
              onClick={() => startMission(m.id)}
              title={`${m.code}: ${m.title}`}
              className="font-display"
              style={{
                width: 28,
                height: 24,
                fontSize: '0.64rem',
                fontWeight: 700,
                borderRadius: '4px',
                cursor: unlocked ? 'pointer' : 'not-allowed',
                border: `1px solid ${
                  active ? '#22d3ee' : done ? '#10b981' : 'rgba(56,189,248,0.22)'
                }`,
                background: active
                  ? 'rgba(34,211,238,0.26)'
                  : done
                    ? 'rgba(16,185,129,0.2)'
                    : 'rgba(8,20,42,0.7)',
                color: active ? '#fff' : done ? '#6ee7b7' : unlocked ? '#93c5fd' : '#475569',
              }}
            >
              {m.id}
            </button>
          );
        })}
        <button
          type="button"
          onClick={replayCurrentMission}
          className="cyber-btn-ghost"
          title="Restart Mission"
          style={{ marginLeft: 'auto', padding: '0.18rem 0.42rem' }}
        >
          <RotateCcw size={12} />
        </button>
      </div>

      {/* Mission Brief */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            className="badge"
            style={{
              background: 'rgba(14,165,233,0.16)',
              border: '1px solid rgba(56,189,248,0.4)',
              color: '#7dd3fc',
            }}
          >
            {mission.code}
          </span>
          <span className="font-mono" style={{ fontSize: '0.65rem', color: '#fde68a' }}>
            +{mission.xpReward} XP
          </span>
        </div>
        <h3
          className="font-display"
          style={{ fontSize: '0.94rem', color: '#f0f9ff', marginTop: '0.35rem', letterSpacing: '0.04em' }}
        >
          {mission.title}
        </h3>
        <p style={{ fontSize: '0.8rem', color: '#a5c4e0', lineHeight: 1.4, marginTop: '0.3rem' }}>
          {mission.storyIntro}
        </p>
      </div>

      {/* Interactive Challenge Card depending on Mission Kind */}
      {mission.kind === 'INSPECT_SYSTEMS' && (
        <div
          style={{
            background: 'rgba(6, 20, 44, 0.72)',
            border: '1px solid rgba(56,189,248,0.28)',
            borderRadius: '6px',
            padding: '0.6rem',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.65rem', color: '#7dd3fc', marginBottom: '0.35rem' }}>
            INSPECTION PROGRESS: {inspectedProcessIndices.length} / {mission.requiredInspections ?? 5}
          </div>
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {systemState.processLabels.map((lbl, idx) => {
              const seen = inspectedProcessIndices.includes(idx);
              return (
                <span
                  key={lbl}
                  className="font-mono"
                  style={{
                    fontSize: '0.68rem',
                    padding: '0.2rem 0.45rem',
                    borderRadius: '4px',
                    background: seen ? 'rgba(16,185,129,0.2)' : 'rgba(15,23,42,0.75)',
                    border: `1px solid ${seen ? '#34d399' : 'rgba(148,163,184,0.25)'}`,
                    color: seen ? '#a7f3d0' : '#94a3b8',
                  }}
                >
                  {lbl} {seen ? '✓' : '…'}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {mission.kind === 'ALLOCATE_CONTROL' && (
        <div
          style={{
            background: 'rgba(6, 20, 44, 0.72)',
            border: '1px solid rgba(56,189,248,0.28)',
            borderRadius: '6px',
            padding: '0.6rem',
            fontSize: '0.78rem',
            color: '#bae6fd',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.65rem', color: '#34d399', marginBottom: '0.25rem' }}>
            VALID ALLOCATIONS: {missionValidAllocations} / {mission.allocationTarget?.minTotalGrant ?? 1}
          </div>
          Use the right-hand inspector to send a safe resource request (e.g. select <b>P1</b> and request <b>CPU:1, RAM:0, BW:2</b>).
        </div>
      )}

      {(mission.kind === 'RESOURCE_REQUEST_CHALLENGE' || mission.kind === 'ATTACK_DEFENCE') &&
        activeReq && (
          <div
            style={{
              background:
                mission.kind === 'ATTACK_DEFENCE'
                  ? 'rgba(69, 10, 10, 0.42)'
                  : 'rgba(6, 20, 44, 0.8)',
              border: `1px solid ${
                mission.kind === 'ATTACK_DEFENCE'
                  ? 'rgba(248, 113, 113, 0.5)'
                  : 'rgba(34, 211, 238, 0.45)'
              }`,
              borderRadius: '6px',
              padding: '0.7rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="font-display" style={{ fontSize: '0.66rem', color: '#fbbf24', letterSpacing: '0.07em' }}>
                INCOMING REQUEST {resolvedRequestIndices.length + 1}/{mission.requests?.length}
              </span>
              <span className="badge" style={{ background: 'rgba(59,130,246,0.2)', color: '#93c5fd' }}>
                {systemState.processLabels[activeReq.processIndex]}
              </span>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#e2f1ff', lineHeight: 1.35 }}>
              {activeReq.flavorText}
            </div>
            <div
              className="font-mono"
              style={{
                background: 'rgba(2, 8, 22, 0.78)',
                borderRadius: '4px',
                padding: '0.42rem 0.55rem',
                fontSize: '0.74rem',
                color: '#7dd3fc',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.18rem',
              }}
            >
              <div>
                REQUEST: <b style={{ color: '#fff' }}>[{activeReq.request.join(', ')}]</b>
              </div>
              <div>
                NEED[{systemState.processLabels[activeReq.processIndex]}]:{' '}
                <b style={{ color: '#c084fc' }}>
                  [{systemState.need[activeReq.processIndex].join(', ')}]
                </b>
              </div>
              <div>
                AVAILABLE:{' '}
                <b style={{ color: '#34d399' }}>[{systemState.available.join(', ')}]</b>
              </div>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#fde68a', fontStyle: 'italic' }}>
              Tip: {activeReq.hint}
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.15rem' }}>
              <button
                type="button"
                onClick={() => decideCampaignRequest(true)}
                className="cyber-btn cyber-btn-success"
                style={{ flex: 1, padding: '0.5rem' }}
              >
                <ShieldCheck size={13} /> APPROVE
              </button>
              <button
                type="button"
                onClick={() => decideCampaignRequest(false)}
                className="cyber-btn cyber-btn-danger"
                style={{ flex: 1, padding: '0.5rem' }}
              >
                <ShieldAlert size={13} /> DENY
              </button>
            </div>
          </div>
        )}

      {mission.kind === 'SAFETY_EVALUATION' && activeSafetyCase && (
        <div
          style={{
            background: 'rgba(6, 20, 44, 0.8)',
            border: '1px solid rgba(168, 85, 247, 0.45)',
            borderRadius: '6px',
            padding: '0.7rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.66rem', color: '#c084fc' }}>
            SNAPSHOT {resolvedSafetyCaseIndices.length + 1}/{mission.safetyCases?.length}
          </div>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#f0f9ff' }}>
            {activeSafetyCase.title}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#a5c4e0' }}>
            {activeSafetyCase.briefing}
          </div>
          <div className="font-mono" style={{ fontSize: '0.68rem', color: '#34d399' }}>
            Available: [{activeSafetyCase.available.join(', ')}]
          </div>
          <table className="matrix-table">
            <thead>
              <tr>
                <th>P</th>
                <th>Alloc</th>
                <th>Max</th>
                <th>Need</th>
              </tr>
            </thead>
            <tbody>
              {computeNeedMatrix(activeSafetyCase.max, activeSafetyCase.allocation).map(
                (needRow, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 700, color: '#7dd3fc' }}>P{i}</td>
                    <td>{activeSafetyCase.allocation[i].join(',')}</td>
                    <td>{activeSafetyCase.max[i].join(',')}</td>
                    <td style={{ color: '#fde68a', fontWeight: 700 }}>{needRow.join(',')}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
          <div style={{ fontSize: '0.7rem', color: '#cbd5e1', fontStyle: 'italic' }}>
            {activeSafetyCase.hint}
          </div>
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button
              type="button"
              onClick={() => diagnoseCampaignSafetyCase(true)}
              className="cyber-btn cyber-btn-success"
              style={{ flex: 1, padding: '0.5rem' }}
            >
              SAFE
            </button>
            <button
              type="button"
              onClick={() => diagnoseCampaignSafetyCase(false)}
              className="cyber-btn cyber-btn-danger"
              style={{ flex: 1, padding: '0.5rem' }}
            >
              UNSAFE
            </button>
          </div>
        </div>
      )}

      {(mission.kind === 'SAFE_SEQUENCE_PUZZLE' || mission.kind === 'FINAL_CHALLENGE') && (
        <div
          style={{
            background: 'rgba(6, 20, 44, 0.78)',
            border: '1px solid rgba(52, 211, 153, 0.4)',
            borderRadius: '6px',
            padding: '0.65rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.66rem', color: '#34d399' }}>
            FINISHED: {finishFlags.filter(Boolean).length} / {finishFlags.length}
          </div>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: '#fde68a' }}>
            Current Work: [{workVector.join(', ')}]
          </div>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: '#6ee7b7' }}>
            Sequence: {manualSequenceLabels.length > 0 ? manualSequenceLabels.join(' → ') : 'Click a 3D station!'}
          </div>
        </div>
      )}

      {/* Objectives Checklist */}
      <div>
        <div
          className="font-display"
          style={{
            fontSize: '0.64rem',
            letterSpacing: '0.09em',
            color: '#7dd3fc',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            marginBottom: '0.32rem',
          }}
        >
          <Target size={12} /> OBJECTIVES
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
          {mission.objectives.map((obj, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.35rem',
                fontSize: '0.76rem',
                color: '#cbd5e1',
                lineHeight: 1.32,
              }}
            >
              <ChevronRight size={12} color="#22d3ee" style={{ marginTop: 2, flexShrink: 0 }} />
              <span>{obj}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Hints */}
      <div style={{ borderTop: '1px solid rgba(56,189,248,0.15)', paddingTop: '0.5rem' }}>
        <button
          type="button"
          onClick={revealHint}
          disabled={hintLevel >= mission.hints.length}
          className="cyber-btn-ghost"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.35rem',
            fontSize: '0.72rem',
          }}
        >
          <Lightbulb size={13} color="#fbbf24" />
          {hintLevel === 0
            ? 'REVEAL HINT'
            : hintLevel < mission.hints.length
              ? `NEXT HINT (${hintLevel}/${mission.hints.length})`
              : 'ALL HINTS SHOWN'}
        </button>
        {hintLevel > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginTop: '0.4rem' }}>
            {mission.hints.slice(0, hintLevel).map((h, i) => (
              <div
                key={i}
                style={{
                  fontSize: '0.73rem',
                  color: '#fde68a',
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(251, 191, 36, 0.28)',
                  borderRadius: '4px',
                  padding: '0.38rem 0.5rem',
                  lineHeight: 1.32,
                }}
              >
                {h}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Educational Insight */}
      <div
        style={{
          fontSize: '0.72rem',
          color: '#93c5fd',
          background: 'rgba(14, 165, 233, 0.08)',
          borderLeft: '2px solid #22d3ee',
          padding: '0.4rem 0.55rem',
          lineHeight: 1.35,
          display: 'flex',
          gap: '0.4rem',
        }}
      >
        <BookOpen size={13} style={{ flexShrink: 0, marginTop: 2 }} color="#22d3ee" />
        <span>{mission.educationalNote}</span>
      </div>

      {completedMissionIds.includes(mission.id) && (
        <div
          className="font-mono"
          style={{
            fontSize: '0.68rem',
            color: '#6ee7b7',
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem',
          }}
        >
          <CheckCircle2 size={13} /> MISSION CLEARED
        </div>
      )}
    </div>
  );
};
