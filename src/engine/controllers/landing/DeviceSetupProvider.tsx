import React, { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

import { useMediaDevices } from './useMediaDevices';

type DeviceSetupContextValue = ReturnType<typeof useMediaDevices>;

const DeviceSetupContext = createContext<DeviceSetupContextValue | null>(null);

export const DeviceSetupProvider = ({ children }: { children?: ReactNode }) => {
  const devices = useMediaDevices();

  return <DeviceSetupContext.Provider value={devices}>{children}</DeviceSetupContext.Provider>;
};

export const useDeviceSetupContext = (): DeviceSetupContextValue => {
  const devices = useContext(DeviceSetupContext);
  if (!devices) {
    throw new Error('useDeviceSetupContext must be used within DeviceSetupProvider');
  }
  return devices;
};
