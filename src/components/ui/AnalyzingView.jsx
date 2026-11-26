import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

const PHASES = [
  { label: 'Preparing photo evidence', detail: 'Optimizing clarity' },
  { label: 'Inspecting street scene', detail: 'Visual assessment' },
  { label: 'Matching municipal division', detail: 'Authority routing' },
  { label: 'Drafting complaint document', detail: 'Structured format' },
];

export default function AnalyzingView({ previewUrl, fileName }) {
  const [activePhase, setActivePhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setActivePhase(1), 450),
      setTimeout(() => setActivePhase(2), 1650),
      setTimeout(() => setActivePhase(3), 2900),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const progressScale = (activePhase + 1) / PHASES.length;

  return (
    <div
      className="cp-surface cp-analyzing-shell cp-anim-stage"
      role="status"
      aria-live="polite"
    >
      <div className="cp-analyzing-top">
        <div className="cp-analyzing-thumb-wrap">
          {previewUrl && (
            <img
              src={previewUrl}
              alt={fileName || 'Photo under analysis'}
              className="cp-analyzing-thumb"
            />
          )}
        </div>

        <div className="cp-analyzing-heading">
          <div className="cp-analyzing-status-pill">
            <Loader2 size={14} strokeWidth={2} className="cp-spin" />
            <span>Preparing report</span>
          </div>
          <h2 className="cp-analyzing-title">Inspecting photo and context</h2>
          <p className="cp-analyzing-sub">
            Identifying the issue, matching the right city division, and preparing your draft.
          </p>
        </div>
      </div>

      <div className="cp-progress-track" aria-hidden="true">
        <div
          className="cp-progress-fill"
          style={{ transform: `scaleX(${progressScale})` }}
        />
        <div className="cp-progress-shimmer" />
      </div>

      <div className="cp-analyzing-phases">
        {PHASES.map((phase, idx) => {
          const isDone = idx < activePhase;
          const isActive = idx === activePhase;
          return (
            <div
              key={phase.label}
              className={`cp-phase-row ${
                isDone ? 'is-done' : isActive ? 'is-active' : ''
              }`}
            >
              <span className="cp-phase-left">
                {isDone ? (
                  <Check size={14} strokeWidth={2.2} />
                ) : (
                  <span className="cp-phase-dot" aria-hidden="true" />
                )}
                <span>{phase.label}</span>
              </span>
              <span className="cp-mono" style={{ fontSize: '0.75rem' }}>
                {phase.detail}
              </span>
            </div>
          );
        })}
      </div>

      <div className="cp-skeleton-preview" aria-hidden="true">
        <div className="cp-skeleton-line" style={{ width: '42%' }} />
        <div className="cp-skeleton-line" style={{ width: '88%' }} />
        <div className="cp-skeleton-line" style={{ width: '74%' }} />
      </div>
    </div>
  );
}
