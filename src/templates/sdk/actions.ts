import { store } from '../../store';
import { selectBlockState, type BlockId } from '../../engine/blockState';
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
  updateShowLogoutConfirmation,
  updateUserSelectedTemplateId,
} from '../../store/slices/roomSettingsSlice';
import { participantsSelector } from '../../store/slices/participantSlice';
import { canControlSharedNotepad } from '../../components/shared-notepad/helpers/sharedNotepadVisibility';

export { setSharedNotepadActive, setWhiteboardActive };
export type { StageActionResult };

export type PanelId = 'chat' | 'participants' | 'polls' | 'breakoutRooms';
export type DialogId = 'logoutConfirmation' | 'speechSettings';

const panelTargets: Record<PanelId, { blockId: BlockId; panel: NonNullable<SidePanelType> }> = {
  chat: { blockId: 'chatToggle', panel: 'CHAT' },
  participants: { blockId: 'participantsToggle', panel: 'PARTICIPANTS' },
  polls: { blockId: 'pollsControl', panel: 'POLLS' },
  breakoutRooms: { blockId: 'breakoutControl', panel: 'BREAKOUT_ROOMS' },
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

export const switchTemplate = async (id: string): Promise<void> => {
  const { templateRegistry } = await import('../registry');
  if (!templateRegistry.has(id)) {
    return;
  }
  store.dispatch(updateUserSelectedTemplateId(id));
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
