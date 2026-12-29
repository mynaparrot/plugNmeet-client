import React from 'react';
import type { ReactNode } from 'react';

import { Logo } from '../../sdk';
import '../style.css';

interface StageGateProps {
  kicker: ReactNode;
  title: string;
  description?: string;
  panel: ReactNode;
  children: ReactNode;
}

const StageGate = ({ kicker, title, description, panel, children }: StageGateProps) => (
  <div className="stage-gate" role="dialog" aria-modal="true" aria-labelledby="stage-gate-title">
    <div className="stage-gate-shell">
      <div className="stage-gate-poster">
        <div className="stage-gate-brand">
          <Logo />
        </div>
        <div className="stage-gate-kicker">{kicker}</div>
        <h1 id="stage-gate-title" className="stage-gate-title">
          {title}
        </h1>
        {description ? <p className="stage-gate-lede">{description}</p> : null}
      </div>
      <div className="stage-gate-card">
        <div className="stage-gate-device">{panel}</div>
        <div className="stage-gate-body">{children}</div>
      </div>
    </div>
  </div>
);

export default StageGate;
