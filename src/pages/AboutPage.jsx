import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const PRINCIPLES = [
  {
    index: '01',
    title: 'Human review stays in the loop',
    description:
      'Gemini Vision proposes the category, priority, department contact, and email draft. Nothing is queued until you read it and hit OK.',
  },
  {
    index: '02',
    title: 'One signal per neighbourhood hazard',
    description:
      'Cities do not need twenty separate tickets for the same pothole. CivicPilot merges nearby reports into one weighted pin on the Community Map.',
  },
  {
    index: '03',
    title: 'Built for privacy by default',
    description:
      'Reports focus strictly on public infrastructure—street surfaces, lighting, drains, parks, and sanitation—without tracking resident profiles.',
  },
];

export default function AboutPage() {
  return (
    <section className="cp-editorial-page cp-anim-page">
      <div className="cp-container cp-editorial-container">
        <header className="cp-swiss-header">
          <div className="cp-swiss-label">About CivicPilot</div>
          <div>
            <h1 className="cp-editorial-title">
              Neighbourhood reporting designed like modern infrastructure software.
            </h1>
            <p className="cp-editorial-lead">
              Municipal 311 portals ask residents to guess department names and fill
              long forms. CivicPilot flips the workflow: start with a single photo,
              add brief context, and let multimodal AI structure the report for the
              right desk.
            </p>
          </div>
        </header>

        <div className="cp-swiss-divider" />

        <div className="cp-swiss-section">
          <div className="cp-swiss-label">Design Principles</div>
          <div className="cp-swiss-list">
            {PRINCIPLES.map((item) => (
              <article key={item.index} className="cp-swiss-row">
                <span className="cp-swiss-index">{item.index}</span>
                <div>
                  <h2 className="cp-swiss-row-title">{item.title}</h2>
                  <p className="cp-swiss-row-desc">{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="cp-surface cp-about-cta">
          <div>
            <h2 className="cp-about-cta-title">Try the triage workflow</h2>
            <p className="cp-about-cta-desc">
              Upload any street photo to see department routing and complaint
              drafting in action.
            </p>
          </div>
          <div className="cp-about-cta-actions">
            <Link to="/" className="cp-btn cp-btn-primary">
              <span>Report an Issue</span>
              <ArrowRight size={15} strokeWidth={2} />
            </Link>
            <Link to="/map" className="cp-btn cp-btn-secondary">
              Community Map
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
