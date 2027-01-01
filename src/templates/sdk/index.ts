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
  Room: LazyExoticComponent<ComponentType>;
  /**
   * A synchronous Loading screen avoids the default Suspense fallback and is also
   * used while the template's other lazy screens load.
   */
  Loading?:
    | ComponentType<LoadingScreenProps>
    | LazyExoticComponent<ComponentType<LoadingScreenProps>>;
  Error?: LazyExoticComponent<ComponentType<ErrorScreenProps>>;
  E2EEKey?: LazyExoticComponent<ComponentType>;
  Landing?: LazyExoticComponent<ComponentType>;
  Waiting?: LazyExoticComponent<ComponentType>;
}

export function defineTemplate(template: Template): Template {
  return template;
}

export { useBlockState } from './useBlockState';
export type { BlockId, BlockState } from './useBlockState';
export { useTemplate } from './useTemplate';

export {
  closePanel,
  openDialog,
  openPanel,
  refreshWhiteboard,
  setSharedNotepadActive,
  setWhiteboardActive,
  switchTemplate,
  toggleSharedNotepad,
  updateRoomTemplate,
} from './actions';
export type { DialogId, PanelId, StageActionResult } from './actions';

export {
  ActiveSpeakers,
  ExternalLink,
  ExternalMediaPlayer,
  InsightsAiChat,
  ScreenShare,
  Transcription,
  Webcams,
  Whiteboard,
} from './blocks/stage';
export { DefaultStage } from './blocks/defaultStage';
export { StageDockingProvider } from '../../components/main-area/docking/stageDocking';
export type { StageDockingProviderProps } from '../../components/main-area/docking/stageDocking';
export { default as LayoutWrapper } from '../../components/main-area/layoutWrapper';
export type { ILayoutWrapperProps } from '../../components/main-area/layoutWrapper';
export { useVideoLayout } from '../../components/main-area/hooks/useVideoLayout';
export type { IUseVideoLayoutParams } from '../../components/main-area/hooks/useVideoLayout';
export { useMainAreaState } from '../../components/main-area/hooks/useMainAreaState';
export { useMainAreaCustomCSS } from '../../components/main-area/hooks/useMainAreaCustomCSS';
export type { IUseMainAreaCustomCSS } from '../../components/main-area/hooks/useMainAreaCustomCSS';
export { getSharedNotepadPlacement, isCentralNotepadVisible } from '../../helpers/aiAgentSession';
export { APP_LAYOUT_CLASSES } from '../../helpers/dimensions';

export {
  BreakoutRooms,
  Chat,
  Participants,
  Polls,
  SharedNotepad,
  SidePanel,
} from './blocks/panels';
export type { PanelBlockProps, SharedNotepadProps, SidePanelProps } from './blocks/panels';

export { default as AdminMenus } from '../../components/footer/icons/menus/adminMenus';
export { default as IconsInMenu } from '../../components/footer/icons/menus/iconsInMenu';

export {
  AIAgentStatus,
  BackToMainButton,
  ConnectionStatus,
  CountdownTimer,
  DarkThemeSwitcher,
  Duration,
  HeaderMenu,
  Logo,
  MediaDegradationBanner,
  RoomTitle,
  UserNotifications,
  VolumeControl,
} from './blocks/header';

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
