import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  ChangeVisibilityResSchema,
  CommonResponseSchema,
  ExternalDisplayLinkReqSchema,
  ExternalDisplayLinkTask,
  ExternalMediaPlayerReqSchema,
  ExternalMediaPlayerTask,
} from 'plugnmeet-protocol-js';

const hoisted = vi.hoisted(() => ({
  sendAPIRequest: vi.fn(),
  dispatch: vi.fn(),
  state: { current: {} as Record<string, any> },
}));

vi.mock('../../../helpers/api/plugNmeetAPI', () => ({ default: hoisted.sendAPIRequest }));
vi.mock('../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));
vi.mock('../../../store', () => ({
  store: {
    getState: () => hoisted.state.current,
    dispatch: hoisted.dispatch,
  },
}));
vi.mock('../../../store/slices/bottomIconsActivitySlice', () => ({
  updateIsActiveWhiteboard: (payload: boolean) => ({ type: 'stage/whiteboard', payload }),
  updateIsActiveSharedNotePad: (payload: boolean) => ({ type: 'stage/notepad', payload }),
}));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: (payload: unknown) => ({ type: 'stage/notify', payload }),
}));
vi.mock('../../../store/slices/participantSlice', () => ({
  participantsSelector: {
    selectById: (state: Record<string, any>, userId: string) => state.participants?.[userId],
    selectAll: (state: Record<string, any>) => state.participants ?? [],
  },
}));

import {
  hideWhiteboardForLocalScreenShare,
  reconcileSharedNotepadStage,
  reconcileWhiteboardStage,
  resetStageCoordinatorForTests,
  resolveStagePrecedence,
  setSharedNotepadActive,
  setWhiteboardActive,
  startDisplayExternalLink,
  startExternalMediaPlayer,
} from '../stageCoordinator';

const { sendAPIRequest, dispatch } = hoisted;

const commonResponse = (status: boolean, msg = 'ok') =>
  toBinary(CommonResponseSchema, create(CommonResponseSchema, { status, msg }));

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

interface StateOptions {
  isAdmin?: boolean;
  isPresenter?: boolean;
  isRecorder?: boolean;
  isActiveWhiteboard?: boolean;
  isActiveSharedNotePad?: boolean;
  isActiveScreenshare?: boolean;
  whiteboard?: { isAllow?: boolean; visible?: boolean };
  notepad?: { isAllow?: boolean; isActive?: boolean; visible?: boolean };
  aiControlled?: boolean;
}

const setState = ({
  isAdmin = true,
  isPresenter = true,
  isRecorder = false,
  isActiveWhiteboard = false,
  isActiveSharedNotePad = false,
  isActiveScreenshare = false,
  whiteboard = {},
  notepad = {},
  aiControlled = false,
}: StateOptions = {}) => {
  hoisted.state.current = {
    session: {
      currentUser: {
        userId: 'me',
        isRecorder,
        metadata: { isAdmin, isPresenter },
      },
      currentRoom: {
        roomId: 'room-1',
        metadata: {
          roomFeatures: {
            whiteboardFeatures: {
              isAllow: whiteboard.isAllow ?? true,
              visible: whiteboard.visible ?? false,
            },
            sharedNotePadFeatures: {
              isAllow: notepad.isAllow ?? true,
              isActive: notepad.isActive ?? true,
              visible: notepad.visible ?? false,
            },
            externalMediaPlayerFeatures: { isAllow: true, isActive: false },
            displayExternalLinkFeatures: { isAllow: true, isActive: false },
            insightsFeatures: { aiAgentFeatures: { isAllow: false } },
          },
        },
      },
    },
    participants: {
      me: { userId: 'me', metadata: { isPresenter } },
    },
    aiAgent: { agent: aiControlled ? { sessionId: 'agent-session' } : null },
    bottomIconsActivity: {
      isActiveWhiteboard,
      isActiveSharedNotePad,
      isActiveScreenshare,
    },
  };
};

const whiteboardMetadata = () =>
  hoisted.state.current.session.currentRoom.metadata.roomFeatures.whiteboardFeatures;
const notepadMetadata = () =>
  hoisted.state.current.session.currentRoom.metadata.roomFeatures.sharedNotePadFeatures;

const sentBody = (schema: any, index = -1): any => {
  const calls = sendAPIRequest.mock.calls;
  const call = index === -1 ? calls[calls.length - 1] : calls[index];
  return fromBinary(schema, call[1] as Uint8Array);
};

beforeEach(() => {
  vi.clearAllMocks();
  sendAPIRequest.mockReset();
  resetStageCoordinatorForTests();
  setState();
  sendAPIRequest.mockResolvedValue(commonResponse(true));
});

describe('resolveStagePrecedence', () => {
  it('applies Screen Share > Whiteboard > External Media > External Link > Central Notepad', () => {
    const all: Parameters<typeof resolveStagePrecedence>[0] = {
      hasScreenShareSubscribers: true,
      isActiveWhiteboard: true,
      isActiveExternalMediaPlayer: true,
      isActiveDisplayExternalLink: true,
      isActiveCentralNotepad: true,
    };

    expect(resolveStagePrecedence(all)).toEqual({
      showScreenShare: true,
      showWhiteboard: false,
      showExternalMediaPlayer: false,
      showDisplayExternalLink: false,
      showCentralNotepad: false,
    });
    expect(resolveStagePrecedence({ ...all, hasScreenShareSubscribers: false })).toEqual({
      showScreenShare: false,
      showWhiteboard: true,
      showExternalMediaPlayer: false,
      showDisplayExternalLink: false,
      showCentralNotepad: false,
    });
    expect(
      resolveStagePrecedence({
        ...all,
        hasScreenShareSubscribers: false,
        isActiveWhiteboard: false,
      }),
    ).toEqual({
      showScreenShare: false,
      showWhiteboard: false,
      showExternalMediaPlayer: true,
      showDisplayExternalLink: false,
      showCentralNotepad: false,
    });
    expect(
      resolveStagePrecedence({
        ...all,
        hasScreenShareSubscribers: false,
        isActiveWhiteboard: false,
        isActiveExternalMediaPlayer: false,
      }),
    ).toEqual({
      showScreenShare: false,
      showWhiteboard: false,
      showExternalMediaPlayer: false,
      showDisplayExternalLink: true,
      showCentralNotepad: false,
    });
    expect(
      resolveStagePrecedence({
        ...all,
        hasScreenShareSubscribers: false,
        isActiveWhiteboard: false,
        isActiveExternalMediaPlayer: false,
        isActiveDisplayExternalLink: false,
      }),
    ).toEqual({
      showScreenShare: false,
      showWhiteboard: false,
      showExternalMediaPlayer: false,
      showDisplayExternalLink: false,
      showCentralNotepad: true,
    });
    expect(
      resolveStagePrecedence({
        hasScreenShareSubscribers: false,
        isActiveWhiteboard: false,
        isActiveExternalMediaPlayer: false,
        isActiveDisplayExternalLink: false,
        isActiveCentralNotepad: false,
      }),
    ).toEqual({
      showScreenShare: false,
      showWhiteboard: false,
      showExternalMediaPlayer: false,
      showDisplayExternalLink: false,
      showCentralNotepad: false,
    });
  });
});

describe('whiteboard stage intent', () => {
  it('does not mutate state before the request succeeds and ignores only its own in-flight echo', async () => {
    const request = deferred<Uint8Array>();
    sendAPIRequest.mockReturnValue(request.promise);

    const resultPromise = setWhiteboardActive(true);

    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    const body = sentBody(ChangeVisibilityResSchema);
    expect(body.roomId).toBe('room-1');
    expect(body.visibleWhiteBoard).toBe(true);
    expect(dispatch).not.toHaveBeenCalled();

    whiteboardMetadata().visible = true;
    reconcileWhiteboardStage();
    expect(dispatch).not.toHaveBeenCalled();

    request.resolve(commonResponse(true));
    await expect(resultPromise).resolves.toEqual({ status: true, msg: 'ok' });
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: true });
  });

  it('leaves local and room state unchanged when the request fails', async () => {
    const request = deferred<Uint8Array>();
    sendAPIRequest.mockReturnValue(request.promise);

    const resultPromise = setWhiteboardActive(true);
    request.resolve(commonResponse(false, 'room.errors.only-admin'));

    await expect(resultPromise).resolves.toEqual({
      status: false,
      msg: 'room.errors.only-admin',
    });
    expect(dispatch).not.toHaveBeenCalled();
    expect(whiteboardMetadata().visible).toBe(false);
  });

  it('blocks human changeVisibility while the AI agent controls the workspace', async () => {
    setState({ aiControlled: true });

    const result = await setWhiteboardActive(true);

    expect(result.status).toBe(false);
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('blocks the whiteboard while local screen sharing is active', async () => {
    setState({ isActiveScreenshare: true });

    const result = await setWhiteboardActive(true);

    expect(result.status).toBe(false);
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('opens a participant local board while the presenter board is closed', async () => {
    setState({ isAdmin: false, isPresenter: false, whiteboard: { visible: false } });

    const result = await setWhiteboardActive(true);

    expect(result).toEqual({ status: true, msg: '' });
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: true });
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'stage/notify' }));
    expect(whiteboardMetadata().visible).toBe(false);
  });

  it('opens a participant local board while the presenter board is already open', async () => {
    setState({
      isAdmin: true,
      isPresenter: false,
      whiteboard: { visible: true },
    });

    const result = await setWhiteboardActive(true);

    expect(result).toEqual({ status: true, msg: '' });
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: true });
    expect(whiteboardMetadata().visible).toBe(true);
  });

  it('closes a participant local board without touching the visible presenter board', async () => {
    setState({
      isAdmin: false,
      isPresenter: false,
      isActiveWhiteboard: true,
      whiteboard: { visible: true },
    });

    const result = await setWhiteboardActive(false);

    expect(result).toEqual({ status: true, msg: '' });
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: false });
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'stage/notify' }));
    expect(whiteboardMetadata().visible).toBe(true);
  });

  it('keeps a participant local close until the next presenter visibility transition', async () => {
    setState({
      isAdmin: false,
      isPresenter: false,
      isActiveWhiteboard: true,
      whiteboard: { visible: true },
    });
    reconcileWhiteboardStage();
    expect(dispatch).not.toHaveBeenCalled();

    await setWhiteboardActive(false);
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: false });
    hoisted.state.current.bottomIconsActivity.isActiveWhiteboard = false;
    dispatch.mockClear();

    // Reconciliation only runs on real `visible` transitions (the hook keys on primitive
    // metadata), so a presenter-driven close keeps the board hidden and the next open wins.
    whiteboardMetadata().visible = false;
    reconcileWhiteboardStage();
    expect(dispatch).not.toHaveBeenCalled();

    whiteboardMetadata().visible = true;
    reconcileWhiteboardStage();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: true });
  });

  it('reopens a locally closed board once the participant controls room visibility', async () => {
    setState({
      isAdmin: false,
      isPresenter: false,
      isActiveWhiteboard: true,
      whiteboard: { visible: true },
    });
    reconcileWhiteboardStage();

    await setWhiteboardActive(false);
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: false });
    hoisted.state.current.bottomIconsActivity.isActiveWhiteboard = false;
    dispatch.mockClear();

    const session = hoisted.state.current.session.currentUser.metadata;
    session.isAdmin = true;
    session.isPresenter = true;
    hoisted.state.current.participants.me.metadata.isPresenter = true;

    // The request already matches the visible room board, so no request is sent and the
    // controller must still reopen the board it closed a moment ago as a participant.
    await expect(setWhiteboardActive(true)).resolves.toEqual({ status: true, msg: '' });
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: true });
  });

  it('overrides a locally closed board when the presenter opens it', () => {
    setState({ isAdmin: false, isPresenter: false, whiteboard: { visible: false } });
    reconcileWhiteboardStage();
    expect(dispatch).not.toHaveBeenCalled();

    whiteboardMetadata().visible = true;
    reconcileWhiteboardStage();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: true });
  });

  it('overrides a locally open board when the presenter closes it', () => {
    setState({ isAdmin: false, isPresenter: false, whiteboard: { visible: true } });
    reconcileWhiteboardStage();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: true });
    hoisted.state.current.bottomIconsActivity.isActiveWhiteboard = true;
    dispatch.mockClear();

    whiteboardMetadata().visible = false;
    reconcileWhiteboardStage();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: false });
  });

  it('sends a presenter close request instead of toggling locally', async () => {
    setState({ isActiveWhiteboard: true, whiteboard: { visible: true } });

    await setWhiteboardActive(false);

    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    expect(sentBody(ChangeVisibilityResSchema).visibleWhiteBoard).toBe(false);
  });

  it('blocks a participant local toggle while the AI agent controls the workspace', async () => {
    setState({ isAdmin: false, isPresenter: false, aiControlled: true });

    const result = await setWhiteboardActive(true);

    expect(result).toEqual({ status: false, msg: '' });
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('dedupes a matching in-flight request', async () => {
    const request = deferred<Uint8Array>();
    sendAPIRequest.mockReturnValue(request.promise);

    const first = setWhiteboardActive(true);
    const second = setWhiteboardActive(true);

    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    request.resolve(commonResponse(true));
    await expect(first).resolves.toEqual({ status: true, msg: 'ok' });
    await expect(second).resolves.toEqual({ status: true, msg: '' });
  });

  it('reconciles unrelated remote metadata while a request is in flight', async () => {
    setState({ isActiveWhiteboard: true, whiteboard: { visible: false } });
    const request = deferred<Uint8Array>();
    sendAPIRequest.mockReturnValue(request.promise);

    const resultPromise = setWhiteboardActive(true);
    reconcileWhiteboardStage();

    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: false });

    request.resolve(commonResponse(false, 'room.errors.only-admin'));
    await resultPromise;
  });

  it('keeps concurrent conflicting requests reconciling from metadata', async () => {
    const first = deferred<Uint8Array>();
    const second = deferred<Uint8Array>();
    sendAPIRequest.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const firstPromise = setWhiteboardActive(true);
    whiteboardMetadata().visible = true;
    const secondPromise = setWhiteboardActive(false);

    expect(sendAPIRequest).toHaveBeenCalledTimes(2);
    expect(sentBody(ChangeVisibilityResSchema, 0).visibleWhiteBoard).toBe(true);
    expect(sentBody(ChangeVisibilityResSchema, 1).visibleWhiteBoard).toBe(false);

    first.resolve(commonResponse(true));
    await firstPromise;
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: true });
    hoisted.state.current.bottomIconsActivity.isActiveWhiteboard = true;

    whiteboardMetadata().visible = false;
    second.resolve(commonResponse(true));
    await secondPromise;
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: false });
  });
});

describe('shared notepad stage intent', () => {
  it('does not mutate before success and reconciles from metadata after success', async () => {
    const request = deferred<Uint8Array>();
    sendAPIRequest.mockReturnValue(request.promise);

    const resultPromise = setSharedNotepadActive(true);

    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    expect(sentBody(ChangeVisibilityResSchema).visibleNotepad).toBe(true);
    expect(dispatch).not.toHaveBeenCalled();

    notepadMetadata().visible = true;
    reconcileSharedNotepadStage();
    expect(dispatch).not.toHaveBeenCalled();

    request.resolve(commonResponse(true));
    await resultPromise;
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/notepad', payload: true });
  });

  it('leaves state unchanged when the request fails', async () => {
    const request = deferred<Uint8Array>();
    sendAPIRequest.mockReturnValue(request.promise);

    const resultPromise = setSharedNotepadActive(true);
    request.resolve(commonResponse(false, 'room.errors.only-admin'));

    await expect(resultPromise).resolves.toEqual({
      status: false,
      msg: 'room.errors.only-admin',
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('blocks human changeVisibility while the AI agent controls the workspace', async () => {
    setState({ aiControlled: true });

    const result = await setSharedNotepadActive(true);

    expect(result.status).toBe(false);
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('lets a non-presenter toggle only the local pad', async () => {
    setState({ isPresenter: false });

    const result = await setSharedNotepadActive(true);

    expect(result.status).toBe(true);
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith({ type: 'stage/notepad', payload: true });
  });
});

describe('external media and display link stage starts', () => {
  it('keeps the modal outcome on primary failure with no whiteboard mutation or secondary request', async () => {
    setState({ whiteboard: { visible: true }, isActiveWhiteboard: true });
    sendAPIRequest.mockResolvedValue(commonResponse(false, 'room.errors.invalid-url'));

    const result = await startExternalMediaPlayer('https://example.com/video.mp4');

    expect(result).toEqual({ status: false, msg: 'room.errors.invalid-url' });
    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    expect(sendAPIRequest.mock.calls[0][0]).toBe('externalMediaPlayer');
    const body = sentBody(ExternalMediaPlayerReqSchema);
    expect(body.task).toBe(ExternalMediaPlayerTask.START_PLAYBACK);
    expect(body.url).toBe('https://example.com/video.mp4');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('orders external media start before hiding a visible whiteboard, regardless of presenter', async () => {
    setState({
      isPresenter: false,
      whiteboard: { visible: true },
      isActiveWhiteboard: true,
    });
    sendAPIRequest
      .mockResolvedValueOnce(commonResponse(true))
      .mockResolvedValueOnce(commonResponse(true));

    const result = await startExternalMediaPlayer('https://example.com/video.mp4');
    await vi.waitFor(() => expect(sendAPIRequest).toHaveBeenCalledTimes(2));

    expect(result.status).toBe(true);
    expect(sendAPIRequest.mock.calls[0][0]).toBe('externalMediaPlayer');
    expect(sendAPIRequest.mock.calls[1][0]).toBe('changeVisibility');
    const visibility = sentBody(ChangeVisibilityResSchema, 1);
    expect(visibility.roomId).toBe('room-1');
    expect(visibility.visibleWhiteBoard).toBe(false);
  });

  it('ignores the matching in-flight echo for the secondary whiteboard hide and reconciles after completion', async () => {
    setState({ whiteboard: { visible: true }, isActiveWhiteboard: true });
    const hideRequest = deferred<Uint8Array>();
    sendAPIRequest
      .mockResolvedValueOnce(commonResponse(true))
      .mockReturnValueOnce(hideRequest.promise);

    const result = await startExternalMediaPlayer('https://example.com/video.mp4');
    await vi.waitFor(() => expect(sendAPIRequest).toHaveBeenCalledTimes(2));

    expect(result.status).toBe(true);
    expect(sendAPIRequest.mock.calls[1][0]).toBe('changeVisibility');
    expect(sentBody(ChangeVisibilityResSchema, 1).visibleWhiteBoard).toBe(false);

    whiteboardMetadata().visible = false;
    reconcileWhiteboardStage();
    expect(dispatch).not.toHaveBeenCalled();

    hideRequest.resolve(commonResponse(true));
    await vi.waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: false }),
    );
  });

  it('skips the secondary hide when the whiteboard is already hidden', async () => {
    setState({ whiteboard: { visible: false } });

    const result = await startExternalMediaPlayer('https://example.com/video.mp4');
    await Promise.resolve();

    expect(result.status).toBe(true);
    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
  });

  it('keeps the started feature on secondary failure and reports it without undoing', async () => {
    setState({ whiteboard: { visible: true }, isActiveWhiteboard: true });
    sendAPIRequest
      .mockResolvedValueOnce(commonResponse(true))
      .mockResolvedValueOnce(commonResponse(false, 'room.errors.only-admin'));

    const result = await startExternalMediaPlayer('https://example.com/video.mp4');

    expect(result).toEqual({ status: true, msg: 'ok' });
    await vi.waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith({
        type: 'stage/notify',
        payload: { message: 'room.errors.only-admin', typeOption: 'error' },
      }),
    );
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'stage/whiteboard', payload: false });
  });

  it('orders display link start before hiding a visible whiteboard and keeps primary failure side-effect free', async () => {
    setState({ whiteboard: { visible: true } });
    sendAPIRequest.mockResolvedValueOnce(commonResponse(false, 'room.errors.invalid-url'));

    const failed = await startDisplayExternalLink('https://example.com/page');
    expect(failed.status).toBe(false);
    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    expect(sentBody(ExternalDisplayLinkReqSchema).task).toBe(
      ExternalDisplayLinkTask.START_EXTERNAL_LINK,
    );

    vi.clearAllMocks();
    setState({ whiteboard: { visible: true } });
    sendAPIRequest
      .mockResolvedValueOnce(commonResponse(true))
      .mockResolvedValueOnce(commonResponse(true));

    const started = await startDisplayExternalLink('https://example.com/page');
    await vi.waitFor(() => expect(sendAPIRequest).toHaveBeenCalledTimes(2));

    expect(started.status).toBe(true);
    expect(sendAPIRequest.mock.calls[0][0]).toBe('externalDisplayLink');
    expect(sendAPIRequest.mock.calls[1][0]).toBe('changeVisibility');
    expect(sentBody(ChangeVisibilityResSchema, 1).visibleWhiteBoard).toBe(false);
  });

  it('does not send a secondary human changeVisibility while AI controls the workspace', async () => {
    setState({
      aiControlled: true,
      whiteboard: { visible: true },
      isActiveWhiteboard: true,
    });
    sendAPIRequest.mockResolvedValue(commonResponse(true));

    await startExternalMediaPlayer('https://example.com/video.mp4');
    await Promise.resolve();

    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    expect(sendAPIRequest.mock.calls[0][0]).toBe('externalMediaPlayer');
  });
});

describe('local screen share stage effects', () => {
  it('hides the whiteboard only when the local sharer controls it and it is visible', async () => {
    setState({ whiteboard: { visible: true } });

    await hideWhiteboardForLocalScreenShare();

    expect(sendAPIRequest).toHaveBeenCalledTimes(1);
    expect(sentBody(ChangeVisibilityResSchema).visibleWhiteBoard).toBe(false);
  });

  it('leaves room whiteboard state alone for a non-controlling sharer', async () => {
    setState({ isAdmin: false, isPresenter: false, whiteboard: { visible: true } });

    const result = await hideWhiteboardForLocalScreenShare();

    expect(result.status).toBe(true);
    expect(sendAPIRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('does not hide the whiteboard while AI controls the workspace or it is already hidden', async () => {
    setState({ aiControlled: true, whiteboard: { visible: true } });
    await hideWhiteboardForLocalScreenShare();
    expect(sendAPIRequest).not.toHaveBeenCalled();

    setState({ whiteboard: { visible: false } });
    await hideWhiteboardForLocalScreenShare();
    expect(sendAPIRequest).not.toHaveBeenCalled();
  });
});
