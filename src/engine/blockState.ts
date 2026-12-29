import type { RootState } from '../store';
import {
  activeSpeakersSelector,
  selectSpeakingParticipants,
} from '../store/slices/activeSpeakersSlice';
import {
  getSharedNotepadPlacement,
  isAIAgentSessionObserver,
  isWorkspaceControlledByAIAgent,
} from '../helpers/aiAgentSession';
import { selectIsInsightsAiTextChatEnabled } from '../components/insights-ai/featureGate';
import { canAccessBreakoutRooms } from '../components/breakout-room/utils/breakoutRoom';
import {
  canControlSharedNotepad,
  isSharedNotepadFeatureActive,
} from '../components/shared-notepad/helpers/sharedNotepadVisibility';
import { canControlWhiteboard } from '../components/whiteboard/helpers/whiteboardVisibility';
import { participantsSelector } from '../store/slices/participantSlice';
import { isEffectiveMediaLocked } from '../helpers/utils';
import {
  isAIAgentBusyState,
  resolveAIAgentEffectiveState,
} from '../components/insights-ai/ai-agent/ui/statusModel';

export type BlockId =
  | 'webcams'
  | 'screenShare'
  | 'whiteboard'
  | 'sharedNotepad'
  | 'externalMediaPlayer'
  | 'externalLink'
  | 'transcription'
  | 'insightsAiChat'
  | 'activeSpeakers'
  | 'chat'
  | 'participants'
  | 'polls'
  | 'breakoutRooms'
  | 'microphone'
  | 'webcam'
  | 'screenShareControl'
  | 'whiteboardControl'
  | 'notepadControl'
  | 'reactions'
  | 'translation'
  | 'recording'
  | 'insightsAiChatControl'
  | 'chatToggle'
  | 'participantsToggle'
  | 'pollsControl'
  | 'breakoutControl'
  | 'moreMenu'
  | 'leave';

export interface BlockState {
  allowed: boolean;
  active: boolean;
  isLocked?: boolean;
}

const unavailable: BlockState = { allowed: false, active: false };

export const selectBlockState = (state: RootState, id: BlockId): BlockState => {
  const session = state.session;
  const features = session.currentRoom.metadata?.roomFeatures;
  const bottomIcons = state.bottomIconsActivity;
  const isRecorder = !!session.currentUser?.isRecorder;
  const isAdmin = !!session.currentUser?.metadata?.isAdmin;
  const sidePanel = bottomIcons.activeSidePanel;
  const notepadFeatures = features?.sharedNotePadFeatures;
  const transcriptionEnabled = !!features?.insightsFeatures?.transcriptionFeatures?.isEnabled;
  const currentUserId = session.currentUser?.userId;
  const userLocks = session.currentUser?.metadata?.lockSettings;
  const defaultLocks = session.currentRoom.metadata?.defaultLockSettings;

  switch (id) {
    case 'webcams':
      return { allowed: true, active: session.totalVideoSubscribers > 0 };
    case 'screenShare':
      return { allowed: true, active: !!session.screenSharing.isActive };
    case 'whiteboard':
      return {
        allowed: !!features?.whiteboardFeatures?.isAllow,
        active: bottomIcons.isActiveWhiteboard,
      };
    case 'sharedNotepad':
      return {
        allowed: isSharedNotepadFeatureActive(notepadFeatures),
        active: bottomIcons.isActiveSharedNotePad,
      };
    case 'externalMediaPlayer':
      return {
        allowed: !!features?.externalMediaPlayerFeatures?.isAllow,
        active: !!features?.externalMediaPlayerFeatures?.isActive,
      };
    case 'externalLink':
      return {
        allowed: !!features?.displayExternalLinkFeatures?.isAllow,
        active: !!features?.displayExternalLinkFeatures?.isActive,
      };
    case 'transcription':
      return { allowed: transcriptionEnabled, active: transcriptionEnabled };
    case 'insightsAiChat':
      return {
        allowed: selectIsInsightsAiTextChatEnabled(state),
        active: bottomIcons.isActiveInsightsAiTextChat,
      };
    case 'activeSpeakers': {
      const agent = state.aiAgent?.agent ?? null;
      const agentAudioActive = agent?.agentUserId
        ? !!activeSpeakersSelector.selectById(state, agent.agentUserId)?.isSpeaking
        : false;
      return {
        allowed: true,
        active:
          selectSpeakingParticipants(state).length > 0 ||
          isAIAgentBusyState(resolveAIAgentEffectiveState(agent, agentAudioActive)),
      };
    }
    case 'chat':
      return {
        allowed: !!features?.chatFeatures?.isAllow,
        active: sidePanel === 'CHAT',
      };
    case 'participants':
      return { allowed: true, active: sidePanel === 'PARTICIPANTS' };
    case 'polls':
      return {
        allowed: !!features?.pollsFeatures?.isAllow,
        active: sidePanel === 'POLLS',
      };
    case 'breakoutRooms':
      return {
        allowed: canAccessBreakoutRooms(session.currentRoom.metadata, isAdmin),
        active: sidePanel === 'BREAKOUT_ROOMS',
      };
    case 'microphone':
      return {
        allowed: !isRecorder,
        active: bottomIcons.isActiveMicrophone,
        isLocked:
          isAIAgentSessionObserver(session.currentRoom.metadata, currentUserId) ||
          isEffectiveMediaLocked({
            isAdmin,
            userLock: userLocks?.lockMicrophone,
            defaultLock: defaultLocks?.lockMicrophone,
          }),
      };
    case 'webcam':
      return {
        allowed:
          !isRecorder && !!features?.allowWebcams && (!features?.adminOnlyWebcams || isAdmin),
        active: bottomIcons.isActiveWebcam,
        isLocked: isEffectiveMediaLocked({
          isAdmin,
          userLock: userLocks?.lockWebcam,
          defaultLock: defaultLocks?.lockWebcam,
        }),
      };
    case 'screenShareControl':
      return {
        allowed: !isRecorder && !!features?.allowScreenShare,
        active: bottomIcons.isActiveScreenshare,
        isLocked: isEffectiveMediaLocked({
          isAdmin,
          userLock: userLocks?.lockScreenSharing,
          defaultLock: defaultLocks?.lockScreenSharing,
        }),
      };
    case 'whiteboardControl': {
      const isAiWorkspaceControlled = isWorkspaceControlledByAIAgent(state);
      const isPresenter = participantsSelector.selectById(state, currentUserId ?? '')?.metadata
        .isPresenter;
      const canControl = canControlWhiteboard({
        isAiWorkspaceControlled,
        isAdmin,
        isPresenter,
        isRecorder,
      });
      const isPresenterBoardInProgress =
        !canControl && !!features?.whiteboardFeatures?.visible && !!bottomIcons.isActiveWhiteboard;
      return {
        allowed: !isRecorder && !!features?.whiteboardFeatures?.isAllow,
        active: bottomIcons.isActiveWhiteboard,
        isLocked: isAiWorkspaceControlled || isPresenterBoardInProgress,
      };
    }
    case 'notepadControl': {
      const placement = getSharedNotepadPlacement(state);
      const isAiWorkspaceControlled = isWorkspaceControlledByAIAgent(state);
      const isPresenter = participantsSelector.selectById(state, currentUserId ?? '')?.metadata
        .isPresenter;
      const canControl = canControlSharedNotepad({
        isAiWorkspaceControlled,
        isPresenter,
        isRecorder,
      });
      const isPresenterPadInProgress =
        !canControl && !!notepadFeatures?.visible && !!bottomIcons.isActiveSharedNotePad;
      return {
        allowed:
          isSharedNotepadFeatureActive(notepadFeatures) &&
          (!isRecorder || !!notepadFeatures?.visible),
        active:
          bottomIcons.isActiveSharedNotePad &&
          (placement !== 'side' || sidePanel === 'SHARED_NOTEPAD'),
        isLocked: isPresenterPadInProgress && placement === 'floating',
      };
    }
    case 'reactions': {
      const allowReactions = features?.allowReactions !== false;
      const allowRaiseHand = features?.allowRaiseHand !== false;
      const canReact =
        allowReactions && !session.currentUser?.metadata?.lockSettings?.lockReactions;
      return {
        allowed: !isRecorder && (canReact || allowRaiseHand),
        active: bottomIcons.isActiveRaisehand,
      };
    }
    case 'translation':
      return {
        allowed: !isRecorder && transcriptionEnabled,
        active: bottomIcons.showSpeechSettingOptionsModal,
      };
    case 'recording':
      return {
        allowed: !isRecorder && !!features?.recordingFeatures?.isAllow && isAdmin,
        active: !!session.isActiveRecording,
      };
    case 'insightsAiChatControl':
      return {
        allowed: !isRecorder && selectIsInsightsAiTextChatEnabled(state),
        active: bottomIcons.isActiveInsightsAiTextChat,
      };
    case 'chatToggle':
      return {
        allowed: !isRecorder && !!features?.chatFeatures?.isAllow,
        active: sidePanel === 'CHAT',
      };
    case 'participantsToggle':
      return { allowed: !isRecorder, active: sidePanel === 'PARTICIPANTS' };
    case 'pollsControl':
      return {
        allowed: !isRecorder && !!features?.pollsFeatures?.isActive,
        active: sidePanel === 'POLLS',
      };
    case 'breakoutControl':
      return {
        allowed: !isRecorder && canAccessBreakoutRooms(session.currentRoom.metadata, isAdmin),
        active: sidePanel === 'BREAKOUT_ROOMS',
      };
    case 'moreMenu':
    case 'leave':
      return { allowed: !isRecorder, active: false };
    default:
      return unavailable;
  }
};
