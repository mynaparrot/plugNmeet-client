import React from 'react';

import { Logo } from '../../sdk';
import '../style.css';

const Error = ({ title, text }: { title: string; text: string }) => (
  <div className="wb-screen wb-error">
    <div className="wb-screen-brand">
      <Logo />
    </div>
    <div className="wb-error-body" role="alert">
      <div className="wb-error-glyph" aria-hidden="true">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="wb-error-icon"
        >
          <rect x="4" y="6" width="24" height="17" rx="4" />
          <path d="M12 27h8M16 23v4" />
          <path d="M7 3.5 25 28.5" />
        </svg>
      </div>
      <div className="wb-error-copy">
        <h1 className="wb-error-title">{title}</h1>
        {text ? <p className="wb-error-text">{text}</p> : null}
      </div>
    </div>
  </div>
);

export default Error;
