import React, {
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { MAIN_AREA_DIMENSIONS } from '../../../helpers/dimensions';
import DockOverlay from './dockOverlay';
import {
  getArrowDock,
  getDockZone,
  isSidePanelDock,
  isWebcamStripDock,
  type DockRect,
  type SidePanelDock,
  type StageDock,
  type WebcamStripDock,
} from './dockPositions';

interface DockGripBaseProps {
  className?: string;
}

type DockGripProps =
  | (DockGripBaseProps & {
      kind: 'sidePanel';
      dock: SidePanelDock;
      onDock: (dock: SidePanelDock) => void;
    })
  | (DockGripBaseProps & {
      kind: 'webcamStrip';
      dock: WebcamStripDock;
      onDock: (dock: WebcamStripDock) => void;
    });

interface DragState {
  rect: DockRect;
  zone: StageDock | null;
  pointerX: number;
  pointerY: number;
}

const DockGrip = (props: DockGripProps) => {
  const { kind, dock, className = '' } = props;
  const { t } = useTranslation();
  const label = t(kind === 'sidePanel' ? 'docking.move-side-panel' : 'docking.move-webcam-strip');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    rect: DockRect;
    zone: StageDock | null;
  } | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const isDragging = dragState !== null;

  const applyDock = (zone: StageDock | null) => {
    if (!zone) {
      return;
    }
    if (props.kind === 'sidePanel') {
      if (isSidePanelDock(zone)) {
        props.onDock(zone);
      }
    } else if (isWebcamStripDock(zone)) {
      props.onDock(zone);
    }
  };

  const clearDrag = useCallback(() => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragState(null);
    if (drag && buttonRef.current?.hasPointerCapture(drag.pointerId)) {
      buttonRef.current.releasePointerCapture(drag.pointerId);
    }
  }, []);

  useEffect(() => {
    if (!isDragging) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      clearDrag();
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.cursor = 'grabbing';
    document.body.style.userSelect = 'none';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDragging, clearDrag]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    if (window.innerWidth < MAIN_AREA_DIMENSIONS.breakpoints.pc) {
      return;
    }

    const main = document.getElementById('main-area');
    if (!main) {
      return;
    }

    const rect = main.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);

    const overlayRect = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
    dragRef.current = {
      pointerId: event.pointerId,
      rect: overlayRect,
      zone: null,
    };
    setDragState({
      rect: overlayRect,
      zone: null,
      pointerX: event.clientX,
      pointerY: event.clientY,
    });
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    const zone = getDockZone(kind, drag.rect, event.clientX, event.clientY);
    drag.zone = zone;
    setDragState({
      rect: drag.rect,
      zone,
      pointerX: event.clientX,
      pointerY: event.clientY,
    });
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    const zone = getDockZone(kind, drag.rect, event.clientX, event.clientY);
    clearDrag();
    applyDock(zone);
  };

  const handlePointerCancel = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    clearDrag();
  };

  const handleLostPointerCapture = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    clearDrag();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (dragRef.current) {
      return;
    }
    const nextDock = getArrowDock(kind, event.key);
    if (!nextDock) {
      return;
    }
    event.preventDefault();
    if (nextDock !== dock) {
      applyDock(nextDock);
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t('docking.grip-aria-label', {
          label,
          dock: t(`docking.dock.${dock}`),
        })}
        title={t('docking.grip-title')}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
        onKeyDown={handleKeyDown}
        className={`hidden lg:flex items-center justify-center w-6 h-6 rounded-full bg-Gray-950/50 dark:bg-Gray-50 text-white dark:text-Gray-900 shadow-md cursor-grab active:cursor-grabbing touch-none select-none outline-none focus-ring ${className}`}
      >
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="w-3.5 h-3.5">
          {[5, 11].flatMap((x) =>
            [4, 8, 12].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.25" />),
          )}
        </svg>
      </button>
      {dragState ? (
        <DockOverlay
          kind={kind}
          label={label}
          rect={dragState.rect}
          zone={dragState.zone}
          pointerX={dragState.pointerX}
          pointerY={dragState.pointerY}
        />
      ) : null}
    </>
  );
};

export default DockGrip;
