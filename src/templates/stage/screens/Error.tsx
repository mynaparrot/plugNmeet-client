import React from 'react';

import { Logo } from '../../sdk';
import '../style.css';

const Error = ({ title, text }: { title: string; text: string }) => (
  <div className="stage-gate stage-gate-solo">
    <div className="stage-gate-brand stage-gate-brand-corner">
      <Logo />
    </div>
    <div className="stage-gate-message stage-gate-message-error" role="alert">
      <span className="stage-gate-alert-badge" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stage-gate-alert-icon"
        >
          <path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
      </span>
      <h1 className="stage-gate-message-title">{title}</h1>
      <p className="stage-gate-message-text">{text}</p>
    </div>
  </div>
);

export default Error;
