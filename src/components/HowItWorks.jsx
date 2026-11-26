import { Link } from 'react-router-dom';
import { ArrowRight, Building2, CheckCircle2, Layers, Mail } from 'lucide-react';

const STEPS = [
  {
    number: '01',
    title: 'Capture',
    description:
      'Upload a street photo and add a line of location context. No multi-page municipal forms.',
  },
  {
    number: '02',
    title: 'Triage & Match',
    description:
      'CivicPilot reviews the scene, assesses severity, and identifies the responsible city division.',
  },
  {
    number: '03',
    title: 'Review & Approve',
    description:
      'Edit the formatted complaint document and explicitly confirm before anything is queued.',
  },
];

export default function HowItWorks({ onStartReport }) {
  return (
    <section id="about" className="cp-how-section">
      <div className="cp-container">
        <div className="cp-section-header">
          <div className="cp-section-kicker">How CivicPilot works</div>
          <h2 className="cp-section-title">
            Built to turn street observation into clear municipal action.
          </h2>
        </div>

        <div className="cp-steps-rail">
          {STEPS.map((step, idx) => (
            <div key={step.number} className={`cp-step-cell cp-stagger-${idx + 1}`}>
              <span className="cp-step-index">{step.number}</span>
              <h3 className="cp-step-title">{step.title}</h3>
              <p className="cp-step-desc">{step.description}</p>
            </div>
          ))}
        </div>

        <div className="cp-feature-grid">
          <article className="cp-feature-panel cp-feature-panel-wide">
            <div>
              <span className="cp-feature-label">Authority Routing</span>
              <h3 className="cp-feature-title">
                Every photo resolves to a specific division and ready-to-edit complaint.
              </h3>
              <p className="cp-feature-desc">
                Instead of guessing 311 categories, CivicPilot pairs visual evidence
                with your location to match the right operating unit and draft a concise letter.
              </p>
            </div>

            <div className="cp-preview-sheet" aria-hidden="true">
              <div className="cp-preview-row">
                <span className="cp-preview-key">
                  <Building2 size={13} strokeWidth={2} />
                  <span>Division</span>
                </span>
                <span className="cp-preview-val">Street &amp; Bridge Operations</span>
              </div>
              <div className="cp-preview-row">
                <span className="cp-preview-key">
                  <Mail size={13} strokeWidth={2} />
                  <span>Subject</span>
                </span>
                <span className="cp-preview-val">
                  Crosswalk pothole hazard — Oakridge &amp; 4th
                </span>
              </div>
              <div className="cp-preview-row">
                <span className="cp-preview-key">
                  <CheckCircle2 size={13} strokeWidth={2} />
                  <span>Status</span>
                </span>
                <span>
                  <span className="cp-pill cp-pill-success">Draft approved · Queued</span>
                </span>
              </div>
            </div>
          </article>

          <article className="cp-feature-panel">
            <div>
              <span className="cp-feature-label">Deduplication</span>
              <h3 className="cp-feature-title">
                Cluster duplicate reports into one priority signal.
              </h3>
              <p className="cp-feature-desc">
                Multiple residents photographing the same hazard strengthen one mapped
                issue instead of fragmenting city inboxes.
              </p>
            </div>

            <div className="cp-preview-sheet" aria-hidden="true">
              <div className="cp-cluster-demo">
                <span className="cp-pill cp-pill-neutral cp-mono">×7 reports</span>
                <span style={{ color: 'var(--cp-text-tertiary)' }}>→</span>
                <span className="cp-pill cp-pill-accent">
                  <Layers size={12} strokeWidth={2} />
                  <span>1 active cluster</span>
                </span>
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--cp-text-secondary)' }}>
                Oakridge Ave &amp; 4th St · 96% overlap
              </span>
            </div>
          </article>
        </div>

        <div className="cp-closing-banner">
          <div>
            <h2>See what neighbours are reporting right now.</h2>
            <p>
              Filter active city issues by category, inspect clustered duplicate
              reports, or upload a new photo in seconds.
            </p>
          </div>
          <div className="cp-closing-actions">
            <button
              type="button"
              className="cp-btn cp-btn-surface-on-dark"
              onClick={onStartReport}
            >
              <span>Report an Issue</span>
              <ArrowRight size={15} strokeWidth={2} />
            </button>
            <Link to="/map" className="cp-link-on-dark">
              <span>Explore Community Map</span>
              <ArrowRight size={14} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
