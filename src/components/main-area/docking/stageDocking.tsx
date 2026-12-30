import React, { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  getDefaultDock,
  isDocumentRTL,
  isSidePanelDock,
  isWebcamStripDock,
  type SidePanelDock,
  type WebcamStripDock,
} from './dockPositions';

export const STAGE_DOCK_STORAGE_KEYS = {
  sidePanel: 'pnm-side-panel-dock',
  webcamStrip: 'pnm-webcam-strip-dock',
} as const;

export const parseSidePanelDock = (value: string | null | undefined): SidePanelDock | null =>
  isSidePanelDock(value) ? value : null;

export const parseWebcamStripDock = (value: string | null | undefined): WebcamStripDock | null =>
  isWebcamStripDock(value) ? value : null;

const readStoredDock = <T extends string>(
  key: string,
  parse: (value: string | null) => T | null,
): T | null => {
  try {
    return parse(window.sessionStorage.getItem(key));
  } catch {
    return null;
  }
};

const writeStoredDock = (key: string, value: string) => {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable; docking still works in memory.
  }
};

interface StageDockingContextValue {
  sidePanelEnabled: boolean;
  sidePanelDock: SidePanelDock;
  updateSidePanelDock: (dock: SidePanelDock) => void;
  webcamStripEnabled: boolean;
  webcamStripDock: WebcamStripDock;
  updateWebcamStripDock: (dock: WebcamStripDock) => void;
  isRTL: boolean;
}

const disabledContext: StageDockingContextValue = {
  sidePanelEnabled: false,
  get sidePanelDock() {
    return getDefaultDock();
  },
  updateSidePanelDock: () => {},
  webcamStripEnabled: false,
  get webcamStripDock() {
    return getDefaultDock();
  },
  updateWebcamStripDock: () => {},
  get isRTL() {
    return isDocumentRTL();
  },
};

const StageDockingContext = createContext<StageDockingContextValue>(disabledContext);

export interface StageDockingProviderProps {
  sidePanel?: boolean;
  webcamStrip?: boolean;
  children?: ReactNode;
}

/**
 * Opt-in docking context: `sidePanel` and `webcamStrip` are independent flags, and
 * mobile/unwrapped stages keep their existing layout.
 */
export const StageDockingProvider = ({
  sidePanel = false,
  webcamStrip = false,
  children,
}: StageDockingProviderProps) => {
  const { i18n } = useTranslation();
  const isRTL = i18n.dir() === 'rtl';
  const [sidePanelDockChoice, setSidePanelDockChoice] = useState<SidePanelDock | null>(() =>
    readStoredDock(STAGE_DOCK_STORAGE_KEYS.sidePanel, parseSidePanelDock),
  );
  const [webcamStripDockChoice, setWebcamStripDockChoice] = useState<WebcamStripDock | null>(() =>
    readStoredDock(STAGE_DOCK_STORAGE_KEYS.webcamStrip, parseWebcamStripDock),
  );

  const updateSidePanelDock = useCallback((dock: SidePanelDock) => {
    if (!isSidePanelDock(dock)) {
      return;
    }
    setSidePanelDockChoice(dock);
    writeStoredDock(STAGE_DOCK_STORAGE_KEYS.sidePanel, dock);
  }, []);

  const updateWebcamStripDock = useCallback((dock: WebcamStripDock) => {
    if (!isWebcamStripDock(dock)) {
      return;
    }
    setWebcamStripDockChoice(dock);
    writeStoredDock(STAGE_DOCK_STORAGE_KEYS.webcamStrip, dock);
  }, []);

  const defaultDock = getDefaultDock(isRTL);
  const value = useMemo<StageDockingContextValue>(
    () => ({
      sidePanelEnabled: sidePanel,
      sidePanelDock: sidePanelDockChoice ?? defaultDock,
      updateSidePanelDock,
      webcamStripEnabled: webcamStrip,
      webcamStripDock: webcamStripDockChoice ?? defaultDock,
      updateWebcamStripDock,
      isRTL,
    }),
    [
      sidePanel,
      sidePanelDockChoice,
      updateSidePanelDock,
      webcamStrip,
      webcamStripDockChoice,
      updateWebcamStripDock,
      defaultDock,
      isRTL,
    ],
  );

  return <StageDockingContext.Provider value={value}>{children}</StageDockingContext.Provider>;
};

export const useStageDocking = () => useContext(StageDockingContext);
