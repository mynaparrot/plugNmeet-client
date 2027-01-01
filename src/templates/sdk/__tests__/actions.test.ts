import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  ChangeVisibilityResSchema,
  CommonResponseSchema,
  UpdateRoomTemplateReqSchema,
} from 'plugnmeet-protocol-js';

const hoisted = vi.hoisted(() => ({
  sendAPIRequest: vi.fn(),
  dispatch: vi.fn(),
  state: { current: {} as Record<string, any> },
  templateRegistry: new Map([
    ['default', {}],
    ['acme', {}],
  ]),
}));

vi.mock('../../../helpers/api/plugNmeetAPI', () => ({ default: hoisted.sendAPIRequest }));
vi.mock('../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));
vi.mock('../../registry', () => ({ templateRegistry: hoisted.templateRegistry }));
vi.mock('../../../store', () => ({
  store: {
    getState: () => hoisted.state.current,
    dispatch: hoisted.dispatch,
  },
}));
vi.mock('../../../store/services/breakoutRoomApi', () => ({
  breakoutRoomApi: { endpoints: { backToMain: { initiate: () => () => ({}) } } },
}));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: (payload: unknown) => ({ type: 'test/notify', payload }),
  updateShowLogoutConfirmation: (value: boolean) => ({
    type: 'test/showLogoutConfirmation',
    payload: value,
  }),
  updateSelectedTemplateId: (value: string | null) => ({
    type: 'test/updateSelectedTemplateId',
    payload: value,
  }),
}));
vi.mock('../../../store/slices/participantSlice', () => ({
  participantsSelector: {
    selectById: (state: Record<string, any>, userId: string) => state.participants?.[userId],
    selectAll: (state: Record<string, any>) => state.participants ?? [],
  },
}));

import bottomIconsReducer, {
  setActiveSidePanel,
  updateDisplaySpeechSettingsModal,
  updateIsActiveSharedNotePad,
  updateIsActiveWhiteboard,
  updateTotalUnreadChatMsgs,
} from '../../../store/slices/bottomIconsActivitySlice';
import * as stageCoordinator from '../../../engine/controllers/stageCoordinator';
import { triggerRefreshWhiteboard } from '../../../store/slices/whiteboard';
import {
  closePanel,
  openDialog,
  openPanel,
  refreshWhiteboard,
  setSharedNotepadActive,
  setWhiteboardActive,
  switchTemplate,
  toggleSharedNotepad,
  updateRoomTemplate,
  type DialogId,
  type PanelId,
} from '../actions';

const { sendAPIRequest, dispatch } = hoisted;

const commonResponse = (status: boolean, msg = 'ok') =>
  toBinary(CommonResponseSchema, create(CommonResponseSchema, { status, msg }));

interface StateOptions {
  admin?: boolean;
  presenter?: boolean;
  recorder?: boolean;
  chatAllow?: boolean;
  pollsActive?: boolean;
  breakoutActive?: boolean;
  isBreakoutRoom?: boolean;
  whiteboardAllow?: boolean;
  whiteboardVisible?: boolean;
  isActiveWhiteboard?: boolean;
  activeSidePanel?: 'CHAT' | 'PARTICIPANTS' | 'POLLS' | 'BREAKOUT_ROOMS' | 'SHARED_NOTEPAD' | null;
  activeNotepad?: boolean;
  docked?: boolean;
  visibleNotepad?: boolean;
  notepadAllow?: boolean;
  notepadEnabled?: boolean;
  transcriptionEnabled?: boolean;
  aiAgent?: boolean;
}

const setState = ({
  admin = true,
  presenter = true,
  recorder = false,
  chatAllow = true,
  pollsActive = true,
  breakoutActive = true,
  isBreakoutRoom = false,
  whiteboardAllow = true,
  whiteboardVisible = false,
  isActiveWhiteboard = false,
  activeSidePanel = 'PARTICIPANTS',
  activeNotepad = false,
  docked = false,
  visibleNotepad = false,
  notepadAllow = true,
  notepadEnabled = true,
  transcriptionEnabled = true,
  aiAgent = false,
}: StateOptions = {}) => {
  hoisted.state.current = {
    session: {
      currentUser: {
        userId: 'me',
        isRecorder: recorder,
        metadata: { isAdmin: admin, isPresenter: presenter },
      },
      currentRoom: {
        roomId: 'room-1',
        metadata: {
          isBreakoutRoom,
          roomFeatures: {
            chatFeatures: { isAllow: chatAllow },
            pollsFeatures: { isAllow: true, isActive: pollsActive },
            breakoutRoomFeatures: { isAllow: true, isActive: breakoutActive },
            whiteboardFeatures: { isAllow: whiteboardAllow, visible: whiteboardVisible },
            sharedNotePadFeatures: {
              isAllow: notepadAllow,
              isActive: notepadEnabled,
              visible: visibleNotepad,
            },
            insightsFeatures: {
              aiAgentFeatures: { isAllow: false },
              transcriptionFeatures: { isEnabled: transcriptionEnabled },
            },
          },
        },
      },
    },
    participants: {
      me: { userId: 'me', metadata: { isPresenter: presenter } },
    },
    aiAgent: { agent: aiAgent ? { sessionId: 'agent-session' } : null },
    bottomIconsActivity: {
      activeSidePanel,
      isActiveSharedNotePad: activeNotepad,
      isSharedNotepadDocked: docked,
      isActiveWhiteboard,
      isActiveScreenshare: false,
    },
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  dispatch.mockReset();
  sendAPIRequest.mockReset();
  sendAPIRequest.mockResolvedValue(commonResponse(true));
  stageCoordinator.resetStageCoordinatorForTests();
  setState();
});

describe('stage actions', () => {
  it('re-exports the Stage Coordinator intents unchanged', () => {
    expect(setWhiteboardActive).toBe(stageCoordinator.setWhiteboardActive);
    expect(setSharedNotepadActive).toBe(stageCoordinator.setSharedNotepadActive);
  });

  it('keeps feature-disabled and AI rejections safe while a recorder only toggles locally', async () => {
    setState({ whiteboardAllow: false });
    await expect(setWhiteboardActive(true)).resolves.toEqual({ status: false, msg: '' });
    expect(dispatch).not.toHaveBeenCalled();

    setState({ recorder: true });
    await expect(setWhiteboardActive(true)).resolves.toEqual({ status: true, msg: '' });
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(updateIsActiveWhiteboard(true));
    dispatch.mockClear();

    setState({ aiAgent: true });
    await expect(setWhiteboardActive(true)).resolves.toEqual({ status: false, msg: '' });
    await expect(setSharedNotepadActive(true)).resolves.toEqual({ status: false, msg: '' });

    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('panel actions', () => {
  it('opens each allowed panel with the existing side-panel action', () => {
    const targets: Array<
      [PanelId, 'CHAT' | 'PARTICIPANTS' | 'POLLS' | 'BREAKOUT_ROOMS' | 'SHARED_NOTEPAD']
    > = [
      ['chat', 'CHAT'],
      ['participants', 'PARTICIPANTS'],
      ['polls', 'POLLS'],
      ['breakoutRooms', 'BREAKOUT_ROOMS'],
      ['notepad', 'SHARED_NOTEPAD'],
    ];

    for (const [id, panel] of targets) {
      setState();
      dispatch.mockClear();
      openPanel(id);
      expect(dispatch).toHaveBeenCalledWith(setActiveSidePanel(panel));
    }
  });

  it('preserves toggle and unread-chat behavior through the existing reducer', () => {
    setState();
    openPanel('chat');

    const action = dispatch.mock.calls[0][0];
    expect(action).toEqual(setActiveSidePanel('CHAT'));

    let state = bottomIconsReducer(undefined, { type: '@@INIT' });
    state = bottomIconsReducer(state, updateTotalUnreadChatMsgs());
    state = bottomIconsReducer(state, updateTotalUnreadChatMsgs());
    expect(state.totalUnreadChatMsgs).toBe(2);

    state = bottomIconsReducer(state, action);
    expect(state.activeSidePanel).toBe('CHAT');
    expect(state.totalUnreadChatMsgs).toBe(0);

    state = bottomIconsReducer(state, action);
    expect(state.activeSidePanel).toBeNull();
  });

  it('no-ops for unknown or disallowed panels', () => {
    openPanel('unknown' as PanelId);
    expect(dispatch).not.toHaveBeenCalled();

    setState({ chatAllow: false });
    openPanel('chat');
    expect(dispatch).not.toHaveBeenCalled();

    setState({ recorder: true });
    openPanel('participants');
    expect(dispatch).not.toHaveBeenCalled();

    setState({ isBreakoutRoom: true });
    openPanel('breakoutRooms');
    expect(dispatch).not.toHaveBeenCalled();

    setState({ pollsActive: false });
    openPanel('polls');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('closes the active panel through the existing action', () => {
    closePanel();
    expect(dispatch).toHaveBeenCalledWith(setActiveSidePanel(null));
  });

  it('refreshes the whiteboard through the existing signal action', () => {
    refreshWhiteboard();
    expect(dispatch).toHaveBeenCalledWith(triggerRefreshWhiteboard());
  });
});

describe('dialog actions', () => {
  it('opens logout confirmation and speech settings through their existing flags', () => {
    openDialog('logoutConfirmation');
    expect(dispatch).toHaveBeenCalledWith({
      type: 'test/showLogoutConfirmation',
      payload: true,
    });

    dispatch.mockClear();
    openDialog('speechSettings');
    expect(dispatch).toHaveBeenCalledWith(updateDisplaySpeechSettingsModal(true));
  });

  it('no-ops for recorder, disabled feature, and unknown dialog requests', () => {
    setState({ recorder: true });
    openDialog('logoutConfirmation');
    openDialog('speechSettings');
    expect(dispatch).not.toHaveBeenCalled();

    setState({ transcriptionEnabled: false });
    openDialog('speechSettings');
    openDialog('unknown' as DialogId);
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('template selection', () => {
  const setTemplateFeatures = (templateFeatures?: Record<string, unknown>) => {
    hoisted.state.current.session.currentRoom.metadata.roomFeatures.templateFeatures =
      templateFeatures;
  };

  it('dispatches only the selected template id', async () => {
    setTemplateFeatures({ templateId: 'acme', revision: '42' });
    await switchTemplate('acme');

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({
      type: 'test/updateSelectedTemplateId',
      payload: 'acme',
    });
  });

  it('dispatches the selected template id when TemplateFeatures is absent', async () => {
    await switchTemplate('acme');

    expect(dispatch).toHaveBeenCalledWith({
      type: 'test/updateSelectedTemplateId',
      payload: 'acme',
    });
  });

  it('ignores unknown template ids', async () => {
    await switchTemplate('missing');
    await switchTemplate('');

    expect(dispatch).not.toHaveBeenCalled();
  });

  it('no-ops when runtime changes are disabled or a non-admin is locked, but allows admins to preview', async () => {
    setTemplateFeatures({ templateId: 'acme', revision: '1', disableRuntimeChange: true });
    await switchTemplate('acme');
    expect(dispatch).not.toHaveBeenCalled();

    setState({ admin: false });
    setTemplateFeatures({ templateId: 'acme', revision: '1', lockForUsers: true });
    await switchTemplate('acme');
    expect(dispatch).not.toHaveBeenCalled();

    setState({ admin: true });
    setTemplateFeatures({ templateId: 'acme', revision: '1', lockForUsers: true });
    await switchTemplate('acme');
    expect(dispatch).toHaveBeenCalledWith({
      type: 'test/updateSelectedTemplateId',
      payload: 'acme',
    });
  });

  it('no-ops for recorders', async () => {
    setState({ recorder: true });
    await switchTemplate('acme');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('sends an authoritative template update request without optimistic metadata changes', async () => {
    const response = commonResponse(true, 'notifications.success');

    sendAPIRequest.mockResolvedValueOnce(response);
    const result = await updateRoomTemplate('acme');

    const call = sendAPIRequest.mock.calls[0];
    expect(call[0]).toBe('updateRoomTemplate');
    expect(call[2]).toBe(false);
    expect(call[3]).toBe('application/protobuf');
    expect(call[4]).toBe('arraybuffer');
    expect(fromBinary(UpdateRoomTemplateReqSchema, call[1]).templateId).toBe('acme');
    expect(fromBinary(UpdateRoomTemplateReqSchema, call[1]).roomId).toBe('');
    expect(result?.status).toBe(true);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('does not send updates for unknown template ids', async () => {
    await expect(updateRoomTemplate('missing')).resolves.toBeUndefined();
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('shared notepad toggle', () => {
  it('delegates room-wide toggles to the Stage Coordinator', async () => {
    const result = await toggleSharedNotepad();

    expect(result.status).toBe(true);
    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    const body = fromBinary(ChangeVisibilityResSchema, sendAPIRequest.mock.calls[0][1]);
    expect(body.visibleNotepad).toBe(true);
  });

  it('reopens a docked pad panel before hiding it', async () => {
    setState({ docked: true, activeNotepad: true, visibleNotepad: true, activeSidePanel: 'CHAT' });

    await expect(toggleSharedNotepad()).resolves.toEqual({ status: true, msg: '' });
    expect(dispatch).toHaveBeenCalledWith(setActiveSidePanel('SHARED_NOTEPAD'));
    expect(sendAPIRequest).not.toHaveBeenCalled();
  });

  it('keeps central AI-workspace toggling local', async () => {
    setState({ aiAgent: true, whiteboardAllow: false, activeNotepad: false });

    await expect(toggleSharedNotepad()).resolves.toEqual({ status: true, msg: '' });
    expect(dispatch).toHaveBeenCalledWith(updateIsActiveSharedNotePad(true));
    expect(sendAPIRequest).not.toHaveBeenCalled();
  });

  it('warns instead of closing a remote presenter pad in progress', async () => {
    setState({
      presenter: false,
      activeNotepad: true,
      visibleNotepad: true,
      activeSidePanel: 'PARTICIPANTS',
    });

    await expect(toggleSharedNotepad()).resolves.toEqual({ status: false, msg: '' });
    expect(dispatch).toHaveBeenCalledWith({
      type: 'test/notify',
      payload: { message: 'footer.notice.notepad-in-progress', typeOption: 'warning' },
    });
    expect(sendAPIRequest).not.toHaveBeenCalled();
  });

  it('rejects disabled features and recorder interaction', async () => {
    setState({ notepadEnabled: false });
    await expect(toggleSharedNotepad()).resolves.toEqual({ status: false, msg: '' });

    setState({ recorder: true });
    await expect(toggleSharedNotepad()).resolves.toEqual({ status: false, msg: '' });

    expect(dispatch).not.toHaveBeenCalled();
    expect(sendAPIRequest).not.toHaveBeenCalled();
  });
});
