import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import Logo from './Logo';

const NAV_LINKS = [
  { label: 'Home', to: '/', end: true },
  { label: 'Community Map', to: '/map' },
  { label: 'About', to: '/about' },
];

export default function Navbar({ onGetStarted }) {
  const [openPath, setOpenPath] = useState(null);
  const { pathname } = useLocation();
  const mobileOpen = openPath === pathname;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpenPath(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="cp-navbar">
      <div className="cp-container cp-navbar-inner">
        <Logo />

        <nav className="cp-nav-links" aria-label="Primary Navigation">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.label}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `cp-nav-link ${isActive ? 'is-active' : ''}`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="cp-nav-actions">
          <button
            type="button"
            className="cp-btn cp-btn-primary cp-nav-cta"
            onClick={onGetStarted}
          >
            <span>Report Issue</span>
            <ArrowRight size={14} strokeWidth={2} />
          </button>

          <button
            type="button"
            className="cp-mobile-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setOpenPath((prev) => (prev === pathname ? null : pathname))}
          >
            {mobileOpen ? (
              <X size={18} strokeWidth={1.9} />
            ) : (
              <Menu size={18} strokeWidth={1.9} />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="cp-mobile-menu cp-anim-slide-down">
          <div className="cp-container cp-mobile-menu-inner">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `cp-mobile-link ${isActive ? 'is-active' : ''}`
                }
                onClick={() => setOpenPath(null)}
              >
                {link.label}
              </NavLink>
            ))}
            <button
              type="button"
              className="cp-btn cp-btn-primary cp-mobile-cta"
              onClick={() => {
                setOpenPath(null);
                onGetStarted();
              }}
            >
              <span>Report Issue</span>
              <ArrowRight size={15} strokeWidth={2} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
