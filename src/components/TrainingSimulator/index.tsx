import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Play,
  AlertTriangle,
} from 'lucide-react';
import { TRAINING_TOPICS, TrainingTopic } from '../../data/missions';
import { useGameStore } from '../../game/store';
import { XP_VALUES } from '../../game/ScoreManager';
import { audioEngine } from '../../game/audioEngine';

const TopicVisual: React.FC<{ topic: TrainingTopic }> = ({ topic }) => {
  const [simAlloc, setSimAlloc] = useState([0, 1, 0]);
  const [simMax, setSimMax] = useState([7, 5, 3]);
  const simNeed = simMax.map((m, i) => Math.max(0, m - simAlloc[i]));

  if (topic.visualType === 'NEED' || topic.visualType === 'ALLOCATION' || topic.visualType === 'MAX') {
    const names = ['CPU', 'RAM', 'BW'];
    return (
      <div style={{ background: 'rgba(2,10,26,0.8)', border: '1px solid rgba(56,189,248,0.28)', borderRadius: '8px', padding: '0.9rem' }}>
        <div className="font-display" style={{ fontSize: '0.66rem', color: '#7dd3fc', marginBottom: '0.6rem' }}>
          INTERACTIVE NEED CALCULATOR (P0)
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.6rem' }}>
          {names.map((n, i) => (
            <div key={n} style={{ background: 'rgba(10,24,48,0.8)', borderRadius: '6px', padding: '0.55rem', textAlign: 'center' }}>
              <div className="font-display" style={{ fontSize: '0.68rem', color: '#38bdf8', marginBottom: '0.35rem' }}>{n}</div>
              <label style={{ display: 'block', fontSize: '0.62rem', color: '#d8b4fe' }}>
                Max
                <input
                  type="number"
                  min={simAlloc[i]}
                  max={15}
                  value={simMax[i]}
                  onChange={(e) => {
                    const v = Math.max(simAlloc[i], parseInt(e.target.value || '0', 10) || 0);
                    setSimMax((p) => p.map((x, idx) => (idx === i ? v : x)));
                  }}
                  className="cyber-input"
                  style={{ width: '100%', marginTop: 2 }}
                />
              </label>
              <label style={{ display: 'block', fontSize: '0.62rem', color: '#93c5fd', marginTop: '0.35rem' }}>
                Alloc
                <input
                  type="number"
                  min={0}
                  max={simMax[i]}
                  value={simAlloc[i]}
                  onChange={(e) => {
                    const v = Math.min(simMax[i], Math.max(0, parseInt(e.target.value || '0', 10) || 0));
                    setSimAlloc((p) => p.map((x, idx) => (idx === i ? v : x)));
                  }}
                  className="cyber-input"
                  style={{ width: '100%', marginTop: 2 }}
                />
              </label>
              <div className="font-mono" style={{ marginTop: '0.45rem', fontSize: '0.78rem', color: '#fde68a', fontWeight: 700 }}>
                Need = {simNeed[i]}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (topic.visualType === 'DEADLOCK') {
    return (
      <div style={{ background: 'rgba(30, 8, 18, 0.72)', border: '1px solid rgba(248,113,113,0.4)', borderRadius: '8px', padding: '0.9rem', display: 'flex', justifyContent: 'center' }}>
        <svg viewBox="0 0 380 150" style={{ width: '100%', maxWidth: 380 }}>
          <defs>
            <marker id="arrowRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#f87171" />
            </marker>
          </defs>
          <rect x="20" y="45" width="90" height="58" rx="8" fill="#1f1235" stroke="#3b82f6" strokeWidth="2" />
          <text x="65" y="72" textAnchor="middle" fill="#e0f2fe" fontFamily="Orbitron" fontSize="11" fontWeight="700">P0</text>
          <text x="65" y="90" textAnchor="middle" fill="#93c5fd" fontFamily="JetBrains Mono" fontSize="8">Holds CPU</text>

          <rect x="270" y="45" width="90" height="58" rx="8" fill="#1f1235" stroke="#ef4444" strokeWidth="2" />
          <text x="315" y="72" textAnchor="middle" fill="#e0f2fe" fontFamily="Orbitron" fontSize="11" fontWeight="700">P2</text>
          <text x="315" y="90" textAnchor="middle" fill="#fca5a5" fontFamily="JetBrains Mono" fontSize="8">Holds RAM</text>

          <path d="M 114 58 Q 190 12 266 58" fill="none" stroke="#f87171" strokeWidth="2.2" markerEnd="url(#arrowRed)" />
          <text x="190" y="25" textAnchor="middle" fill="#fca5a5" fontFamily="JetBrains Mono" fontSize="9">waits for RAM</text>

          <path d="M 266 90 Q 190 138 114 90" fill="none" stroke="#f87171" strokeWidth="2.2" markerEnd="url(#arrowRed)" />
          <text x="190" y="132" textAnchor="middle" fill="#fca5a5" fontFamily="JetBrains Mono" fontSize="9">waits for CPU</text>
        </svg>
      </div>
    );
  }

  if (topic.visualType === 'SAFE_SEQUENCE' || topic.visualType === 'SAFE_STATE') {
    const seq = ['P1', 'P3', 'P4', 'P0', 'P2'];
    const works = ['[5,3,2]', '[7,4,3]', '[7,4,5]', '[7,5,5]', '[10,5,7]'];
    return (
      <div style={{ background: 'rgba(4,28,28,0.68)', border: '1px solid rgba(52,211,153,0.4)', borderRadius: '8px', padding: '0.9rem' }}>
        <div className="font-display" style={{ fontSize: '0.64rem', color: '#6ee7b7', marginBottom: '0.55rem' }}>
          WORK VECTOR EXPANSION ALONG SAFE SEQUENCE
        </div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'center' }}>
          {seq.map((p, i) => (
            <React.Fragment key={p}>
              <div style={{ background: 'rgba(16,185,129,0.18)', border: '1px solid #34d399', borderRadius: '6px', padding: '0.4rem 0.55rem', textAlign: 'center' }}>
                <div className="font-display" style={{ fontSize: '0.78rem', fontWeight: 800, color: '#fff' }}>{p}</div>
                <div className="font-mono" style={{ fontSize: '0.62rem', color: '#a7f3d0' }}>Work→{works[i]}</div>
              </div>
              {i < seq.length - 1 && <span style={{ color: '#34d399', fontWeight: 700 }}>→</span>}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }

  if (topic.visualType === 'UNSAFE_STATE') {
    return (
      <div style={{ background: 'rgba(38,16,10,0.65)', border: '1px solid rgba(251,191,36,0.42)', borderRadius: '8px', padding: '0.9rem', display: 'flex', justifyContent: 'center' }}>
        <svg viewBox="0 0 380 145" style={{ width: '100%', maxWidth: 380 }}>
          <rect x="12" y="18" width="160" height="108" rx="10" fill="rgba(16,185,129,0.14)" stroke="#34d399" strokeWidth="2" />
          <text x="92" y="54" textAnchor="middle" fill="#6ee7b7" fontFamily="Orbitron" fontSize="12" fontWeight="700">SAFE STATE</text>
          <text x="92" y="76" textAnchor="middle" fill="#d1fae5" fontFamily="Rajdhani" fontSize="12">Guaranteed path</text>
          <text x="92" y="94" textAnchor="middle" fill="#d1fae5" fontFamily="Rajdhani" fontSize="12">NO deadlock possible</text>

          <rect x="200" y="18" width="168" height="108" rx="10" fill="rgba(245,158,11,0.12)" stroke="#fbbf24" strokeWidth="2" />
          <text x="284" y="42" textAnchor="middle" fill="#fde68a" fontFamily="Orbitron" fontSize="11" fontWeight="700">UNSAFE STATE</text>
          <text x="284" y="59" textAnchor="middle" fill="#fef3c7" fontFamily="Rajdhani" fontSize="10.5">Avoidance guarantee lost</text>
          <ellipse cx="284" cy="92" rx="64" ry="26" fill="rgba(239,68,68,0.28)" stroke="#f87171" strokeWidth="2" />
          <text x="284" y="96" textAnchor="middle" fill="#fecaca" fontFamily="Orbitron" fontSize="10" fontWeight="700">DEADLOCK</text>
        </svg>
      </div>
    );
  }

  return (
    <div style={{ background: 'rgba(6, 20, 44, 0.72)', border: '1px solid rgba(56,189,248,0.26)', borderRadius: '8px', padding: '0.85rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '0.5rem' }}>
      {[
        { id: 'P0', name: 'AUTH', c: '#60a5fa' },
        { id: 'P1', name: 'DB-CORE', c: '#22d3ee' },
        { id: 'P2', name: 'FIREWALL', c: '#f87171' },
        { id: 'P3', name: 'NET-MON', c: '#c084fc' },
        { id: 'P4', name: 'BACKUP', c: '#34d399' },
      ].map((n) => (
        <div
          key={n.id}
          style={{
            border: `1px solid ${n.c}`,
            background: `${n.c}1a`,
            borderRadius: '6px',
            padding: '0.55rem',
            textAlign: 'center',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#fff' }}>
            {n.id}
          </div>
          <div className="font-mono" style={{ fontSize: '0.62rem', color: n.c }}>
            {n.name}
          </div>
        </div>
      ))}
    </div>
  );
};

export const TrainingSimulator: React.FC = () => {
  const [topicIdx, setTopicIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const addXp = useGameStore((s) => s.addXp);
  const pushToast = useGameStore((s) => s.pushToast);
  const enterMode = useGameStore((s) => s.enterMode);

  const topic = TRAINING_TOPICS[topicIdx];
  const chosen = answers[topic.id];
  const answeredCorrect = chosen === topic.quickCheck.correctIndex;

  const handleAnswer = (optIdx: number) => {
    const alreadyCorrect = answers[topic.id] === topic.quickCheck.correctIndex;
    setAnswers((prev) => ({ ...prev, [topic.id]: optIdx }));
    if (optIdx === topic.quickCheck.correctIndex) {
      audioEngine.playSafeConfirm();
      if (!alreadyCorrect) {
        addXp(XP_VALUES.TRAINING_CHECK);
        pushToast('SUCCESS', 'Concept Mastered! +50 XP', topic.title);
      }
    } else {
      audioEngine.playWarning();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: '62px 14px 14px 14px',
        zIndex: 28,
        display: 'grid',
        gridTemplateColumns: 'minmax(220px, 270px) 1fr',
        gap: '0.85rem',
        pointerEvents: 'auto',
      }}
    >
      {/* Left Topic Curriculum List */}
      <div
        className="hud-panel-solid"
        style={{
          borderRadius: '8px',
          padding: '0.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
          overflowY: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.3rem' }}>
          <GraduationCap size={16} color="#22d3ee" />
          <span className="font-display" style={{ fontSize: '0.76rem', fontWeight: 700, color: '#f0f9ff' }}>
            TRAINING MODULES
          </span>
        </div>
        {TRAINING_TOPICS.map((t, idx) => {
          const mastered = answers[t.id] === t.quickCheck.correctIndex;
          const active = idx === topicIdx;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setTopicIdx(idx);
              }}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                padding: '0.46rem 0.6rem',
                borderRadius: '5px',
                border: `1px solid ${active ? '#22d3ee' : mastered ? 'rgba(52,211,153,0.4)' : 'rgba(56,189,248,0.16)'}`,
                background: active
                  ? 'rgba(14,165,233,0.22)'
                  : mastered
                    ? 'rgba(16,185,129,0.12)'
                    : 'rgba(6,16,36,0.58)',
                color: active ? '#fff' : '#cbd5e1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.4rem',
                fontSize: '0.8rem',
              }}
            >
              <span>
                <b className="font-mono" style={{ color: '#38bdf8', marginRight: 6 }}>
                  {String(t.number).padStart(2, '0')}
                </b>
                {t.title}
              </span>
              {mastered && <CheckCircle2 size={13} color="#34d399" />}
            </button>
          );
        })}
      </div>

      {/* Right Interactive Lesson Panel */}
      <motion.div
        key={topic.id}
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22 }}
        className="hud-panel-solid"
        style={{
          borderRadius: '8px',
          padding: '1.25rem 1.45rem',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.95rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <span className="badge" style={{ background: 'rgba(14,165,233,0.18)', border: '1px solid rgba(56,189,248,0.45)', color: '#7dd3fc' }}>
              MODULE {String(topic.number).padStart(2, '0')} · {topic.badge}
            </span>
            <h2 className="font-display glow-cyan" style={{ fontSize: '1.45rem', color: '#f0f9ff', marginTop: '0.35rem' }}>
              {topic.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => enterMode('CAMPAIGN', 1)}
            className="cyber-btn cyber-btn-primary"
            style={{ fontSize: '0.68rem', padding: '0.5rem 0.9rem' }}
          >
            <Play size={13} /> LAUNCH CAMPAIGN
          </button>
        </div>

        <p style={{ fontSize: '0.98rem', color: '#dbeafe', lineHeight: 1.55 }}>
          {topic.summary}
        </p>

        {topic.formula && (
          <div
            style={{
              background: 'rgba(2, 12, 30, 0.88)',
              border: '1px solid rgba(34, 211, 238, 0.45)',
              borderRadius: '7px',
              padding: '0.75rem 1rem',
              textAlign: 'center',
            }}
          >
            <div className="font-mono" style={{ fontSize: '1.02rem', fontWeight: 700, color: '#22d3ee' }}>
              {topic.formula}
            </div>
            {topic.formulaLegend && (
              <div style={{ fontSize: '0.78rem', color: '#93c5fd', marginTop: '0.25rem' }}>
                {topic.formulaLegend}
              </div>
            )}
          </div>
        )}

        <TopicVisual topic={topic} />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.45rem' }}>
          {topic.keyPoints.map((kp, i) => (
            <div
              key={i}
              style={{
                background: 'rgba(14,165,233,0.08)',
                borderLeft: '2px solid #38bdf8',
                padding: '0.45rem 0.65rem',
                fontSize: '0.84rem',
                color: '#cbd5e1',
              }}
            >
              {kp}
            </div>
          ))}
        </div>

        {/* Interactive Concept Quick Check */}
        <div
          style={{
            background: 'rgba(6, 20, 44, 0.8)',
            border: '1px solid rgba(168,85,247,0.4)',
            borderRadius: '8px',
            padding: '0.9rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div className="font-display" style={{ fontSize: '0.68rem', color: '#d8b4fe' }}>
            QUICK CHECK (+50 XP)
          </div>
          <div style={{ fontSize: '0.94rem', color: '#f0f9ff', fontWeight: 600 }}>
            {topic.quickCheck.question}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
            {topic.quickCheck.options.map((opt, idx) => {
              const isPicked = chosen === idx;
              const isRight = idx === topic.quickCheck.correctIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAnswer(idx)}
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    padding: '0.5rem 0.7rem',
                    borderRadius: '5px',
                    border: `1px solid ${
                      isPicked
                        ? isRight
                          ? '#34d399'
                          : '#f87171'
                        : 'rgba(56,189,248,0.24)'
                    }`,
                    background: isPicked
                      ? isRight
                        ? 'rgba(16,185,129,0.2)'
                        : 'rgba(239,68,68,0.2)'
                      : 'rgba(10,24,48,0.72)',
                    color: '#e2f1ff',
                    fontSize: '0.86rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  {isPicked && (isRight ? <CheckCircle2 size={14} color="#34d399" /> : <XCircle size={14} color="#f87171" />)}
                  {opt}
                </button>
              );
            })}
          </div>
          {chosen !== undefined && (
            <div
              style={{
                fontSize: '0.82rem',
                color: answeredCorrect ? '#a7f3d0' : '#fde68a',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                marginTop: '0.2rem',
              }}
            >
              {answeredCorrect ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              {topic.quickCheck.explanation}
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '0.4rem' }}>
          <button
            type="button"
            disabled={topicIdx === 0}
            onClick={() => setTopicIdx((i) => Math.max(0, i - 1))}
            className="cyber-btn-ghost"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
          >
            <ChevronLeft size={14} /> PREVIOUS
          </button>
          <button
            type="button"
            disabled={topicIdx === TRAINING_TOPICS.length - 1}
            onClick={() => setTopicIdx((i) => Math.min(TRAINING_TOPICS.length - 1, i + 1))}
            className="cyber-btn cyber-btn-primary"
            style={{ padding: '0.48rem 1rem' }}
          >
            NEXT MODULE <ChevronRight size={14} />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
