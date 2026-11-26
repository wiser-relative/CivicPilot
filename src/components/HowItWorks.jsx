import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import streetSceneImg from '../assets/civic-street-scene.jpg';
import neighbourhoodMapImg from '../assets/civic-neighbourhood-map.jpg';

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

const SHOWCASE_CARDS = [
  {
    id: 'street',
    badge: 'Street & Infrastructure',
    badgeTone: 'teal',
    title: 'Spot an issue on any street',
    description:
      'Photograph potholes, broken streetlights, drainage blocks, or park hazards—no department guesswork required.',
    image: streetSceneImg,
    alt: 'Minimalist isometric illustration of a neighbourhood crosswalk, streetlight, and tree',
  },
  {
    id: 'map',
    badge: 'Live Neighbourhood View',
    badgeTone: 'amber',
    title: 'Track active repairs nearby',
    description:
      'See what neighbours have already reported around your block and follow municipal action in one place.',
    image: neighbourhoodMapImg,
    alt: 'Minimalist architectural city block map with teal and amber issue markers',
  },
];

export default function HowItWorks({ onStartReport }) {
  const showcaseRef = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = showcaseRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = showcaseRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const viewH = window.innerHeight || 800;
      const progress = (viewH - rect.top) / (viewH + rect.height);
      const clamped = Math.max(0, Math.min(1, progress));
      // Subtle -12px to +12px scroll drift for the illustration layers
      const shift = ((clamped - 0.5) * 24).toFixed(2);
      el.style.setProperty('--cp-scroll-shift', `${shift}px`);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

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

        {/* Scroll-Animated Theme Illustrations */}
        <div
          ref={showcaseRef}
          className={`cp-visual-showcase ${inView ? 'is-in-view' : ''}`}
        >
          {SHOWCASE_CARDS.map((card, idx) => (
            <article
              key={card.id}
              className={`cp-visual-card cp-visual-card-${idx + 1}`}
            >
              <div className="cp-visual-media-wrap">
                <img
                  src={card.image}
                  alt={card.alt}
                  className="cp-visual-img"
                  loading="lazy"
                />
                <div className="cp-visual-vignette" aria-hidden="true" />
                <div className={`cp-visual-pill is-${card.badgeTone}`}>
                  <span className="cp-visual-pill-dot" aria-hidden="true" />
                  <span>{card.badge}</span>
                </div>
              </div>

              <div className="cp-visual-caption">
                <h3 className="cp-visual-title">{card.title}</h3>
                <p className="cp-visual-desc">{card.description}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="cp-closing-banner">
          <div>
            <h2>See what neighbours are reporting right now.</h2>
            <p>
              Filter active city issues by category, inspect grouped neighbour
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
