// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, lazy } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => {
  const state: {
    session: {
      currentUser?: {
        userId?: string;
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
            waitingRoomFeatures?: { isActive?: boolean; waitingRoomMsg?: string };
          };
        };
      };
      isStartup: boolean;
    };
  } = {
    session: {
      currentRoom: { roomId: 'room-1', metadata: { roomFeatures: {} } },
      isStartup: true,
    },
  };

  return {
    state,
    dispatch: vi.fn(),
    requestMediaServerData: vi.fn(),
    startNatsConn: vi.fn(),
    setRoomConnectionStatus: undefined as ((status: string) => void) | undefined,
    mediaDeviceMounts: 0,
    mediaDeviceUnmounts: 0,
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
    hasSkipOnce: false,
    consumeSkipOnce: vi.fn(),
    config: {} as Record<string, unknown>,
    isAIAgentSessionRoom: vi.fn(() => false),
    isAutoPerUserAISessionRoom: vi.fn(() => false),
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { dir: () => 'ltr', language: 'en' },
  }),
}));

vi.mock('../../../store', () => ({
  store: { getState: () => h.state },
  useAppDispatch: () => h.dispatch,
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
}));

vi.mock('../../../store/slices/sessionSlice', () => ({
  addServerVersion: vi.fn((value: unknown) => ({
    type: 'session/addServerVersion',
    payload: value,
  })),
  addToken: vi.fn((value: unknown) => ({ type: 'session/addToken', payload: value })),
  toggleStartup: vi.fn((value: boolean) => ({
    type: 'session/toggleStartup',
    payload: value,
  })),
}));

vi.mock('../../../store/slices/bottomIconsActivitySlice', () => ({
  setActiveSidePanel: vi.fn(),
}));

vi.mock('../helper', () => ({ verifyToken: vi.fn() }));

vi.mock('../../../helpers/utils', () => ({
  getConfigValue: (key: string, defaultValue?: unknown) =>
    key in h.config ? h.config[key] : defaultValue,
  isUserRecorder: (userId: string) => userId === 'RECORDER_BOT' || userId === 'RTMP_BOT',
}));

vi.mock('../../../helpers/nativeBridge', () => ({
  isHybridMode: () => false,
}));

vi.mock('../../../helpers/i18n', () => ({
  default: { t: (key: string) => key },
}));

vi.mock('../../../helpers/aiAgentSession', () => ({
  isAIAgentSessionRoom: () => h.isAIAgentSessionRoom(),
  isAutoPerUserAISessionRoom: () => h.isAutoPerUserAISessionRoom(),
}));

vi.mock('../../../helpers/nats', () => ({
  startNatsConn: (...args: unknown[]) => h.startNatsConn(...args),
  getNatsConn: () => ({ requestMediaServerData: h.requestMediaServerData }),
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

vi.mock('../../../engine/controllers/landing/useMediaDevices', async () => {
  const React = await import('react');
  return {
    useMediaDevices: () => {
      React.useEffect(() => {
        h.mediaDeviceMounts += 1;
        return () => {
          h.mediaDeviceUnmounts += 1;
        };
      }, []);
      return h.mediaDevices;
    },
  };
});

vi.mock('../../../helpers/hooks/useKeyboardShortcuts', () => ({ default: () => {} }));
vi.mock('../../../helpers/hooks/useClientCustomization', () => ({ default: () => {} }));
vi.mock('../../../helpers/hooks/useWatchWindowSize', () => ({
  default: () => ({ deviceClass: '', orientationClass: '' }),
}));
vi.mock('../../../helpers/hooks/useWatchVisibilityChange', () => ({ default: () => {} }));
vi.mock('../../../helpers/hooks/useThemeSettings', () => ({ default: () => {} }));

vi.mock('../../../engine/controllers', () => ({
  default: () => null,
  RoomEntryEffects: () => null,
}));
vi.mock('../../../engine/dialogs', () => ({ default: () => null }));
vi.mock('../dummyAudio', () => ({ default: () => null }));
vi.mock('../audioNotification', () => ({ default: () => null }));
vi.mock('../audioPlayModal', () => ({ default: () => null }));
vi.mock('../../reactions', () => ({ default: () => null }));
vi.mock('../../media-elements/audios', () => ({ default: () => null }));
vi.mock('../../pip/pipProvider', () => ({
  PipProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../../pip/publicChatPip', () => ({ default: () => null }));
vi.mock('../ErrorBoundary', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

import App from '../index';
import { verifyToken } from '../helper';
import { useAppContext } from '../AppProvider';
import { DEFAULT_TEMPLATE_ID, templateRegistry } from '../../../templates/registry';
import type { ErrorScreenProps, LoadingScreenProps, Template } from '../../../templates/sdk';

const verifyTokenMock = vi.mocked(verifyToken);
const originalDefaultTemplate = templateRegistry.get(DEFAULT_TEMPLATE_ID);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;
let addedTemplateIds: string[] = [];

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const lazyComponent = <P>(component: ComponentType<P>) =>
  lazy(() => Promise.resolve({ default: component }));

const DefaultLanding = () => {
  const { phase, requestJoin } = useAppContext();
  return createElement(
    'div',
    { 'data-testid': 'default-landing', 'data-phase': phase },
    createElement(
      'button',
      { type: 'button', 'data-testid': 'request-join', onClick: requestJoin },
      'join',
    ),
  );
};

const DefaultWaiting = () => {
  const { phase } = useAppContext();
  return createElement('div', { 'data-testid': 'default-waiting', 'data-phase': phase });
};

const DefaultLayout = () =>
  createElement('div', { 'data-testid': 'default-layout' }, 'default-layout');

const createDefaultTemplate = (screens: Partial<Template> = {}): Template => ({
  id: DEFAULT_TEMPLATE_ID,
  name: 'Default',
  Layout: lazyComponent(DefaultLayout),
  Loading: lazyComponent(({ message }: LoadingScreenProps) =>
    createElement('div', { 'data-testid': 'default-loading' }, message),
  ),
  Error: lazyComponent(({ title, text }: ErrorScreenProps) =>
    createElement('div', { 'data-testid': 'default-error' }, `${title}:${text}`),
  ),
  E2EEKey: lazyComponent(() =>
    createElement('div', { 'data-testid': 'default-e2ee' }, 'default-e2ee'),
  ),
  Landing: lazyComponent(DefaultLanding),
  Waiting: lazyComponent(DefaultWaiting),
  ...screens,
});

const createAcmeTemplate = (): Template => ({
  id: 'acme',
  name: 'Acme',
  Layout: lazyComponent(() => createElement('div', { 'data-testid': 'acme-layout' }, 'acme')),
  Loading: lazyComponent(({ message }: LoadingScreenProps) =>
    createElement('div', { 'data-testid': 'acme-loading' }, message),
  ),
  Error: lazyComponent(({ title, text }: ErrorScreenProps) =>
    createElement('div', { 'data-testid': 'acme-error' }, `${title}:${text}`),
  ),
  E2EEKey: lazyComponent(() => createElement('div', { 'data-testid': 'acme-e2ee' }, 'acme-e2ee')),
  Landing: lazyComponent(() =>
    createElement('div', { 'data-testid': 'acme-landing' }, 'acme-landing'),
  ),
  Waiting: lazyComponent(() =>
    createElement('div', { 'data-testid': 'acme-waiting' }, 'acme-waiting'),
  ),
});

const registerTemplate = (template: Template) => {
  templateRegistry.set(template.id, template);
  addedTemplateIds.push(template.id);
};

const renderApp = async () => {
  await act(async () => {
    root?.render(createElement(App));
  });
};

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const setNormalUser = (waitForApproval = false) => {
  h.state.session = {
    currentUser: {
      userId: 'user-1',
      isRecorder: false,
      metadata: {
        waitForApproval,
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
          waitingRoomFeatures: { isActive: false, waitingRoomMsg: '' },
        },
      },
    },
    isStartup: true,
  };
};

const tokenInfo = (userId: string) => ({
  accessToken: 'token',
  serverVersion: '',
  natsWsUrls: ['ws://nats'],
  roomId: 'room-1',
  userId,
  roomStreamName: 'room-stream',
  natsSubjects: {} as never,
});

const mockVerifiedUser = (userId = 'user-1') => {
  verifyTokenMock.mockImplementation(
    async (_setLoading, _setError, setOpenConnInfo, _setStatus, setOpenConn) => {
      setOpenConnInfo(tokenInfo(userId));
      setOpenConn(true);
    },
  );
};

const screenWrapper = (screen: string) =>
  container.querySelector<HTMLElement>(`[data-pnm-screen="${screen}"]`);

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  sessionStorage.clear();
  delete document.documentElement.dataset.template;
  templateRegistry.set(DEFAULT_TEMPLATE_ID, createDefaultTemplate());
  addedTemplateIds = [];
  verifyTokenMock.mockReset();
  h.dispatch.mockReset();
  h.requestMediaServerData.mockReset();
  h.startNatsConn.mockReset();
  h.startNatsConn.mockImplementation((...args: unknown[]) => {
    const setStatus = args[7] as (status: string) => void;
    h.setRoomConnectionStatus = setStatus;
    setStatus('ready');
  });
  h.setRoomConnectionStatus = undefined;
  h.mediaDeviceMounts = 0;
  h.mediaDeviceUnmounts = 0;
  h.hasSkipOnce = false;
  h.consumeSkipOnce.mockReset();
  h.config = {};
  h.isAIAgentSessionRoom.mockReset().mockReturnValue(false);
  h.isAutoPerUserAISessionRoom.mockReset().mockReturnValue(false);
  setNormalUser();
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
  for (const id of addedTemplateIds) {
    templateRegistry.delete(id);
  }
  if (originalDefaultTemplate) {
    templateRegistry.set(DEFAULT_TEMPLATE_ID, originalDefaultTemplate);
  }
  window.history.replaceState({}, '', '/');
  delete document.documentElement.dataset.template;
  sessionStorage.clear();
});

describe('App core screens', () => {
  it('renders initial loading through TemplateRoot without a device provider', async () => {
    verifyTokenMock.mockImplementation(async () => {});

    await renderApp();
    await flush();

    const wrapper = screenWrapper('loading');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.getAttribute('data-pnm-ready')).toBeNull();
    expect(wrapper?.getAttribute('data-template')).toBe('default');
    expect(wrapper?.textContent).toContain('app.loading');
    expect(container.querySelector('[data-testid="default-loading"]')).not.toBeNull();
    expect(h.mediaDeviceMounts).toBe(0);
  });

  it('owns the error screen wrapper and #errorPage id without duplicating them', async () => {
    verifyTokenMock.mockImplementation(async (setLoading, setError) => {
      setLoading(false);
      setError({ title: 'Error title', text: 'Error text' });
    });

    await renderApp();
    await flush();

    const wrapper = screenWrapper('error');
    expect(wrapper?.id).toBe('errorPage');
    expect(wrapper?.querySelector('#errorPage')).toBeNull();
    expect(container.querySelectorAll('#errorPage')).toHaveLength(1);
    expect(wrapper?.textContent).toContain('Error title:Error text');
    expect(wrapper?.getAttribute('data-template')).toBe('default');
    expect(h.mediaDeviceMounts).toBe(0);
  });

  it('owns the e2ee screen wrapper and #errorPage id without duplicating them', async () => {
    verifyTokenMock.mockImplementation(
      async (setLoading, _setError, _setOpenConnInfo, setRoomConnectionStatus) => {
        setLoading(false);
        setRoomConnectionStatus('insert-e2ee-key');
      },
    );

    await renderApp();
    await flush();

    const wrapper = screenWrapper('e2ee');
    expect(wrapper?.id).toBe('errorPage');
    expect(wrapper?.querySelector('#errorPage')).toBeNull();
    expect(container.querySelectorAll('#errorPage')).toHaveLength(1);
    expect(wrapper?.querySelector('[data-testid="default-e2ee"]')).not.toBeNull();
    expect(h.mediaDeviceMounts).toBe(0);
  });

  it('keeps normal waiting users on Landing until they join, then Waiting, and keeps device state', async () => {
    setNormalUser(true);
    mockVerifiedUser();

    await renderApp();
    await flush();

    expect(screenWrapper('landing')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-landing"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-waiting"]')).toBeNull();
    expect(screenWrapper('landing')?.getAttribute('data-pnm-ready')).toBeNull();
    expect(h.mediaDeviceMounts).toBe(1);
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    const joinButton = container.querySelector<HTMLButtonElement>('[data-testid="request-join"]');
    await act(async () => {
      joinButton?.click();
    });
    await flush();

    expect(screenWrapper('waiting')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-waiting"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-landing"]')).toBeNull();
    expect(h.mediaDeviceMounts).toBe(1);
    expect(h.mediaDeviceUnmounts).toBe(0);
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    h.state.session.currentUser!.metadata!.waitForApproval = false;
    await renderApp();
    await flush();

    expect(screenWrapper('landing')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-landing"]')).not.toBeNull();
    expect(h.mediaDeviceMounts).toBe(1);
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('enters Waiting immediately for an auto-queued AI session while retaining device provider coverage', async () => {
    setNormalUser(true);
    h.isAutoPerUserAISessionRoom.mockReturnValue(true);
    mockVerifiedUser();

    await renderApp();
    await flush();

    expect(screenWrapper('waiting')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-waiting"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-landing"]')).toBeNull();
    expect(h.mediaDeviceMounts).toBe(1);
    expect(h.requestMediaServerData).not.toHaveBeenCalled();

    h.state.session.currentUser!.metadata!.waitForApproval = false;
    await renderApp();
    await flush();

    expect(screenWrapper('landing')).not.toBeNull();
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('selects Loading when landing is skipped and consumes the one-shot flag once', async () => {
    h.hasSkipOnce = true;
    mockVerifiedUser();

    await renderApp();
    await flush();

    const wrapper = screenWrapper('loading');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.textContent).toContain('landing.connecting-media-server');
    expect(container.querySelector('[data-testid="default-loading"]')).not.toBeNull();
    expect(h.consumeSkipOnce).toHaveBeenCalledTimes(1);
    expect(h.mediaDeviceMounts).toBe(1);
    expect(h.requestMediaServerData).toHaveBeenCalledTimes(1);
  });

  it('hides Landing while startup is disabled and keeps the device provider mounted', async () => {
    h.state.session.isStartup = false;
    mockVerifiedUser();

    await renderApp();
    await flush();

    expect(screenWrapper('landing')).toBeNull();
    expect(container.querySelector('[data-testid="default-landing"]')).toBeNull();
    expect(h.mediaDeviceMounts).toBe(1);
    expect(h.mediaDeviceUnmounts).toBe(0);
  });

  it('hides Waiting while startup is disabled', async () => {
    setNormalUser(true);
    h.state.session.isStartup = false;
    h.isAutoPerUserAISessionRoom.mockReturnValue(true);
    mockVerifiedUser();

    await renderApp();
    await flush();

    expect(screenWrapper('waiting')).toBeNull();
    expect(container.querySelector('[data-testid="default-waiting"]')).toBeNull();
    expect(h.mediaDeviceMounts).toBe(1);
  });

  it('keeps skipped Loading visible while startup is disabled', async () => {
    h.state.session.isStartup = false;
    h.hasSkipOnce = true;
    mockVerifiedUser();

    await renderApp();
    await flush();

    expect(screenWrapper('loading')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-loading"]')?.textContent).toContain(
      'landing.connecting-media-server',
    );
    expect(h.mediaDeviceMounts).toBe(1);
  });

  it('keeps the room branch unchanged and marks room ready only after the room layout mounts', async () => {
    const layout = deferred<{ default: ComponentType }>();
    templateRegistry.set(
      DEFAULT_TEMPLATE_ID,
      createDefaultTemplate({ Layout: lazy(() => layout.promise) }),
    );
    mockVerifiedUser();

    await renderApp();
    await flush();
    expect(screenWrapper('landing')).not.toBeNull();

    await act(async () => {
      h.setRoomConnectionStatus?.('room-ready');
    });
    await flush();

    const wrapper = screenWrapper('room');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.getAttribute('data-pnm-ready')).toBeNull();
    expect(wrapper?.querySelector('[role="status"]')?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('[data-testid="default-layout"]')).toBeNull();
    expect(h.mediaDeviceUnmounts).toBe(1);

    await act(async () => {
      layout.resolve({ default: DefaultLayout });
      await layout.promise;
    });
    await flush();

    expect(container.querySelector('[data-testid="default-layout"]')).not.toBeNull();
    expect(screenWrapper('room')?.getAttribute('data-pnm-ready')).toBe('room');
    expect(h.mediaDeviceMounts).toBe(1);
  });
});

describe('recorder landing-screen enforcement', () => {
  beforeEach(() => {
    registerTemplate(createAcmeTemplate());
    window.history.replaceState({}, '', '/?layout=acme');
    h.config = { defaultLayout: 'acme' };
  });

  it.each(['RECORDER_BOT', 'RTMP_BOT'])(
    'detects %s from verified token and keeps room template resolution',
    async (userId) => {
      mockVerifiedUser(userId);

      await renderApp();
      await flush();

      expect(container.querySelector('.isRecorder')).not.toBeNull();
      expect(screenWrapper('landing')?.getAttribute('data-template')).toBe('default');
      expect(container.querySelector('[data-testid="default-landing"]')).not.toBeNull();
      expect(container.querySelector('[data-testid="acme-landing"]')).toBeNull();

      await act(async () => {
        h.setRoomConnectionStatus?.('room-ready');
      });
      await flush();

      expect(container.querySelector('.isRecorder')).not.toBeNull();
      expect(screenWrapper('room')?.getAttribute('data-template')).toBe('acme');
      expect(screenWrapper('room')?.getAttribute('data-pnm-ready')).toBe('room');
      expect(container.querySelector('[data-testid="acme-layout"]')).not.toBeNull();
    },
  );

  it('uses the landing-screen chain before identity is known, then forces default for RECORDER_BOT', async () => {
    let completeVerify: (() => void) | undefined;
    verifyTokenMock.mockImplementation(
      async (_setLoading, _setError, setOpenConnInfo, _setStatus, setOpenConn) => {
        completeVerify = () => {
          setOpenConnInfo(tokenInfo('RECORDER_BOT'));
          setOpenConn(true);
        };
      },
    );

    await renderApp();
    await flush();

    expect(screenWrapper('loading')?.getAttribute('data-template')).toBe('acme');
    expect(container.querySelector('[data-testid="acme-loading"]')).not.toBeNull();

    await act(async () => {
      completeVerify?.();
    });
    await flush();

    expect(container.querySelector('.isRecorder')).not.toBeNull();
    expect(screenWrapper('landing')?.getAttribute('data-template')).toBe('default');
    expect(container.querySelector('[data-testid="default-landing"]')).not.toBeNull();
  });

  it('uses the Redux recorder state as fallback for landing screens', async () => {
    h.state.session.currentUser = {
      userId: 'user-1',
      isRecorder: true,
      metadata: { waitForApproval: false, isAdmin: false },
    };
    verifyTokenMock.mockImplementation(async () => {});

    await renderApp();
    await flush();

    expect(container.querySelector('.isRecorder')).not.toBeNull();
    expect(screenWrapper('loading')?.getAttribute('data-template')).toBe('default');
    expect(container.querySelector('[data-testid="default-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-loading"]')).toBeNull();
  });
});
