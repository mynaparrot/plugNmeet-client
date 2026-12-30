// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en', dir: () => document.documentElement.dir },
  }),
}));

import {
  STAGE_DOCK_STORAGE_KEYS,
  StageDockingProvider,
  parseSidePanelDock,
  parseWebcamStripDock,
  useStageDocking,
} from '../docking/stageDocking';
import { getDefaultDock, getDockZone, isHorizontalWebcamDock } from '../docking/dockPositions';

const Probe = () => {
  const docking = useStageDocking();
  return createElement(
    'output',
    null,
    [
      docking.sidePanelEnabled,
      docking.sidePanelDock,
      docking.webcamStripEnabled,
      docking.webcamStripDock,
      docking.isRTL,
    ].join(','),
  );
};

const readProbe = (markup: string) => {
  const [sidePanelEnabled, sidePanelDock, webcamStripEnabled, webcamStripDock, isRTL] = markup
    .replace(/<\/?output>/g, '')
    .split(',');
  return {
    sidePanelEnabled: sidePanelEnabled === 'true',
    sidePanelDock,
    webcamStripEnabled: webcamStripEnabled === 'true',
    webcamStripDock,
    isRTL: isRTL === 'true',
  };
};

let previousDirection = '';

beforeEach(() => {
  previousDirection = document.documentElement.dir;
  document.documentElement.dir = 'ltr';
  window.sessionStorage.clear();
});

afterEach(() => {
  document.documentElement.dir = previousDirection;
});

describe('stage docking preferences', () => {
  it('validates physical dock values and rejects unknown values', () => {
    expect(parseSidePanelDock('left')).toBe('left');
    expect(parseSidePanelDock('right')).toBe('right');
    expect(parseSidePanelDock('center')).toBeNull();
    expect(parseSidePanelDock('middle')).toBeNull();
    expect(parseSidePanelDock('top')).toBeNull();
    expect(parseSidePanelDock(null)).toBeNull();
    expect(parseWebcamStripDock('top')).toBe('top');
    expect(parseWebcamStripDock('left')).toBe('left');
    expect(parseWebcamStripDock('center')).toBeNull();
    expect(isHorizontalWebcamDock('top')).toBe(true);
    expect(isHorizontalWebcamDock('bottom')).toBe(true);
    expect(isHorizontalWebcamDock('left')).toBe(false);
    expect(isHorizontalWebcamDock('right')).toBe(false);
  });

  it('keeps docking disabled with inline-end defaults outside the provider', () => {
    const state = readProbe(renderToStaticMarkup(createElement(Probe)));

    expect(state).toEqual({
      sidePanelEnabled: false,
      sidePanelDock: 'right',
      webcamStripEnabled: false,
      webcamStripDock: 'right',
      isRTL: false,
    });
  });

  it('enables options and reads validated session preferences', () => {
    window.sessionStorage.setItem(STAGE_DOCK_STORAGE_KEYS.sidePanel, 'left');
    window.sessionStorage.setItem(STAGE_DOCK_STORAGE_KEYS.webcamStrip, 'invalid');

    const state = readProbe(
      renderToStaticMarkup(
        createElement(
          StageDockingProvider,
          { sidePanel: true, webcamStrip: true },
          createElement(Probe),
        ),
      ),
    );

    expect(state).toEqual({
      sidePanelEnabled: true,
      sidePanelDock: 'left',
      webcamStripEnabled: true,
      webcamStripDock: 'right',
      isRTL: false,
    });
  });

  it('falls back to the inline-end default for invalid stored values', () => {
    window.sessionStorage.setItem(STAGE_DOCK_STORAGE_KEYS.sidePanel, 'center');
    window.sessionStorage.setItem(STAGE_DOCK_STORAGE_KEYS.webcamStrip, 'middle');

    const state = readProbe(
      renderToStaticMarkup(
        createElement(
          StageDockingProvider,
          { sidePanel: true, webcamStrip: true },
          createElement(Probe),
        ),
      ),
    );

    expect(state.sidePanelDock).toBe('right');
    expect(state.webcamStripDock).toBe('right');
  });

  it('resolves inline-end defaults for RTL', () => {
    document.documentElement.dir = 'rtl';

    expect(getDefaultDock()).toBe('left');

    const state = readProbe(
      renderToStaticMarkup(
        createElement(
          StageDockingProvider,
          { sidePanel: true, webcamStrip: true },
          createElement(Probe),
        ),
      ),
    );

    expect(state.sidePanelDock).toBe('left');
    expect(state.webcamStripDock).toBe('left');
    expect(state.isRTL).toBe(true);
  });

  it('maps pointer zones to physical docks and ignores outside drops', () => {
    const rect = { left: 0, top: 0, width: 1000, height: 500 };

    document.documentElement.dir = 'rtl';
    expect(getDockZone('sidePanel', rect, 50, 250)).toBe('left');
    expect(getDockZone('sidePanel', rect, 950, 250)).toBe('right');
    expect(getDockZone('sidePanel', rect, 500, 250)).toBeNull();
    expect(getDockZone('webcamStrip', rect, 50, 250)).toBe('left');
    expect(getDockZone('webcamStrip', rect, 950, 250)).toBe('right');
    expect(getDockZone('webcamStrip', rect, 500, 20)).toBe('top');
    expect(getDockZone('webcamStrip', rect, 500, 480)).toBe('bottom');
    expect(getDockZone('webcamStrip', rect, 1200, 250)).toBeNull();
  });
});
