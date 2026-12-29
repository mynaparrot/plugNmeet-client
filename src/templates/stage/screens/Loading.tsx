import React from 'react';

import { Logo } from '../../sdk';
import '../style.css';

const Spinner = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="stage-gate-spinner animate-spin"
  >
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="#7aa2ff" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const Loading = ({ message }: { message: string }) => (
  <div className="stage-gate stage-gate-solo" role="status" aria-live="polite" aria-busy="true">
    <div className="stage-gate-brand stage-gate-brand-corner">
      <Logo />
    </div>
    <div className="stage-gate-message">
      <div className="stage-gate-loading-row">
        <Spinner />
        <p className="stage-gate-loading-text">{message || 'loading...'}</p>
      </div>
    </div>
  </div>
);

export default Loading;
