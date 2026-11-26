import { Link } from 'react-router-dom';
import Logo from './Logo';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="cp-footer">
      <div className="cp-container cp-footer-inner">
        <div className="cp-footer-brand">
          <Logo size={26} />
          <p className="cp-footer-tagline">
            AI-assisted civic triage helping residents route street-level issues
            to the right municipal authority.
          </p>
        </div>

        <nav className="cp-footer-links" aria-label="Footer Navigation">
          <Link to="/map" className="cp-footer-link">
            Community Map
          </Link>
          <Link to="/about" className="cp-footer-link">
            About
          </Link>
          <Link to="/contact" className="cp-footer-link">
            Contact
          </Link>
          <Link to="/privacy" className="cp-footer-link">
            Privacy Policy
          </Link>
        </nav>
      </div>

      <div className="cp-container cp-footer-bottom">
        <span>© {CURRENT_YEAR} CivicPilot. All rights reserved.</span>
        <span>Human-in-the-loop municipal reporting</span>
      </div>
    </footer>
  );
}
