import { store, type RootState } from '../../store';
import {
  updateIsActiveSharedNotePad,
  updateIsActiveWhiteboard,
} from '../../store/slices/bottomIconsActivitySlice';
import { addUserNotification } from '../../store/slices/roomSettingsSlice';
import { participantsSelector } from '../../store/slices/participantSlice';
import { UNKNOWN_ERROR_MSG_KEY } from '../../helpers/api/apiError';
import i18n from '../../helpers/i18n';
import { isWorkspaceControlledByAIAgent } from '../../helpers/aiAgentSession';
import {
  canControlWhiteboard,
  reconcileWhiteboardVisibility,
  shouldSendWhiteboardVisibilityRequest,
} from '../../components/whiteboard/helpers/whiteboardVisibility';
import {
  canControlSharedNotepad,
  isSharedNotepadFeatureActive,
  reconcileSharedNotepadVisibility,
  shouldSendSharedNotepadVisibilityRequest,
} from '../../components/shared-notepad/helpers/sharedNotepadVisibility';
import {
  sendDisplayExternalLinkStart as requestDisplayExternalLinkStart,
  sendExternalMediaPlayerStart as requestExternalMediaPlayerStart,
  sendSharedNotepadVisibility as requestSharedNotepadVisibility,
  sendWhiteboardVisibility as requestWhiteboardVisibility,
  type StageActionResult,
} from './stageApi';

export type { StageActionResult };

export interface IStagePrecedenceInput {
  hasScreenShareSubscribers: boolean;
  isActiveWhiteboard: boolean;
  isActiveExternalMediaPlayer: boolean;
  isActiveDisplayExternalLink: boolean;
  isActiveCentralNotepad: boolean;
}

export interface IStagePrecedence {
  showScreenShare: boolean;
  showWhiteboard: boolean;
  showExternalMediaPlayer: boolean;
  showDisplayExternalLink: boolean;
  showCentralNotepad: boolean;
}

/** Screen Share > Whiteboard > External Media > Display External Link > Central Notepad. */
export const resolveStagePrecedence = ({
  hasScreenShareSubscribers,
  isActiveWhiteboard,
  isActiveExternalMediaPlayer,
  isActiveDisplayExternalLink,
  isActiveCentralNotepad,
}: IStagePrecedenceInput): IStagePrecedence => {
  const showScreenShare = hasScreenShareSubscribers;
  const showWhiteboard = !showScreenShare && isActiveWhiteboard;
  const showExternalMediaPlayer =
    !showScreenShare && !isActiveWhiteboard && isActiveExternalMediaPlayer;
  const showDisplayExternalLink =
    !showScreenShare &&
    !isActiveWhiteboard &&
    !isActiveExternalMediaPlayer &&
    isActiveDisplayExternalLink;
  const showCentralNotepad =
    !showScreenShare &&
    !isActiveWhiteboard &&
    !isActiveExternalMediaPlayer &&
    !isActiveDisplayExternalLink &&
    isActiveCentralNotepad;

  return {
    showScreenShare,
    showWhiteboard,
    showExternalMediaPlayer,
    showDisplayExternalLink,
    showCentralNotepad,
  };
};

interface PendingEcho {
  value: boolean;
  token: number;
}

let nextRequestToken = 0;
let pendingWhiteboard: PendingEcho | null = null;
let pendingSharedNotepad: PendingEcho | null = null;

export const resetStageCoordinatorForTests = (): void => {
  nextRequestToken = 0;
  pendingWhiteboard = null;
  pendingSharedNotepad = null;
};

const getIsPresenter = (state: RootState): boolean => {
  const userId = state.session.currentUser?.userId;
  if (!userId) {
    return false;
  }
  return participantsSelector.selectById(state, userId)?.metadata.isPresenter;
};

export const reconcileWhiteboardStage = (): void => {
  const state = store.getState();
  const features = state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures;
  const { active } = reconcileWhiteboardVisibility({
    allowedWhiteboard: features?.isAllow,
    isVisible: features?.visible,
    pendingValue: pendingWhiteboard?.value ?? null,
  });
  if (active !== null && state.bottomIconsActivity.isActiveWhiteboard !== active) {
    store.dispatch(updateIsActiveWhiteboard(active));
  }
};

export const reconcileSharedNotepadStage = (): void => {
  const state = store.getState();
  const features = state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures;
  const isNotepadEnabled = !!features?.isActive;
  const isNotepadVisibleByPresenter = !!features?.visible;
  const { active } = reconcileSharedNotepadVisibility({
    isNotepadEnabled,
    isNotepadVisibleByPresenter,
    pendingValue: pendingSharedNotepad?.value ?? null,
  });
  if (active !== null && state.bottomIconsActivity.isActiveSharedNotePad !== active) {
    store.dispatch(updateIsActiveSharedNotePad(active));
  }
};

const reportStageFailure = (result: StageActionResult): void => {
  if (result.status) {
    return;
  }
  store.dispatch(
    addUserNotification({
      message: i18n.t(result.msg || UNKNOWN_ERROR_MSG_KEY),
      typeOption: 'error',
    }),
  );
};

const sendVisibilityIntent = async (
  kind: 'whiteboard' | 'sharedNotepad',
  value: boolean,
  send: (value: boolean) => Promise<StageActionResult>,
  reconcile: () => void,
): Promise<StageActionResult> => {
  const pending = kind === 'whiteboard' ? pendingWhiteboard : pendingSharedNotepad;
  if (pending?.value === value) {
    return { status: true, msg: '' };
  }

  const token = ++nextRequestToken;
  const entry: PendingEcho = { value, token };
  if (kind === 'whiteboard') {
    pendingWhiteboard = entry;
  } else {
    pendingSharedNotepad = entry;
  }

  let result: StageActionResult;
  try {
    result = await send(value);
  } catch {
    result = { status: false, msg: UNKNOWN_ERROR_MSG_KEY };
  } finally {
    if (kind === 'whiteboard') {
      if (pendingWhiteboard?.token === token) {
        pendingWhiteboard = null;
      }
    } else if (pendingSharedNotepad?.token === token) {
      pendingSharedNotepad = null;
    }
    reconcile();
  }
  return result;
};

const sendWhiteboardVisibility = (value: boolean): Promise<StageActionResult> =>
  sendVisibilityIntent('whiteboard', value, requestWhiteboardVisibility, reconcileWhiteboardStage);

const sendSharedNotepadVisibility = (value: boolean): Promise<StageActionResult> =>
  sendVisibilityIntent(
    'sharedNotepad',
    value,
    requestSharedNotepadVisibility,
    reconcileSharedNotepadStage,
  );

export const setWhiteboardActive = async (active: boolean): Promise<StageActionResult> => {
  const state = store.getState();
  const features = state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures;
  const isAiWorkspaceControlled = isWorkspaceControlledByAIAgent(state);
  if (isAiWorkspaceControlled || !features?.isAllow) {
    return { status: false, msg: '' };
  }
  if (state.bottomIconsActivity.isActiveScreenshare) {
    return { status: false, msg: '' };
  }

  const canControl = canControlWhiteboard({
    isAiWorkspaceControlled,
    isAdmin: state.session.currentUser?.metadata?.isAdmin,
    isPresenter: getIsPresenter(state),
    isRecorder: state.session.currentUser?.isRecorder,
  });
  if (!canControl) {
    store.dispatch(
      addUserNotification({
        message: i18n.t('footer.notice.whiteboard-in-progress'),
        typeOption: 'warning',
      }),
    );
    return { status: false, msg: '' };
  }

  const isVisible = features.visible;
  if (
    !shouldSendWhiteboardVisibilityRequest({
      allowedWhiteboard: features.isAllow,
      isActive: active,
      isVisible,
    })
  ) {
    reconcileWhiteboardStage();
    return { status: true, msg: '' };
  }
  return sendWhiteboardVisibility(active);
};

export const setSharedNotepadActive = async (active: boolean): Promise<StageActionResult> => {
  const state = store.getState();
  const features = state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures;
  const isAiWorkspaceControlled = isWorkspaceControlledByAIAgent(state);
  if (isAiWorkspaceControlled || features?.isAllow === false) {
    return { status: false, msg: '' };
  }

  const canControl = canControlSharedNotepad({
    isAiWorkspaceControlled,
    isPresenter: getIsPresenter(state),
    isRecorder: state.session.currentUser?.isRecorder,
  });
  const isNotepadActive = isSharedNotepadFeatureActive(features);
  const isVisible = !!features?.visible;
  if (
    !shouldSendSharedNotepadVisibilityRequest({
      isNotepadActive,
      canControl,
      isActiveSharedNotePad: active,
      isVisibleByPresenter: isVisible,
    })
  ) {
    if (!canControl || !isNotepadActive) {
      store.dispatch(updateIsActiveSharedNotePad(active));
    } else {
      reconcileSharedNotepadStage();
    }
    return { status: true, msg: '' };
  }
  return sendSharedNotepadVisibility(active);
};

const hideWhiteboardAfterExternalStageStart = async (): Promise<void> => {
  const state = store.getState();
  const features = state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures;
  if (!features?.visible || isWorkspaceControlledByAIAgent(state)) {
    return;
  }
  const result = await sendWhiteboardVisibility(false);
  reportStageFailure(result);
};

export const startExternalMediaPlayer = async (url: string): Promise<StageActionResult> => {
  const result = await requestExternalMediaPlayerStart(url);
  if (result.status) {
    void hideWhiteboardAfterExternalStageStart();
  }
  return result;
};

export const startDisplayExternalLink = async (url: string): Promise<StageActionResult> => {
  const result = await requestDisplayExternalLinkStart(url);
  if (result.status) {
    void hideWhiteboardAfterExternalStageStart();
  }
  return result;
};

export const hideWhiteboardForLocalScreenShare = async (): Promise<StageActionResult> => {
  const state = store.getState();
  const features = state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures;
  const isAiWorkspaceControlled = isWorkspaceControlledByAIAgent(state);
  if (!features?.visible || isAiWorkspaceControlled) {
    return { status: true, msg: '' };
  }

  const canControl = canControlWhiteboard({
    isAiWorkspaceControlled,
    isAdmin: state.session.currentUser?.metadata?.isAdmin,
    isPresenter: getIsPresenter(state),
    isRecorder: state.session.currentUser?.isRecorder,
  });
  if (!canControl) {
    return { status: true, msg: '' };
  }

  const result = await sendWhiteboardVisibility(false);
  reportStageFailure(result);
  return result;
};
