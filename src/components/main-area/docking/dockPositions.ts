import type { CSSProperties } from 'react';

export type SidePanelDock = 'left' | 'right';
export type WebcamStripDock = SidePanelDock | 'top' | 'bottom';
export type StageDock = SidePanelDock | WebcamStripDock;
export type DockKind = 'sidePanel' | 'webcamStrip';

export interface DockRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const SIDE_PANEL_ZONE = 0.3;
const WEBCAM_SIDE_ZONE = 0.22;
const WEBCAM_HORIZONTAL_ZONE = 0.28;

export const isSidePanelDock = (value: unknown): value is SidePanelDock =>
  value === 'left' || value === 'right';

export const isWebcamStripDock = (value: unknown): value is WebcamStripDock =>
  isSidePanelDock(value) || value === 'top' || value === 'bottom';

export const isHorizontalWebcamDock = (dock: WebcamStripDock): dock is 'top' | 'bottom' =>
  dock === 'top' || dock === 'bottom';

export const isDocumentRTL = () => document.documentElement.dir === 'rtl';

export const getDefaultDock = (rtl = isDocumentRTL()): SidePanelDock => (rtl ? 'left' : 'right');

export const getDockZone = (
  kind: DockKind,
  rect: DockRect,
  clientX: number,
  clientY: number,
): StageDock | null => {
  if (
    rect.width <= 0 ||
    rect.height <= 0 ||
    clientX < rect.left ||
    clientX > rect.left + rect.width ||
    clientY < rect.top ||
    clientY > rect.top + rect.height
  ) {
    return null;
  }

  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;

  if (kind === 'sidePanel') {
    if (x <= SIDE_PANEL_ZONE) {
      return 'left';
    }
    if (x >= 1 - SIDE_PANEL_ZONE) {
      return 'right';
    }
    return null;
  }

  if (x <= WEBCAM_SIDE_ZONE) {
    return 'left';
  }
  if (x >= 1 - WEBCAM_SIDE_ZONE) {
    return 'right';
  }
  if (y <= WEBCAM_HORIZONTAL_ZONE) {
    return 'top';
  }
  if (y >= 1 - WEBCAM_HORIZONTAL_ZONE) {
    return 'bottom';
  }
  return null;
};

export const getArrowDock = (kind: DockKind, key: string): StageDock | null => {
  if (key === 'ArrowLeft') {
    return 'left';
  }
  if (key === 'ArrowRight') {
    return 'right';
  }
  if (kind === 'webcamStrip' && key === 'ArrowUp') {
    return 'top';
  }
  if (kind === 'webcamStrip' && key === 'ArrowDown') {
    return 'bottom';
  }
  return null;
};

export const getDockZoneStyle = (kind: DockKind, zone: StageDock): CSSProperties | null => {
  if (zone === 'top' || zone === 'bottom') {
    if (kind !== 'webcamStrip' || !isHorizontalWebcamDock(zone)) {
      return null;
    }
    return {
      left: `${WEBCAM_SIDE_ZONE * 100}%`,
      right: `${WEBCAM_SIDE_ZONE * 100}%`,
      [zone]: 0,
      height: `${WEBCAM_HORIZONTAL_ZONE * 100}%`,
    };
  }

  const width = kind === 'sidePanel' ? SIDE_PANEL_ZONE : WEBCAM_SIDE_ZONE;
  return {
    [zone]: 0,
    top: 0,
    bottom: 0,
    width: `${width * 100}%`,
  };
};
