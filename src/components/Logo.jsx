import { Link } from 'react-router-dom';

export default function Logo({ size = 30 }) {
  return (
    <Link to="/" className="cp-logo" aria-label="CivicPilot Home">
      <span className="cp-logo-mark" aria-hidden="true">
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="32" height="32" rx="8" fill="#13252A" />
          <path
            d="M8.5 16C8.5 11.8579 11.8579 8.5 16 8.5C18.78 8.5 21.206 10.012 22.5 12.26"
            stroke="#2D827D"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M16 10.5C13.3766 10.5 11.25 12.6266 11.25 15.25C11.25 18.8125 16 23.25 16 23.25C16 23.25 20.75 18.8125 20.75 15.25C20.75 12.6266 18.6234 10.5 16 10.5Z"
            stroke="#FFFFFF"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="15.25" r="2" fill="#0F625E" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
      </span>
      <span className="cp-logo-text">
        Civic<span className="cp-logo-accent">Pilot</span>
      </span>
    </Link>
  );
}
