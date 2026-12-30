// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: {
    session: {
      currentUser: { metadata: { waitingQueueInfo: { position: 0 } } },
      isStartup: true,
    },
    roomSettings: { theme: 'light' },
  },
  device: {
    audioDevices: [{ id: 'mic-1', label: 'Mic 1' }],
    videoDevices: [{ id: 'cam-1', label: 'Cam 1' }],
    selectedAudioDevice: 'mic-1',
    selectedVideoDevice: 'cam-1',
    setAudioDevices: vi.fn(),
    setVideoDevices: vi.fn(),
    setSelectedAudioDevice: vi.fn(),
    setSelectedVideoDevice: vi.fn(),
    disableMic: vi.fn(),
    disableWebcam: vi.fn(),
    selectedAudioLabel: 'Mic 1',
    selectedResolution: 'h720',
    enableDevices: vi.fn(async () => {}),
    micLocked: false,
    webcamLocked: false,
    isWebcamAllowed: true,
    isHybrid: false,
  },
  landing: {
    joinPrompt: 'landing.join-prompt',
    join: vi.fn(),
    joinAsListener: vi.fn(),
    isJoinRequested: false,
    status: 'idle',
    message: undefined as string | undefined,
  },
  waiting: {
    message: 'Waiting room message',
    queuePosition: 0,
    isAiSessionQueue: false,
  },
  e2eeSubmit: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { dir: () => 'ltr', language: 'en' },
  }),
}));

vi.mock('../../../helpers/i18n', () => ({
  default: { t: (key: string) => key },
}));

vi.mock('react-toastify', () => ({ toast: vi.fn() }));

vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
  useAppDispatch: () => vi.fn(),
}));

vi.mock('../../../helpers/utils', () => ({
  getConfigValue: (_key: string, defaultValue?: unknown) => defaultValue,
}));

vi.mock('../../../helpers/hooks/useLogo', () => ({
  default: () => '/logo.png',
}));

vi.mock('../../../engine/controllers/landing/useDeviceSetupController', () => ({
  useDeviceSetupController: () => h.device,
}));

vi.mock('../../../engine/controllers/landing/useLandingController', () => ({
  useLandingController: () => h.landing,
}));

vi.mock('../../../engine/controllers/landing/useWaitingRoomController', () => ({
  useWaitingRoomController: () => h.waiting,
}));

vi.mock('../../../engine/controllers/landing/useE2EEKeyController', () => ({
  useE2EEKeyController: () => ({ submit: h.e2eeSubmit }),
}));

vi.mock('../../../components/landing/microphone', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('div', { 'data-testid': 'microphone-icon' }),
  };
});

vi.mock('../../../components/landing/webcam', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('div', { 'data-testid': 'webcam-icon' }),
  };
});

vi.mock('../../../components/landing/queueStatus', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('div', { 'data-testid': 'queue-status' }),
  };
});

vi.mock('../../../components/footer/modals/webcam/webcamPreview', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('div', { 'data-testid': 'webcam-preview' }),
  };
});

// The registry must initialize first: template modules import the SDK barrel, which
// re-exports the actions that read the registry.
import { DEFAULT_TEMPLATE_ID, templateRegistry } from '../../registry';
import defaultTemplate from '../index';
import { TemplateRoot } from '../../../engine/templates';
import type { TemplateRootProps } from '../../../engine/templates';
import type { ErrorScreenProps, LoadingScreenProps } from '../../sdk';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const renderRoot = async (props: TemplateRootProps) => {
  await act(async () => {
    root?.render(createElement(TemplateRoot, props));
  });
  await flush();
};

const screenWrapper = (screen: string) =>
  container.querySelector<HTMLElement>(`[data-pnm-screen="${screen}"]`);

beforeAll(async () => {
  await Promise.all([
    import('../screens/Loading'),
    import('../screens/Error'),
    import('../screens/E2EEKey'),
    import('../screens/Landing'),
    import('../screens/Waiting'),
  ]);
});

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  delete document.documentElement.dataset.template;
  h.device = {
    audioDevices: [{ id: 'mic-1', label: 'Mic 1' }],
    videoDevices: [{ id: 'cam-1', label: 'Cam 1' }],
    selectedAudioDevice: 'mic-1',
    selectedVideoDevice: 'cam-1',
    setAudioDevices: vi.fn(),
    setVideoDevices: vi.fn(),
    setSelectedAudioDevice: vi.fn(),
    setSelectedVideoDevice: vi.fn(),
    disableMic: vi.fn(),
    disableWebcam: vi.fn(),
    selectedAudioLabel: 'Mic 1',
    selectedResolution: 'h720',
    enableDevices: vi.fn(async () => {}),
    micLocked: false,
    webcamLocked: false,
    isWebcamAllowed: true,
    isHybrid: false,
  };
  h.landing = {
    joinPrompt: 'landing.join-prompt',
    join: vi.fn(),
    joinAsListener: vi.fn(),
    isJoinRequested: false,
    status: 'idle',
    message: undefined,
  };
  h.waiting = {
    message: 'Waiting room message',
    queuePosition: 0,
    isAiSessionQueue: false,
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
  window.history.replaceState({}, '', '/');
  delete document.documentElement.dataset.template;
});

describe('default template screens', () => {
  it('registers loading, error, E2EE, landing, waiting screens and the room screen', () => {
    expect(templateRegistry.get(DEFAULT_TEMPLATE_ID)).toBe(defaultTemplate);
    expect(defaultTemplate.Room).toBeDefined();
    expect(defaultTemplate.Loading).toBeDefined();
    expect(defaultTemplate.Error).toBeDefined();
    expect(defaultTemplate.E2EEKey).toBeDefined();
    expect(defaultTemplate.Landing).toBeDefined();
    expect(defaultTemplate.Waiting).toBeDefined();
  });

  it('renders Loading through the SDK screen props adapter', async () => {
    await renderRoot({
      screen: 'loading',
      screenProps: { message: 'Preparing room' },
    } as TemplateRootProps & { screenProps: LoadingScreenProps });

    expect(screenWrapper('loading')?.textContent).toContain('Preparing room');
    expect(screenWrapper('loading')?.getAttribute('data-pnm-ready')).toBeNull();
    expect(screenWrapper('loading')?.getAttribute('data-template')).toBe('default');
  });

  it('renders Error without a nested #errorPage id', async () => {
    await renderRoot({
      screen: 'error',
      screenProps: { title: 'Error title', text: 'Error text' },
    } as TemplateRootProps & { screenProps: ErrorScreenProps });

    const wrapper = screenWrapper('error');
    expect(wrapper?.id).toBe('errorPage');
    expect(wrapper?.querySelector('#errorPage')).toBeNull();
    expect(container.querySelectorAll('#errorPage')).toHaveLength(1);
    expect(wrapper?.textContent).toContain('Error title');
    expect(wrapper?.textContent).toContain('Error text');
  });

  it('renders E2EE presentation without a nested #errorPage id', async () => {
    await renderRoot({ screen: 'e2ee' });

    const wrapper = screenWrapper('e2ee');
    expect(wrapper?.id).toBe('errorPage');
    expect(wrapper?.querySelector('#errorPage')).toBeNull();
    expect(container.querySelectorAll('#errorPage')).toHaveLength(1);
    expect(wrapper?.querySelector('form')).not.toBeNull();
    expect(wrapper?.querySelector('#secretKey')).not.toBeNull();
  });

  it('renders the default Landing startup controls and join state', async () => {
    await renderRoot({ screen: 'landing' });

    const modal = container.querySelector<HTMLElement>('#startupJoinModal');
    const wrapper = screenWrapper('landing');
    expect(wrapper?.getAttribute('data-pnm-ready')).toBeNull();
    expect(modal).not.toBeNull();
    expect(modal?.className).toContain('join-the-audio-popup');
    expect(container.querySelector('#startup-modal-title')?.textContent).toBe(
      'landing.modal-title',
    );
    expect(container.querySelector('[data-testid="microphone-icon"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="webcam-icon"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="webcam-preview"]')).not.toBeNull();
    expect(container.querySelector('#listenOnlyJoin')).toBeNull();
    expect(container.querySelector('.buttons')?.textContent).toContain('join');
  });

  it('renders the both-devices-locked Landing listener path', async () => {
    h.device.micLocked = true;
    h.device.webcamLocked = true;
    h.device.selectedAudioDevice = '';
    h.device.selectedVideoDevice = '';

    await renderRoot({ screen: 'landing' });

    const listenButton = container.querySelector<HTMLElement>('#listenOnlyJoin');
    expect(listenButton).not.toBeNull();
    expect(listenButton?.className).toContain('secondary-button');
    expect(container.querySelector('[data-testid="microphone-icon"]')).toBeNull();
    expect(container.querySelector('[data-testid="webcam-icon"]')).toBeNull();
  });

  it('renders the no-device Landing enable and listener paths', async () => {
    h.device.selectedAudioDevice = '';
    h.device.selectedVideoDevice = '';

    await renderRoot({ screen: 'landing' });

    expect(container.querySelector('#listenOnlyJoin')).not.toBeNull();
    expect(container.querySelector('.buttons')?.textContent).toContain(
      'landing.enable-mic-cam-btn',
    );
  });

  it('renders the hybrid Landing join path', async () => {
    h.device.isHybrid = true;
    h.device.selectedAudioDevice = '';
    h.device.selectedVideoDevice = '';

    await renderRoot({ screen: 'landing' });

    expect(container.querySelector('#listenOnlyJoin')).toBeNull();
    expect(container.querySelector('[data-testid="microphone-icon"]')).toBeNull();
    const joinButton = container.querySelector<HTMLButtonElement>('.buttons button');
    expect(joinButton?.textContent).toBe('join');
    await act(async () => {
      joinButton?.click();
    });
    expect(h.landing.join).toHaveBeenCalledTimes(1);
  });

  it('renders the Landing connection status message', async () => {
    h.landing.message = 'landing.connecting-media-server';

    await renderRoot({ screen: 'landing' });

    expect(container.querySelector('.waiting-room-contents')?.textContent).toContain(
      'landing.connecting-media-server',
    );
    expect(container.querySelector('.buttons')).toBeNull();
  });

  it('renders Waiting with the AI queue status and waiting message', async () => {
    h.waiting = {
      message: 'Waiting for a session slot',
      queuePosition: 3,
      isAiSessionQueue: true,
    };

    await renderRoot({ screen: 'waiting' });

    const modal = container.querySelector<HTMLElement>('#startupJoinModal');
    expect(screenWrapper('waiting')?.getAttribute('data-pnm-ready')).toBeNull();
    expect(modal).not.toBeNull();
    expect(container.querySelector('#startup-modal-title')?.textContent).toBe(
      'landing.waiting-room-title',
    );
    expect(container.querySelector('[data-testid="queue-status"]')).not.toBeNull();
    expect(container.querySelector('.waiting-room-contents')?.textContent).toContain(
      'landing.waiting-for-approval-title',
    );
    expect(container.querySelector('.waiting-room-contents')?.textContent).toContain(
      'Waiting for a session slot',
    );
    expect(container.querySelector('[data-testid="microphone-icon"]')).toBeNull();
  });

  it('renders normal Waiting with device controls and the waiting message', async () => {
    h.waiting = {
      message: 'Waiting for approval',
      queuePosition: 0,
      isAiSessionQueue: false,
    };

    await renderRoot({ screen: 'waiting' });

    expect(container.querySelector('[data-testid="queue-status"]')).toBeNull();
    expect(container.querySelector('[data-testid="microphone-icon"]')).not.toBeNull();
    expect(container.querySelector('.waiting-room-contents')?.textContent).toContain(
      'Waiting for approval',
    );
  });
});
