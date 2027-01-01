import React, { useCallback, useEffect, useRef, useState } from 'react';

import { refreshWhiteboard } from '../sdk';
import { useAppSelector } from '../sdk/unstable';
import EngagementPanel from './EngagementPanel';
import Header from './Header';
import Stage from './Stage';
import './style.css';

const Room = () => {
  const isRecorder = useAppSelector((state) => !!state.session?.currentUser?.isRecorder);
  const [expanded, setExpanded] = useState(false);
  const previousExpandedRef = useRef(expanded);

  const toggleExpanded = useCallback(() => setExpanded((value) => !value), []);

  useEffect(() => {
    if (previousExpandedRef.current === expanded) {
      return;
    }
    previousExpandedRef.current = expanded;
    const frame = requestAnimationFrame(() => refreshWhiteboard());
    return () => cancelAnimationFrame(frame);
  }, [expanded]);

  useEffect(() => {
    if (!expanded) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  return (
    <main
      className={`plugNmeet-app wb-app overflow-hidden h-full flex flex-col${expanded ? ' wb-expanded' : ''}`}
      aria-label="Main content"
    >
      {!isRecorder && <Header />}
      <Stage expanded={expanded} onToggleExpanded={toggleExpanded}>
        {!isRecorder && <EngagementPanel />}
      </Stage>
    </main>
  );
};

export default Room;
