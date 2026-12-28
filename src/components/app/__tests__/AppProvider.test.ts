// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => {
  const state: {
    session: {
      currentUser?: {
        isRecorder?: boolean;
        metadata?: {
          waitForApproval?: boolean;
          lockSettings?: { lockMicrophone?: boolean; lockWebcam?: boolean };
          waitingQueueInfo?: { position?: number };
        };
      };
      currentRoom: {
        roomId: string;
        metadata?: {
          roomFeatures?: {
            waitingRoomFeatures?: { isActive?: boolean; waitingRoomMsg?: string };
          };
        };
      };
      isStartup: boolean;
    };
    roomSettings: { selectedWebcamResolution: string };
  } = {
    session: {
      currentRoom: { roomId: 'room-1', metadata: { roomFeatures: {} } },
      isStartup: true,
    },
    roomSettings: { selectedWebcamResolution: 'hd720' },
  };

  return {
    state,
    dispatch: vi.fn(),
    requestMediaServerData: vi.fn(),
    openConnection: vi.fn(),
    onRoomReady: vi.fn(),
    hasSkipOnce: false,
    consumeSkipOnce: vi.fn(),
    config: {} as Record<string, unknown>,
    isAIAgentSessionRoom: vi.fn(() => false),
    isAutoPerUserAISessionRoom: vi.fn(() => false),
  };
});

vi.mock('../../../store', () => ({
  store: { getState: () => h.state },
  useAppDispatch: () => h.dispatch,
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
}));
vi.mock('../../../store/slices/sessionSlice', () => ({
  toggleStartup: vi.fn((value: boolean) => ({ type: 'session/toggleStartup', payload: value })),
}));
vi.mock('../../../helpers/nats', () => ({
  getNatsConn: () => ({ requestMediaServerData: h.requestMediaServerData }),
}));
vi.mock('../../../helpers/utils', () => ({
  getConfigValue: (key: string, defaultValue: unknown) =>
    key in h.config ? h.config[key] : defaultValue,
}));
vi.mock('../../../helpers/aiAgentSession', () => ({
  isAIAgentSessionRoom: () => h.isAIAgentSessionRoom(),
  isAutoPerUserAISessionRoom: () => h.isAutoPerUserAISessionRoom(),
}));
vi.mock('../../../engine/controllers/landing/skipLandingOnce', () => ({
  hasSkipLandingOnce: () => h.hasSkipOnce,
  consumeSkipLandingOnce: () => {
    const value = h.hasSkipOnce;
    h.hasSkipOnce = false;
    h.consumeSkipOnce(value);
    return value;
  },
}));

import { AppProvider, shouldSkipLanding, useAppContext } from '../AppProvider';
import type { AppContextValue } from '../AppProvider';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;
let latestFlow: AppContextValue | undefined;

const Probe = () => {
  const flow = useAppContext();
  useEffect(() => {
    latestFlow = flow;
  }, [flow]);
  return createElement('div');
};

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const render = async (
  status: 'loading' | 'ready' | 'media-server-conn-established' | 'room-ready',
  strict = false,
) => {
  const tree = createElement(
    AppProvider,
    {
      roomConnectionStatus: status,
      openConnection: h.openConnection,
      onRoomReady: h.onRoomReady,
    },
    createElement(Probe),
  );
  await act(async () => {
    root?.render(strict ? createElement(StrictMode, null, tree) : tree);
  });
  await flush();
};

const setNormalUser = (waitForApproval = false) => {
  h.state.session.currentUser = {
    isRecorder: false,
    metadata: { waitForApproval },
  };
  h.state.session.currentRoom = {
    roomId: 'room-1',
    metadata: { roomFeatures: { waitingRoomFeatures: { isActive: false } } },
  };
};

const setAutoWaitingAISession = (waitForApproval: boolean) => {
  h.isAutoPerUserAISessionRoom.mockReturnValue(true);
  setNormalUser(waitForApproval);
};

beforeEach(() => {
  latestFlow = undefined;
  h.dispatch.mockReset();
  h.requestMediaServerData.mockReset();
  h.openConnection.mockReset();
  h.onRoomReady.mockReset();
  h.hasSkipOnce = false;
  h.consumeSkipOnce.mockReset();
  h.config = {};
  h.isAIAgentSessionRoom.mockReset().mockReturnValue(false);
  h.isAutoPerUserAISessionRoom.mockReset().mockReturnValue(false);
  h.state.session = {
    currentRoom: { roomId: 'room-1', metadata: { roomFeatures: {} } },
    isStartup: true,
  };
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  root = null;
  container.remove();
});

describe('shouldSkipLanding', () => {
  it('skips for disabled landing, one-shot, and AI session rooms', () => {
    expect(shouldSkipLanding({ disableLandingPage: true })).toBe(true);
    expect(shouldSkipLanding({ skipLandingOnce: true })).toBe(true);
    expect(shouldSkipLanding({ aiAgentSessionRoom: true })).toBe(true);
    expect(shouldSkipLanding({ autoPerUserAISessionRoom: true })).toBe(true);
  });

  it('never skips the recorder or waiting-room users', () => {
    expect(
      shouldSkipLanding({
        isRecorder: true,
        disableLandingPage: true,
        skipLandingOnce: true,
        aiAgentSessionRoom: true,
      }),
    ).toBe(false);
    expect(
      shouldSkipLanding({
        waitingRoomActive: true,
        disableLandingPage: true,
      }),
    ).toBe(false);
    expect(
      shouldSkipLanding({
        waitForApproval: true,
        skipLandingOnce: true,
      }),
    ).toBe(false);
  });

  it('does not skip by default', () => {
    expect(shouldSkipLanding({})).toBe(false);
  });
});

describe('AppProvider', () => {
  it('does not compute skip rules before initial data is ready and consumes one-shot once', async () => {
    setNormalUser();
    h.hasSkipOnce = true;

    await render('loading');
    expect(latestFlow?.skipLanding).toBeUndefined();
    expect(h.consumeSkipOnce).not.toHaveBeenCalled();
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    await render('ready');
    expect(latestFlow?.skipLanding).toBe(true);
    expect(latestFlow?.joinRequested).toBe(true);
    expect(latestFlow?.phase).toBe('connecting');
    expect(h.consumeSkipOnce).toHaveBeenCalledTimes(1);
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);

    await render('ready');
    expect(h.consumeSkipOnce).toHaveBeenCalledTimes(1);
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('consumes the one-shot only once under StrictMode', async () => {
    setNormalUser();
    h.hasSkipOnce = true;

    await render('ready', true);

    expect(latestFlow?.skipLanding).toBe(true);
    expect(h.consumeSkipOnce).toHaveBeenCalledTimes(1);
  });

  it('keeps normal waiting users on setup until they join, then requests after approval', async () => {
    setNormalUser(true);

    await render('ready');
    expect(latestFlow?.skipLanding).toBe(false);
    expect(latestFlow?.joinRequested).toBe(false);
    expect(latestFlow?.phase).toBe('idle');
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    await act(async () => {
      latestFlow?.requestJoin();
    });
    await flush();

    expect(latestFlow?.joinRequested).toBe(true);
    expect(latestFlow?.phase).toBe('waiting');
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    h.state.session.currentUser!.metadata!.waitForApproval = false;
    await render('ready');

    expect(latestFlow?.phase).toBe('connecting');
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('enters the waiting room immediately for auto-waiting AI sessions and requests after approval', async () => {
    setAutoWaitingAISession(true);

    await render('ready');
    expect(latestFlow?.phase).toBe('waiting');
    expect(latestFlow?.joinRequested).toBe(true);
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    h.state.session.currentUser!.metadata!.waitForApproval = false;
    await render('ready');

    expect(latestFlow?.phase).toBe('connecting');
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('requests media only after joining and handles media/room ready transitions without Landing mounted', async () => {
    setNormalUser(false);

    await render('ready');
    expect(latestFlow?.phase).toBe('idle');
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    await act(async () => {
      latestFlow?.requestJoin();
    });
    await flush();

    expect(latestFlow?.phase).toBe('connecting');
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);

    await render('media-server-conn-established');
    expect(latestFlow?.phase).toBe('finalizing');

    await render('room-ready');
    expect(latestFlow?.phase).toBe('idle');
    expect(h.dispatch).toHaveBeenCalledWith({
      type: 'session/toggleStartup',
      payload: false,
    });
    expect(h.onRoomReady).toHaveBeenCalledTimes(1);
  });
});
