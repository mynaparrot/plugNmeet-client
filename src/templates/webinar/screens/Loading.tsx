import React from 'react';

import { Logo } from '../../sdk';
import '../style.css';

const BARS = [0, 1, 2, 3, 4, 5];

const Loading = ({ message }: { message: string }) => (
  <div className="wb-screen wb-boot" role="status" aria-live="polite" aria-busy="true">
    <div className="wb-screen-brand">
      <Logo />
    </div>
    <div className="wb-boot-body">
      <div className="wb-boot-signal" aria-hidden="true">
        <div className="wb-boot-bars">
          {BARS.map((bar) => (
            <span
              key={bar}
              className={`wb-boot-bar wb-boot-bar-${bar} animate-pulse`}
              style={{ animationDelay: `${bar * 120}ms` }}
            />
          ))}
        </div>
        <span className="wb-boot-track" />
      </div>
      <p className="wb-boot-message">{message || 'loading...'}</p>
    </div>
  </div>
);

export default Loading;
