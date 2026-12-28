// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => {
  const state: {
    session: {
      currentUser?: {
        isRecorder?: boolean;
        metadata?: {
          waitForApproval?: boolean;
          isAdmin?: boolean;
          lockSettings?: { lockMicrophone?: boolean; lockWebcam?: boolean };
          waitingQueueInfo?: { position?: number };
        };
      };
      currentRoom: {
        roomId: string;
        metadata?: {
          roomFeatures?: {
            allowWebcams?: boolean;
            adminOnlyWebcams?: boolean;
            waitingRoomFeatures?: { isActive?: boolean; waitingRoomMsg?: string };
          };
        };
      };
      isStartup: boolean;
    };
    roomSettings: { selectedWebcamResolution: string };
  } = {
    session: {
      currentRoom: {
        roomId: 'room-1',
        metadata: { roomFeatures: { allowWebcams: true, waitingRoomFeatures: {} } },
      },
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
    isHybrid: false,
    hasSkipOnce: false,
    consumeSkipOnce: vi.fn(),
    isAIAgentSessionRoom: vi.fn(() => false),
    isAutoPerUserAISessionRoom: vi.fn(() => false),
    toast: vi.fn(),
    mediaDevices: {
      audioDevices: [{ id: 'mic-1', label: 'Mic 1' }],
      videoDevices: [{ id: 'cam-1', label: 'Cam 1' }],
      selectedAudioDevice: 'mic-1',
      selectedVideoDevice: 'cam-1',
      setAudioDevices: vi.fn(),
      setVideoDevices: vi.fn(),
      setSelectedAudioDevice: vi.fn(),
      setSelectedVideoDevice: vi.fn(),
      enableMediaDevices: vi.fn(async () => {}),
      disableWebcam: vi.fn(),
      disableMic: vi.fn(),
    },
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { dir: () => 'ltr', language: 'en' },
  }),
}));
vi.mock('react-toastify', () => ({ toast: h.toast }));
vi.mock('../../../store', () => ({
  store: { getState: () => h.state },
  useAppDispatch: () => h.dispatch,
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
}));
vi.mock('../../../store/slices/sessionSlice', () => ({
  toggleStartup: vi.fn((value: boolean) => ({ type: 'session/toggleStartup', payload: value })),
}));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  addAudioDevices: vi.fn((value: unknown) => ({
    type: 'roomSettings/addAudioDevices',
    payload: value,
  })),
  addVideoDevices: vi.fn((value: unknown) => ({
    type: 'roomSettings/addVideoDevices',
    payload: value,
  })),
  updateSelectedAudioDevice: vi.fn((value: unknown) => ({
    type: 'roomSettings/updateSelectedAudioDevice',
    payload: value,
  })),
  updateSelectedVideoDevice: vi.fn((value: unknown) => ({
    type: 'roomSettings/updateSelectedVideoDevice',
    payload: value,
  })),
  addSelfInsertedE2EESecretKey: vi.fn((value: unknown) => ({
    type: 'roomSettings/addSelfInsertedE2EESecretKey',
    payload: value,
  })),
}));
vi.mock('../../../helpers/nats', () => ({
  getNatsConn: () => ({ requestMediaServerData: h.requestMediaServerData }),
}));
vi.mock('../../../helpers/utils', () => ({
  getConfigValue: (_key: string, defaultValue: unknown) => defaultValue,
}));
vi.mock('../../../helpers/aiAgentSession', () => ({
  isAIAgentSessionRoom: () => h.isAIAgentSessionRoom(),
  isAutoPerUserAISessionRoom: () => h.isAutoPerUserAISessionRoom(),
}));
vi.mock('../../../helpers/nativeBridge', () => ({
  isHybridMode: () => h.isHybrid,
}));
vi.mock('../../../engine/controllers/landing/useMediaDevices', () => ({
  useMediaDevices: () => h.mediaDevices,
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

import { AppProvider } from '../../../components/app/AppProvider';
import { DeviceSetupProvider } from '../landing/DeviceSetupProvider';
import { useDeviceSetupController } from '../landing/useDeviceSetupController';
import type { DeviceSetupController } from '../landing/useDeviceSetupController';
import { getJoinPromptKey, useLandingController } from '../landing/useLandingController';
import type { LandingController } from '../landing/useLandingController';
import { useWaitingRoomController } from '../landing/useWaitingRoomController';
import type { WaitingRoomController } from '../landing/useWaitingRoomController';
import InsertE2EEKey from '../../../components/extra-pages/InsertE2EEKey';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;
let latestDevice: DeviceSetupController | undefined;
let latestLanding: LandingController | undefined;
let latestWaiting: WaitingRoomController | undefined;

const Probe = () => {
  const device = useDeviceSetupController();
  const landing = useLandingController();
  const waiting = useWaitingRoomController();
  useEffect(() => {
    latestDevice = device;
    latestLanding = landing;
    latestWaiting = waiting;
  }, [device, landing, waiting]);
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
  status: 'loading' | 'ready' | 'media-server-conn-established' | 'insert-e2ee-key',
) => {
  await act(async () => {
    root?.render(
      createElement(
        AppProvider,
        {
          roomConnectionStatus: status,
          openConnection: h.openConnection,
          onRoomReady: h.onRoomReady,
        },
        createElement(DeviceSetupProvider, null, createElement(Probe)),
      ),
    );
  });
  await flush();
};

const renderE2EE = async () => {
  await act(async () => {
    root?.render(
      createElement(
        AppProvider,
        {
          roomConnectionStatus: 'insert-e2ee-key',
          openConnection: h.openConnection,
          onRoomReady: h.onRoomReady,
        },
        createElement(InsertE2EEKey),
      ),
    );
  });
  await flush();
};

const setState = () => {
  h.state.session = {
    currentUser: {
      isRecorder: false,
      metadata: {
        waitForApproval: false,
        isAdmin: false,
        lockSettings: {},
        waitingQueueInfo: { position: 0 },
      },
    },
    currentRoom: {
      roomId: 'room-1',
      metadata: {
        roomFeatures: {
          allowWebcams: true,
          adminOnlyWebcams: false,
          waitingRoomFeatures: { isActive: false, waitingRoomMsg: '' },
        },
      },
    },
    isStartup: true,
  };
  h.state.roomSettings = { selectedWebcamResolution: 'hd720' };
};

beforeEach(() => {
  latestDevice = undefined;
  latestLanding = undefined;
  latestWaiting = undefined;
  h.dispatch.mockReset();
  h.requestMediaServerData.mockReset();
  h.openConnection.mockReset();
  h.onRoomReady.mockReset();
  h.toast.mockReset();
  h.isHybrid = false;
  h.hasSkipOnce = false;
  h.consumeSkipOnce.mockReset();
  h.isAIAgentSessionRoom.mockReset().mockReturnValue(false);
  h.isAutoPerUserAISessionRoom.mockReset().mockReturnValue(false);
  h.mediaDevices.audioDevices = [{ id: 'mic-1', label: 'Mic 1' }];
  h.mediaDevices.videoDevices = [{ id: 'cam-1', label: 'Cam 1' }];
  h.mediaDevices.selectedAudioDevice = 'mic-1';
  h.mediaDevices.selectedVideoDevice = 'cam-1';
  h.mediaDevices.setAudioDevices.mockReset();
  h.mediaDevices.setVideoDevices.mockReset();
  h.mediaDevices.setSelectedAudioDevice.mockReset();
  h.mediaDevices.setSelectedVideoDevice.mockReset();
  h.mediaDevices.enableMediaDevices.mockReset().mockResolvedValue(undefined);
  h.mediaDevices.disableWebcam.mockReset();
  h.mediaDevices.disableMic.mockReset();
  setState();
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

describe('getJoinPromptKey', () => {
  it('matches hybrid and device-lock combinations', () => {
    expect(getJoinPromptKey({ isHybrid: true, micLocked: true })).toBe(
      'landing.join-prompt-hybrid',
    );
    expect(getJoinPromptKey({ micLocked: true, webcamLocked: true, isWebcamAllowed: true })).toBe(
      'landing.join-prompt-both-locked',
    );
    expect(getJoinPromptKey({ micLocked: true, isWebcamAllowed: false })).toBe(
      'landing.join-prompt-both-locked',
    );
    expect(getJoinPromptKey({ micLocked: true, isWebcamAllowed: true })).toBe(
      'landing.join-prompt-mic-locked',
    );
    expect(getJoinPromptKey({ webcamLocked: true, isWebcamAllowed: true })).toBe(
      'landing.join-prompt-cam-locked',
    );
    expect(getJoinPromptKey({ isWebcamAllowed: false })).toBe('landing.join-prompt-cam-locked');
    expect(getJoinPromptKey({ isWebcamAllowed: true })).toBe('landing.join-prompt');
  });
});

describe('useLandingController', () => {
  it('stores non-hybrid selected devices and lists on join', async () => {
    await render('ready');

    await act(async () => {
      latestLanding?.join();
    });
    await flush();

    expect(h.dispatch).toHaveBeenCalledWith({
      type: 'roomSettings/updateSelectedVideoDevice',
      payload: 'cam-1',
    });
    expect(h.dispatch).toHaveBeenCalledWith({
      type: 'roomSettings/addVideoDevices',
      payload: h.mediaDevices.videoDevices,
    });
    expect(h.dispatch).toHaveBeenCalledWith({
      type: 'roomSettings/updateSelectedAudioDevice',
      payload: 'mic-1',
    });
    expect(h.dispatch).toHaveBeenCalledWith({
      type: 'roomSettings/addAudioDevices',
      payload: h.mediaDevices.audioDevices,
    });
    expect(latestLanding?.isJoinRequested).toBe(true);
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('does not persist devices in hybrid mode', async () => {
    h.isHybrid = true;
    await render('ready');

    await act(async () => {
      latestLanding?.join();
    });
    await flush();

    expect(
      h.dispatch.mock.calls.some(([action]) =>
        String((action as { type?: string }).type).startsWith('roomSettings/'),
      ),
    ).toBe(false);
    expect(latestLanding?.isJoinRequested).toBe(true);
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('supports listen-only join without selected devices', async () => {
    h.mediaDevices.selectedAudioDevice = '';
    h.mediaDevices.selectedVideoDevice = '';
    await render('ready');

    await act(async () => {
      latestLanding?.joinAsListener();
    });
    await flush();

    expect(
      h.dispatch.mock.calls.some(([action]) =>
        String((action as { type?: string }).type).startsWith('roomSettings/'),
      ),
    ).toBe(false);
    expect(latestLanding?.isJoinRequested).toBe(true);
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('returns waiting and finalizing status/messages from core flow', async () => {
    h.state.session.currentUser!.metadata!.waitForApproval = true;
    await render('ready');
    expect(latestLanding?.status).toBe('idle');
    expect(latestLanding?.message).toBeUndefined();

    await act(async () => {
      latestLanding?.join();
    });
    await flush();
    expect(latestLanding?.status).toBe('connecting');
    expect(latestLanding?.message).toBe('landing.waiting-for-approval-title');
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    await render('media-server-conn-established');
    expect(latestLanding?.status).toBe('finalizing');
    expect(latestLanding?.message).toBe('landing.finalizing-app');
  });

  it('reports webcam availability and lock state', async () => {
    h.state.session.currentRoom.metadata!.roomFeatures!.allowWebcams = false;
    h.state.session.currentUser!.metadata!.lockSettings = {
      lockMicrophone: true,
      lockWebcam: true,
    };
    await render('loading');

    expect(latestDevice?.isWebcamAllowed).toBe(false);
    expect(latestDevice?.micLocked).toBe(true);
    expect(latestDevice?.webcamLocked).toBe(true);
    expect(latestLanding?.joinPrompt).toBe('landing.join-prompt-both-locked');
  });

  it('enables only available devices and falls back when combined enable fails', async () => {
    await render('loading');
    h.mediaDevices.enableMediaDevices.mockRejectedValueOnce(new Error('combined failed'));

    await act(async () => {
      await latestDevice?.enableDevices();
    });

    expect(h.mediaDevices.enableMediaDevices).toHaveBeenNthCalledWith(1, 'both', {
      quickEnable: true,
    });
    expect(h.mediaDevices.enableMediaDevices).toHaveBeenNthCalledWith(2, 'audio', {
      quickEnable: true,
    });
    expect(h.mediaDevices.enableMediaDevices).toHaveBeenNthCalledWith(3, 'video', {
      quickEnable: true,
    });
  });
});

describe('useWaitingRoomController', () => {
  it('returns custom waiting messages, queue position, and AI queue flag', async () => {
    h.state.session.currentUser!.metadata!.waitingQueueInfo = { position: 3 };
    h.state.session.currentRoom.metadata!.roomFeatures!.waitingRoomFeatures = {
      waitingRoomMsg: 'Please wait',
    };
    await render('loading');

    expect(latestWaiting).toMatchObject({
      message: 'Please wait',
      queuePosition: 3,
      isAiSessionQueue: false,
    });
  });

  it('uses default waiting details and AI session message', async () => {
    await render('loading');
    expect(latestWaiting?.message).toBe('notifications.waiting-for-approval');
    expect(latestWaiting?.queuePosition).toBe(0);

    h.state.session.currentRoom.metadata!.roomFeatures!.waitingRoomFeatures = {
      waitingRoomMsg: '',
    };
    h.isAutoPerUserAISessionRoom.mockReturnValue(true);
    await act(async () => {
      root?.render(
        createElement(
          AppProvider,
          {
            roomConnectionStatus: 'loading',
            openConnection: h.openConnection,
            onRoomReady: h.onRoomReady,
          },
          createElement(DeviceSetupProvider, null, createElement(Probe)),
        ),
      );
    });
    await flush();

    expect(latestWaiting).toMatchObject({
      message: 'ai-agent.notifications.waiting-for-session-slot',
      isAiSessionQueue: true,
    });
  });
});

describe('InsertE2EEKey', () => {
  const submitForm = async () => {
    const form = container.querySelector('form');
    expect(form).not.toBeNull();
    await act(async () => {
      form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();
  };

  it('shows toast and does not connect or dispatch for an empty key', async () => {
    await renderE2EE();

    await submitForm();

    expect(h.toast).toHaveBeenCalledWith('notifications.e2ee-empty-key-msg', {
      type: 'error',
    });
    expect(h.openConnection).not.toHaveBeenCalled();
    expect(h.dispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'roomSettings/addSelfInsertedE2EESecretKey' }),
    );
  });

  it('stores a valid key and opens the connection', async () => {
    await renderE2EE();
    const input = container.querySelector<HTMLInputElement>('#secretKey');
    input!.value = 'secret-key';

    await submitForm();

    expect(h.dispatch).toHaveBeenCalledWith({
      type: 'roomSettings/addSelfInsertedE2EESecretKey',
      payload: 'secret-key',
    });
    expect(h.openConnection).toHaveBeenCalledTimes(1);
    expect(h.toast).not.toHaveBeenCalled();
  });
});
