import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  CommonResponseSchema,
  type CommonResponse,
  UpdateRoomTemplateReqSchema,
} from 'plugnmeet-protocol-js';

import { store } from '../../store';
import { selectBlockState, type BlockId } from '../../engine/blockState';
import sendAPIRequest from '../../helpers/api/plugNmeetAPI';
import {
  setSharedNotepadActive,
  setWhiteboardActive,
  type StageActionResult,
} from '../../engine/controllers/stageCoordinator';
import {
  getSharedNotepadPlacement,
  isWorkspaceControlledByAIAgent,
  resolveSharedNotepadToggle,
} from '../../helpers/aiAgentSession';
import i18n from '../../helpers/i18n';
import {
  setActiveSidePanel,
  updateDisplaySpeechSettingsModal,
  updateIsActiveSharedNotePad,
} from '../../store/slices/bottomIconsActivitySlice';
import type { SidePanelType } from '../../store/slices/interfaces/bottomIcons';
import {
  addUserNotification,
  updateSelectedTemplateId,
  updateShowLogoutConfirmation,
} from '../../store/slices/roomSettingsSlice';
import { triggerRefreshWhiteboard } from '../../store/slices/whiteboard';
import { participantsSelector } from '../../store/slices/participantSlice';
import { canControlSharedNotepad } from '../../components/shared-notepad/helpers/sharedNotepadVisibility';
import { templateRegistry } from '../registry';

export { setSharedNotepadActive, setWhiteboardActive };
export type { StageActionResult };

export type PanelId = 'chat' | 'participants' | 'polls' | 'breakoutRooms' | 'notepad';
export type DialogId = 'logoutConfirmation' | 'speechSettings';

const panelTargets: Record<PanelId, { blockId: BlockId; panel: NonNullable<SidePanelType> }> = {
  chat: { blockId: 'chatToggle', panel: 'CHAT' },
  participants: { blockId: 'participantsToggle', panel: 'PARTICIPANTS' },
  polls: { blockId: 'pollsControl', panel: 'POLLS' },
  breakoutRooms: { blockId: 'breakoutControl', panel: 'BREAKOUT_ROOMS' },
  notepad: { blockId: 'sharedNotepad', panel: 'SHARED_NOTEPAD' },
};

export const openPanel = (id: PanelId): void => {
  const target = panelTargets[id];
  if (!target || !selectBlockState(store.getState(), target.blockId).allowed) {
    return;
  }
  store.dispatch(setActiveSidePanel(target.panel));
};

export const closePanel = (): void => {
  store.dispatch(setActiveSidePanel(null));
};

export const refreshWhiteboard = (): void => {
  store.dispatch(triggerRefreshWhiteboard());
};

export const switchTemplate = async (id: string): Promise<void> => {
  if (!templateRegistry.has(id)) {
    return;
  }
  const session = store.getState().session;
  const features = session.currentRoom?.metadata?.roomFeatures?.templateFeatures;
  const isAdmin = !!session.currentUser?.metadata?.isAdmin;
  if (
    session.currentUser?.isRecorder ||
    features?.disableRuntimeChange ||
    (features?.lockForUsers && !isAdmin)
  ) {
    return;
  }
  store.dispatch(updateSelectedTemplateId(id));
};

export const updateRoomTemplate = async (id: string): Promise<CommonResponse | undefined> => {
  if (!templateRegistry.has(id)) {
    return;
  }
  const body = create(UpdateRoomTemplateReqSchema, { templateId: id });
  const r = await sendAPIRequest(
    'updateRoomTemplate',
    toBinary(UpdateRoomTemplateReqSchema, body),
    false,
    'application/protobuf',
    'arraybuffer',
  );
  return fromBinary(CommonResponseSchema, new Uint8Array(r));
};

export const openDialog = (id: DialogId): void => {
  const state = store.getState();
  switch (id) {
    case 'logoutConfirmation':
      if (selectBlockState(state, 'leave').allowed) {
        store.dispatch(updateShowLogoutConfirmation(true));
      }
      return;
    case 'speechSettings':
      if (selectBlockState(state, 'translation').allowed) {
        store.dispatch(updateDisplaySpeechSettingsModal(true));
      }
      return;
  }
};

export const toggleSharedNotepad = async (): Promise<StageActionResult> => {
  const state = store.getState();
  if (!selectBlockState(state, 'notepadControl').allowed) {
    return { status: false, msg: '' };
  }

  const features = state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures;
  const isAiWorkspaceControlled = isWorkspaceControlledByAIAgent(state);
  const currentUserId = state.session.currentUser?.userId;
  const isPresenter = currentUserId
    ? participantsSelector.selectById(state, currentUserId)?.metadata.isPresenter
    : false;
  const canControl = canControlSharedNotepad({
    isAiWorkspaceControlled,
    isPresenter,
    isRecorder: state.session.currentUser?.isRecorder,
  });
  const isActive = state.bottomIconsActivity.isActiveSharedNotePad;
  const isPresenterPadInProgress = !canControl && !!features?.visible && isActive;

  const action = resolveSharedNotepadToggle({
    isAiWorkspaceControlled,
    placement: getSharedNotepadPlacement(state),
    isActiveSharedNotePad: isActive,
    activeSidePanel: state.bottomIconsActivity.activeSidePanel,
    isPresenterPadInProgress,
  });

  switch (action) {
    case 'open-side-panel':
      store.dispatch(setActiveSidePanel('SHARED_NOTEPAD'));
      return { status: true, msg: '' };
    case 'activate-local':
      store.dispatch(updateIsActiveSharedNotePad(true));
      return { status: true, msg: '' };
    case 'warn-in-progress':
      store.dispatch(
        addUserNotification({
          message: i18n.t('footer.notice.notepad-in-progress'),
          typeOption: 'warning',
        }),
      );
      return { status: false, msg: '' };
    default:
      if (isAiWorkspaceControlled) {
        store.dispatch(updateIsActiveSharedNotePad(!isActive));
        return { status: true, msg: '' };
      }
      return setSharedNotepadActive(!isActive);
  }
};
