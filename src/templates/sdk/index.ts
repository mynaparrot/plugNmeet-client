import type { ComponentType, LazyExoticComponent } from 'react';

export type TemplateScreen = 'room' | 'loading' | 'error' | 'e2ee' | 'landing' | 'waiting';

export interface LoadingScreenProps {
  message: string;
}

export interface ErrorScreenProps {
  title: string;
  text: string;
}

export interface Template {
  id: string;
  name: string;
  Layout: LazyExoticComponent<ComponentType>;
  Loading?: LazyExoticComponent<ComponentType<LoadingScreenProps>>;
  Error?: LazyExoticComponent<ComponentType<ErrorScreenProps>>;
  E2EEKey?: LazyExoticComponent<ComponentType>;
  Landing?: LazyExoticComponent<ComponentType>;
  Waiting?: LazyExoticComponent<ComponentType>;
}

export function defineTemplate(template: Template): Template {
  return template;
}

export { useDeviceSetupController } from '../../engine/controllers/landing/useDeviceSetupController';
export type { DeviceSetupController } from '../../engine/controllers/landing/useDeviceSetupController';
export { useLandingController } from '../../engine/controllers/landing/useLandingController';
export type {
  LandingController,
  LandingStatus,
} from '../../engine/controllers/landing/useLandingController';
export { useWaitingRoomController } from '../../engine/controllers/landing/useWaitingRoomController';
export type { WaitingRoomController } from '../../engine/controllers/landing/useWaitingRoomController';
export { useE2EEKeyController } from '../../engine/controllers/landing/useE2EEKeyController';
export type { E2EEKeyController } from '../../engine/controllers/landing/useE2EEKeyController';
