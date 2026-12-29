import { useAppSelector } from '../../../store';
import { resolveStagePrecedence } from '../../../engine/controllers/stageCoordinator';
import ActiveSpeakersComponent from '../../../components/active-speakers';
import { useDisplayExternalLink } from '../../../components/main-area/hooks/useDisplayExternalLink';
import { useExternalMediaPlayer } from '../../../components/main-area/hooks/useExternalMediaPlayer';
import { useInsightsAiTextChat } from '../../../components/main-area/hooks/useInsightsAiTextChat';
import { useScreenShareElements } from '../../../components/main-area/hooks/useScreenShareElements';
import { useTranslationTranscription } from '../../../components/main-area/hooks/useTranslationTranscription';
import { useVideosComponent } from '../../../components/main-area/hooks/useVideosComponent';
import { useWhiteboard } from '../../../components/main-area/hooks/useWhiteboard';
import { useBlockState } from '../useBlockState';

const useIsRecorder = () => useAppSelector((state) => !!state.session.currentUser?.isRecorder);

export const Webcams = ({ mode = 'grid' }: { mode?: 'grid' | 'vertical' }) => {
  const block = useBlockState('webcams');
  return useVideosComponent(block.allowed && block.active, mode === 'vertical');
};

export const ScreenShare = () => {
  const block = useBlockState('screenShare');
  const webcams = useBlockState('webcams');
  return useScreenShareElements(block.allowed && block.active, webcams.allowed && webcams.active);
};

export const Whiteboard = () => {
  const block = useBlockState('whiteboard');
  const screenShare = useBlockState('screenShare');
  const webcams = useBlockState('webcams');
  return useWhiteboard(
    block.allowed && block.active,
    screenShare.allowed && screenShare.active,
    webcams.allowed && webcams.active,
  );
};

type StageDisplayMode = 'default' | 'whenActive';

export const ExternalMediaPlayer = ({ display = 'default' }: { display?: StageDisplayMode }) => {
  const block = useBlockState('externalMediaPlayer');
  const screenShare = useBlockState('screenShare');
  const whiteboard = useBlockState('whiteboard');
  const webcams = useBlockState('webcams');
  const isRecorder = useIsRecorder();
  const active = block.allowed && block.active;
  const screenShareActive = screenShare.allowed && screenShare.active;
  const whiteboardActive = whiteboard.allowed && whiteboard.active;
  const webcamsActive = webcams.allowed && webcams.active;
  const shouldShow = resolveStagePrecedence({
    hasScreenShareSubscribers: screenShareActive,
    isActiveWhiteboard: display === 'whenActive' ? false : whiteboardActive,
    isActiveExternalMediaPlayer: active,
    isActiveDisplayExternalLink: false,
    isActiveCentralNotepad: false,
  }).showExternalMediaPlayer;
  const element = useExternalMediaPlayer(
    active,
    screenShareActive,
    whiteboardActive,
    isRecorder,
    webcamsActive,
    display,
  );
  return shouldShow ? element : null;
};

export const ExternalLink = ({ display = 'default' }: { display?: StageDisplayMode }) => {
  const block = useBlockState('externalLink');
  const screenShare = useBlockState('screenShare');
  const whiteboard = useBlockState('whiteboard');
  const externalMedia = useBlockState('externalMediaPlayer');
  const isRecorder = useIsRecorder();
  const active = block.allowed && block.active;
  const screenShareActive = screenShare.allowed && screenShare.active;
  const whiteboardActive = whiteboard.allowed && whiteboard.active;
  const externalMediaActive = externalMedia.allowed && externalMedia.active;
  const shouldShow = resolveStagePrecedence({
    hasScreenShareSubscribers: screenShareActive,
    isActiveWhiteboard: display === 'whenActive' ? false : whiteboardActive,
    isActiveExternalMediaPlayer: display === 'whenActive' ? false : externalMediaActive,
    isActiveDisplayExternalLink: active,
    isActiveCentralNotepad: false,
  }).showDisplayExternalLink;
  const element = useDisplayExternalLink(
    active,
    screenShareActive,
    whiteboardActive,
    externalMediaActive,
    isRecorder,
    display,
  );
  return shouldShow ? element : null;
};

export const Transcription = () => {
  const block = useBlockState('transcription');
  const element = useTranslationTranscription();
  return block.allowed && block.active ? element : null;
};

export const InsightsAiChat = () => {
  const block = useBlockState('insightsAiChat');
  const element = useInsightsAiTextChat();
  return block.allowed && block.active ? element : null;
};

export const ActiveSpeakers = () => {
  const block = useBlockState('activeSpeakers');
  const activeSidePanel = useAppSelector((state) => state.bottomIconsActivity.activeSidePanel);
  if (!block.allowed || !block.active) {
    return null;
  }
  return <ActiveSpeakersComponent activeSidePanel={activeSidePanel} />;
};
