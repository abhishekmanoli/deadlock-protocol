import React, { useEffect, useState } from 'react';
import {
  Play,
  SkipForward,
  RotateCcw,
  Shuffle,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Pause,
  Zap,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { SAMPLE_SCENARIOS } from '../../data/sampleScenarios';
import { getResourceMeta } from '../../algorithms/bankersAlgorithm';

export const MatrixVisualizer: React.FC = () => {
  const systemState = useGameStore((s) => s.systemState);
  const safetyResult = useGameStore((s) => s.safetyResult);
  const activeScenarioId = useGameStore((s) => s.activeScenarioId);
  const playbackIndex = useGameStore((s) => s.playbackIndex);
  const autoPlaying = useGameStore((s) => s.autoPlaying);
  const multipleSequencesCount = useGameStore((s) => s.multipleSequencesCount);

  const loadPresetScenario = useGameStore((s) => s.loadPresetScenario);
  const applyCustomMatrices = useGameStore((s) => s.applyCustomMatrices);
  const generateAndLoadRandom = useGameStore((s) => s.generateAndLoadRandom);
  const runFullSafetySimulation = useGameStore((s) => s.runFullSafetySimulation);
  const stepSafetyTrace = useGameStore((s) => s.stepSafetyTrace);
  const resetSafetyTrace = useGameStore((s) => s.resetSafetyTrace);
  const setAutoPlaying = useGameStore((s) => s.setAutoPlaying);
  const resetToInitialState = useGameStore((s) => s.resetToInitialState);
  const submitCustomRequest = useGameStore((s) => s.submitCustomRequest);

  const [numProcesses, setNumProcesses] = useState(systemState.allocation.length);
  const [numResources, setNumResources] = useState(systemState.available.length);
  const [allocDraft, setAllocDraft] = useState<number[][]>(systemState.allocation);
  const [maxDraft, setMaxDraft] = useState<number[][]>(systemState.max);
  const [availDraft, setAvailDraft] = useState<number[]>(systemState.available);
  const [errors, setErrors] = useState<string[]>([]);
  const [tab, setTab] = useState<'EDIT' | 'PRESETS'>('EDIT');

  // Sync draft when active state changes externally (preset, random, request grant)
  useEffect(() => {
    setNumProcesses(systemState.allocation.length);
    setNumResources(systemState.available.length);
    setAllocDraft(systemState.allocation.map((r) => [...r]));
    setMaxDraft(systemState.max.map((r) => [...r]));
    setAvailDraft([...systemState.available]);
  }, [systemState]);

  // Auto-play timer for step-by-step Safety Algorithm execution
  useEffect(() => {
    if (!autoPlaying) return;
    const id = window.setInterval(() => {
      const s = useGameStore.getState();
      if (s.playbackIndex + 1 >= s.safetyResult.steps.length) {
        s.setAutoPlaying(false);
        return;
      }
      s.stepSafetyTrace();
    }, 950);
    return () => window.clearInterval(id);
  }, [autoPlaying]);

  const resizeDraft = (newP: number, newR: number) => {
    const p = Math.max(2, Math.min(8, newP));
    const r = Math.max(2, Math.min(5, newR));
    setNumProcesses(p);
    setNumResources(r);
    setAllocDraft((prev) =>
      Array.from({ length: p }, (_, i) =>
        Array.from({ length: r }, (_, j) => prev[i]?.[j] ?? 0),
      ),
    );
    setMaxDraft((prev) =>
      Array.from({ length: p }, (_, i) =>
        Array.from({ length: r }, (_, j) => prev[i]?.[j] ?? 2),
      ),
    );
    setAvailDraft((prev) => Array.from({ length: r }, (_, j) => prev[j] ?? 1));
    setErrors([]);
  };

  const updateCell = (
    setter: React.Dispatch<React.SetStateAction<number[][]>>,
    i: number,
    j: number,
    val: string,
  ) => {
    const parsed = Math.max(0, parseInt(val || '0', 10) || 0);
    setter((prev) => prev.map((row, ri) => (ri === i ? row.map((c, ci) => (ci === j ? parsed : c)) : row)));
  };

  const handleApply = () => {
    const res = applyCustomMatrices(allocDraft, maxDraft, availDraft);
    setErrors(res.errors);
  };

  const activeScenario = SAMPLE_SCENARIOS.find((s) => s.id === activeScenarioId);
  const currentStep =
    playbackIndex >= 0 && playbackIndex < safetyResult.steps.length
      ? safetyResult.steps[playbackIndex]
      : null;

  return (
    <div
      className="hud-panel"
      style={{
        borderRadius: '8px',
        padding: '0.85rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.68rem',
        pointerEvents: 'auto',
        maxHeight: '100%',
        overflowY: 'auto',
      }}
    >
      {/* Header & Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Sliders size={14} color="#22d3ee" />
          <span className="font-display" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f0f9ff' }}>
            SANDBOX MATRIX
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.25rem' }}>
          <button
            type="button"
            className="cyber-btn-ghost"
            onClick={() => setTab('EDIT')}
            style={{
              fontSize: '0.66rem',
              padding: '0.2rem 0.48rem',
              borderColor: tab === 'EDIT' ? '#22d3ee' : undefined,
              color: tab === 'EDIT' ? '#fff' : undefined,
            }}
          >
            EDIT
          </button>
          <button
            type="button"
            className="cyber-btn-ghost"
            onClick={() => setTab('PRESETS')}
            style={{
              fontSize: '0.66rem',
              padding: '0.2rem 0.48rem',
              borderColor: tab === 'PRESETS' ? '#22d3ee' : undefined,
              color: tab === 'PRESETS' ? '#fff' : undefined,
            }}
          >
            PRESETS
          </button>
        </div>
      </div>

      {/* Live Execution Controls */}
      <div
        style={{
          background: 'rgba(6, 20, 44, 0.78)',
          border: '1px solid rgba(56,189,248,0.28)',
          borderRadius: '6px',
          padding: '0.55rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.32rem' }}>
          <button
            type="button"
            onClick={runFullSafetySimulation}
            className="cyber-btn cyber-btn-primary"
            style={{ flex: 1, padding: '0.42rem 0.6rem', fontSize: '0.66rem' }}
          >
            <Zap size={12} /> RUN SAFETY
          </button>
          <button
            type="button"
            onClick={stepSafetyTrace}
            disabled={playbackIndex + 1 >= safetyResult.steps.length}
            className="cyber-btn-ghost"
            title="Next Step"
            style={{ padding: '0.36rem 0.52rem', fontSize: '0.66rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
          >
            <SkipForward size={13} /> STEP
          </button>
          <button
            type="button"
            onClick={() => {
              if (playbackIndex + 1 >= safetyResult.steps.length) resetSafetyTrace();
              setAutoPlaying(!autoPlaying);
            }}
            className="cyber-btn-ghost"
            title="Auto-play algorithm"
            style={{ padding: '0.36rem 0.52rem', fontSize: '0.66rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
          >
            {autoPlaying ? <Pause size={13} /> : <Play size={13} />} {autoPlaying ? 'STOP' : 'AUTO'}
          </button>
          <button
            type="button"
            onClick={resetSafetyTrace}
            className="cyber-btn-ghost"
            title="Reset Trace"
            style={{ padding: '0.36rem 0.45rem' }}
          >
            <RotateCcw size={13} />
          </button>
        </div>

        {/* Result banner */}
        <div
          className="font-mono"
          style={{
            fontSize: '0.68rem',
            padding: '0.4rem 0.5rem',
            borderRadius: '4px',
            background: safetyResult.isSafe
              ? 'rgba(16,185,129,0.14)'
              : 'rgba(239,68,68,0.14)',
            border: `1px solid ${
              safetyResult.isSafe ? 'rgba(52,211,153,0.4)' : 'rgba(248,113,113,0.4)'
            }`,
            color: safetyResult.isSafe ? '#a7f3d0' : '#fecaca',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.18rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
            {safetyResult.isSafe ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {safetyResult.isSafe
              ? `SAFE (${multipleSequencesCount}${multipleSequencesCount >= 20 ? '+' : ''} seq)`
              : 'UNSAFE STATE'}
          </div>
          {safetyResult.isSafe && (
            <div style={{ color: '#6ee7b7' }}>
              {safetyResult.safeSequenceLabels.join(' → ')}
            </div>
          )}
          {currentStep && (
            <div style={{ color: '#fde68a', marginTop: '0.18rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '0.2rem' }}>
              Step {currentStep.stepNumber}/{safetyResult.steps.length}: {currentStep.explanation}
            </div>
          )}
        </div>
      </div>

      {tab === 'PRESETS' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {SAMPLE_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => loadPresetScenario(sc.id)}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                padding: '0.55rem 0.65rem',
                borderRadius: '6px',
                border: `1px solid ${
                  activeScenarioId === sc.id ? '#22d3ee' : 'rgba(56,189,248,0.22)'
                }`,
                background:
                  activeScenarioId === sc.id
                    ? 'rgba(14,165,233,0.2)'
                    : 'rgba(6,16,36,0.68)',
                color: '#e2f1ff',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.18rem' }}>
                <span className="font-display" style={{ fontSize: '0.7rem', fontWeight: 700 }}>
                  {sc.name}
                </span>
                <span
                  className="badge"
                  style={{
                    background: sc.expectedSafe ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)',
                    color: sc.expectedSafe ? '#6ee7b7' : '#fca5a5',
                    fontSize: '0.56rem',
                  }}
                >
                  {sc.tag}
                </span>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94b8d8', lineHeight: 1.3 }}>
                {sc.description}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {/* Dimensions + Randomizer */}
          <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1 }}>
              <span className="font-mono" style={{ fontSize: '0.6rem', color: '#7dd3fc' }}>
                PROCESSES (n)
              </span>
              <input
                type="number"
                min={2}
                max={8}
                value={numProcesses}
                onChange={(e) => resizeDraft(parseInt(e.target.value || '2', 10), numResources)}
                className="cyber-input"
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1 }}>
              <span className="font-mono" style={{ fontSize: '0.6rem', color: '#7dd3fc' }}>
                RESOURCES (m)
              </span>
              <input
                type="number"
                min={2}
                max={5}
                value={numResources}
                onChange={(e) => resizeDraft(numProcesses, parseInt(e.target.value || '2', 10))}
                className="cyber-input"
              />
            </label>
            <button
              type="button"
              onClick={() => generateAndLoadRandom(numProcesses, numResources, true)}
              className="cyber-btn-ghost"
              title="Generate Random Safe Scenario"
              style={{ fontSize: '0.66rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', height: 29 }}
            >
              <Shuffle size={12} /> SAFE
            </button>
            <button
              type="button"
              onClick={() => generateAndLoadRandom(numProcesses, numResources, false)}
              className="cyber-btn-ghost"
              title="Generate Random Unsafe Scenario"
              style={{ fontSize: '0.66rem', color: '#fca5a5', borderColor: 'rgba(248,113,113,0.35)', height: 29 }}
            >
              UNSAFE
            </button>
          </div>

          {/* Available Vector Input */}
          <div>
            <div className="font-display" style={{ fontSize: '0.62rem', color: '#34d399', marginBottom: '0.25rem' }}>
              AVAILABLE VECTOR
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${numResources}, 1fr)`, gap: '0.3rem' }}>
              {availDraft.map((val, j) => (
                <label key={j} style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                  <span className="font-mono" style={{ fontSize: '0.58rem', color: getResourceMeta(j).color, textAlign: 'center' }}>
                    {getResourceMeta(j).shortName}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={val}
                    onChange={(e) => {
                      const v = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                      setAvailDraft((prev) => prev.map((x, idx) => (idx === j ? v : x)));
                    }}
                    className="cyber-input"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Allocation Matrix Editor */}
          <div>
            <div className="font-display" style={{ fontSize: '0.62rem', color: '#7dd3fc', marginBottom: '0.22rem' }}>
              ALLOCATION MATRIX
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem' }}>
              {allocDraft.map((row, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: `30px repeat(${numResources}, 1fr)`, gap: '0.22rem', alignItems: 'center' }}>
                  <span className="font-mono" style={{ fontSize: '0.66rem', color: '#93c5fd', fontWeight: 700 }}>P{i}</span>
                  {row.map((val, j) => (
                    <input
                      key={j}
                      type="number"
                      min={0}
                      value={val}
                      onChange={(e) => updateCell(setAllocDraft, i, j, e.target.value)}
                      className="cyber-input"
                      style={{ padding: '0.2rem' }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Max Matrix Editor */}
          <div>
            <div className="font-display" style={{ fontSize: '0.62rem', color: '#c084fc', marginBottom: '0.22rem' }}>
              MAXIMUM MATRIX
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem' }}>
              {maxDraft.map((row, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: `30px repeat(${numResources}, 1fr)`, gap: '0.22rem', alignItems: 'center' }}>
                  <span className="font-mono" style={{ fontSize: '0.66rem', color: '#d8b4fe', fontWeight: 700 }}>P{i}</span>
                  {row.map((val, j) => (
                    <input
                      key={j}
                      type="number"
                      min={0}
                      value={val}
                      onChange={(e) => updateCell(setMaxDraft, i, j, e.target.value)}
                      className="cyber-input"
                      style={{ padding: '0.2rem' }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {errors.length > 0 && (
            <div
              className="font-mono"
              style={{
                fontSize: '0.66rem',
                color: '#fecaca',
                background: 'rgba(239,68,68,0.16)',
                border: '1px solid rgba(248,113,113,0.4)',
                borderRadius: '4px',
                padding: '0.4rem',
              }}
            >
              {errors.join(' ')}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button type="button" onClick={handleApply} className="cyber-btn cyber-btn-primary" style={{ flex: 1, padding: '0.5rem' }}>
              APPLY &amp; EVALUATE
            </button>
            <button type="button" onClick={resetToInitialState} className="cyber-btn-ghost" title="Reset Scenario">
              <RotateCcw size={13} />
            </button>
          </div>

          {/* Quick suggested request tests for default scenario */}
          {activeScenario?.suggestedRequests && (
            <div style={{ borderTop: '1px solid rgba(56,189,248,0.18)', paddingTop: '0.45rem' }}>
              <div className="font-display" style={{ fontSize: '0.6rem', color: '#fde68a', marginBottom: '0.28rem' }}>
                QUICK ESA REQUEST TESTS
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                {activeScenario.suggestedRequests.map((sr, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => submitCustomRequest(sr.processIndex, sr.request)}
                    className="cyber-btn-ghost"
                    style={{ fontSize: '0.68rem', textAlign: 'left', padding: '0.3rem 0.48rem' }}
                  >
                    {sr.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
