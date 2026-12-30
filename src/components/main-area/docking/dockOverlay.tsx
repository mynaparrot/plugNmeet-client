import React from 'react';
import { createPortal } from 'react-dom';

import { getDockZoneStyle, type DockKind, type DockRect, type StageDock } from './dockPositions';

const PREVIEW_OFFSET_PX = 16;
const PREVIEW_EDGE_PADDING_PX = 8;
const PREVIEW_WIDTH_ESTIMATE_PX = 220;
const PREVIEW_HEIGHT_ESTIMATE_PX = 64;

interface DockOverlayProps {
  kind: DockKind;
  label: string;
  rect: DockRect;
  zone: StageDock | null;
  pointerX: number;
  pointerY: number;
}

const getPreviewTransform = (pointerX: number, pointerY: number) => {
  const x = Math.max(
    PREVIEW_EDGE_PADDING_PX,
    Math.min(
      pointerX + PREVIEW_OFFSET_PX,
      window.innerWidth - PREVIEW_WIDTH_ESTIMATE_PX - PREVIEW_EDGE_PADDING_PX,
    ),
  );
  const y = Math.max(
    PREVIEW_EDGE_PADDING_PX,
    Math.min(
      pointerY + PREVIEW_OFFSET_PX,
      window.innerHeight - PREVIEW_HEIGHT_ESTIMATE_PX - PREVIEW_EDGE_PADDING_PX,
    ),
  );
  return `translate3d(${x}px, ${y}px, 0)`;
};

const zoneLabel = (zone: StageDock) => zone.charAt(0).toUpperCase() + zone.slice(1);

const DockOverlay = ({ kind, label, rect, zone, pointerX, pointerY }: DockOverlayProps) => {
  const zones: StageDock[] =
    kind === 'sidePanel' ? ['left', 'right'] : ['left', 'right', 'top', 'bottom'];

  return createPortal(
    <div
      className="pointer-events-none fixed z-[99999]"
      style={{
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-Gray-950/15 dark:bg-black/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-3 flex justify-center"
      >
        <span className="rounded-full border border-white/20 bg-Gray-950/85 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-sm">
          Drag to a highlighted edge · Esc to cancel
        </span>
      </div>
      {zones.map((candidate) => {
        const style = getDockZoneStyle(kind, candidate);
        if (!style) {
          return null;
        }
        const active = zone === candidate;
        return (
          <div
            key={candidate}
            style={style}
            aria-hidden="true"
            className={`pointer-events-none absolute flex items-center justify-center rounded-xl border-2 border-dashed text-[11px] font-semibold uppercase tracking-wide transition-all duration-150 ease-out motion-reduce:transition-none ${
              active
                ? 'scale-[1.02] border-Blue bg-Blue/25 text-white shadow-xl shadow-Blue/30'
                : 'scale-100 border-white/70 bg-white/10 text-white/90'
            }`}
          >
            {zoneLabel(candidate)}
          </div>
        );
      })}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[100000] select-none"
        style={{
          transform: getPreviewTransform(pointerX, pointerY),
        }}
      >
        <div className="flex items-center gap-2.5 rounded-xl border border-white/30 bg-Gray-950/95 px-3 py-2 text-white shadow-2xl ring-1 ring-black/20">
          {kind === 'sidePanel' ? (
            <span className="flex h-9 w-6 flex-col gap-1 rounded-md border border-white/30 bg-white/10 p-1">
              <span className="h-1.5 rounded-sm bg-white/50" />
              <span className="flex-1 rounded-sm bg-Blue/70" />
            </span>
          ) : (
            <span className="flex h-7 items-center gap-1 rounded-md border border-white/30 bg-white/10 p-1">
              <span className="h-full w-4 rounded-sm bg-Blue/70" />
              <span className="h-full w-4 rounded-sm bg-white/40" />
              <span className="h-full w-4 rounded-sm bg-white/30" />
            </span>
          )}
          <span className="whitespace-nowrap text-xs font-semibold">{label}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default DockOverlay;
