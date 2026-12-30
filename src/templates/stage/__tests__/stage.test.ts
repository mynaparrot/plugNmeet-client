// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  currentUser: { isRecorder: false } as { isRecorder?: boolean } | null,
  landing: {
    joinPrompt: 'landing.join-prompt',
    join: vi.fn(),
    joinAsListener: vi.fn(),
    isJoinRequested: false,
    status: 'idle',
    message: undefined as string | undefined,
  },
  device: {
    audioDevices: [],
    videoDevices: [],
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
  waiting: {
    message: 'Please wait for approval',
    queuePosition: 0,
    isAiSessionQueue: false,
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../default/Header', async () => {
  const React = await import('react');
  return { default: () => React.createElement('header', { 'data-testid': 'default-header' }) };
});

vi.mock('../../sdk', async () => {
  const React = await import('react');
  return {
    defineTemplate: <T>(template: T) => template,
    StageDockingProvider: ({
      children,
      sidePanel,
      webcamStrip,
    }: {
      children?: React.ReactNode;
      sidePanel?: boolean;
      webcamStrip?: boolean;
    }) =>
      React.createElement(
        'div',
        {
          'data-testid': 'stage-docking-provider',
          'data-side-panel': String(!!sidePanel),
          'data-webcam-strip': String(!!webcamStrip),
        },
        children,
      ),
    DefaultStage: () => React.createElement('div', { 'data-testid': 'default-stage' }),
    Logo: () => React.createElement('span', { 'data-testid': 'stage-logo' }),
    RoomTitle: ({ className }: { className?: string }) =>
      React.createElement('h2', { 'data-testid': 'stage-room-title', className }),
    useDeviceSetupController: () => h.device,
    useLandingController: () => h.landing,
    useWaitingRoomController: () => h.waiting,
  };
});

vi.mock('../../sdk/landing', async () => {
  const React = await import('react');
  return {
    DevicePanel: () => React.createElement('div', { 'data-testid': 'device-panel' }),
    QueuePanel: () => React.createElement('div', { 'data-testid': 'queue-panel' }),
    LoadingIcon: ({ className }: { className?: string }) =>
      React.createElement('span', { 'data-testid': 'loading-icon', className }),
    Volume: () => React.createElement('span', { 'data-testid': 'volume-icon' }),
  };
});

vi.mock('../../sdk/controls', async () => {
  const React = await import('react');
  const control = (testId: string) => () => React.createElement('span', { 'data-testid': testId });
  return {
    MicIcon: control('sdk-mic'),
    WebcamIcon: control('sdk-webcam'),
    ScreenShareIcon: control('sdk-screenshare-control'),
    WhiteboardIcon: control('sdk-whiteboard-control'),
    NotepadIcon: control('sdk-notepad-control'),
    ReactionsIcon: control('sdk-reactions'),
    PollsIcon: control('sdk-polls'),
    BreakoutIcon: control('sdk-breakout'),
    TranslationIcon: control('sdk-translation'),
    InsightsAiChatIcon: control('sdk-ai-chat'),
    RecordingIcon: control('sdk-recording'),
    ParticipantsIcon: control('sdk-participants-toggle'),
    ChatIcon: control('sdk-chat-toggle'),
    MoreMenuIcon: control('sdk-more-menu'),
    LeaveButton: control('sdk-leave'),
  };
});

vi.mock('../../sdk/unstable', () => ({
  store: {
    getState: () => ({ session: { currentUser: h.currentUser } }),
  },
}));

import Room from '../Room';
import ErrorScreen from '../screens/Error';
import Landing from '../screens/Landing';
import LoadingScreen from '../screens/Loading';
import Waiting from '../screens/Waiting';
import stageTemplate from '../index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

let container: HTMLDivElement;
let root: Root | null = null;

const render = (element: ReactElement) => {
  act(() => {
    root?.render(element);
  });
};

const buttons = () => Array.from(container.querySelectorAll<HTMLButtonElement>('button'));
const testIds = (nodes: NodeListOf<Element> | Element[]) =>
  Array.from(nodes).map(
    (node) =>
      node.getAttribute('data-testid') ??
      node.querySelector('[data-testid]')?.getAttribute('data-testid'),
  );

beforeEach(() => {
  h.currentUser = { isRecorder: false };
  h.landing.message = undefined;
  h.landing.isJoinRequested = false;
  h.landing.join.mockReset();
  h.landing.joinAsListener.mockReset();
  h.device.enableDevices.mockReset();
  h.device.selectedAudioDevice = 'mic-1';
  h.device.selectedVideoDevice = 'cam-1';
  h.device.micLocked = false;
  h.device.webcamLocked = false;
  h.device.isWebcamAllowed = true;
  h.device.isHybrid = false;
  h.waiting.message = 'Please wait for approval';
  h.waiting.isAiSessionQueue = false;

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  container.remove();
});

describe('stage template definition', () => {
  it('registers the Stage template with custom pre-room screens', () => {
    expect(stageTemplate.id).toBe('stage');
    expect(stageTemplate.name).toBe('Stage');
    expect(stageTemplate.Room).toBeDefined();
    expect(stageTemplate.Loading).toBeDefined();
    expect(stageTemplate.Error).toBeDefined();
    expect(stageTemplate.Landing).toBeDefined();
    expect(stageTemplate.Waiting).toBeDefined();
  });
});

describe('stage room', () => {
  it('reuses the default header and SDK stage with a Stage console footer', () => {
    render(createElement(Room));

    expect(container.querySelector('[data-testid="default-header"]')).not.toBeNull();
    const stageDocking = container.querySelector('[data-testid="stage-docking-provider"]');
    expect(stageDocking?.getAttribute('data-side-panel')).toBe('true');
    expect(stageDocking?.getAttribute('data-webcam-strip')).toBe('true');
    expect(stageDocking?.querySelector('[data-testid="default-stage"]')).not.toBeNull();

    const footer = container.querySelector('#main-footer');
    expect(footer?.getAttribute('aria-label')).toBe('footer.aria-label');
    expect(footer?.classList.contains('stage-console')).toBe(true);
    expect(footer?.classList.contains('hidden')).toBe(false);
  });

  it('hides the console for recorders', () => {
    h.currentUser = { isRecorder: true };
    render(createElement(Room));

    const footer = container.querySelector('#main-footer');
    expect(footer?.classList.contains('hidden')).toBe(true);
  });

  it('renders every feature control inside the three console groups', () => {
    render(createElement(Room));

    const singleControls = [
      'sdk-mic',
      'sdk-webcam',
      'sdk-screenshare-control',
      'sdk-whiteboard-control',
      'sdk-notepad-control',
      'sdk-reactions',
      'sdk-polls',
      'sdk-breakout',
      'sdk-translation',
      'sdk-ai-chat',
      'sdk-recording',
      'sdk-more-menu',
    ];
    for (const control of singleControls) {
      expect(container.querySelectorAll(`[data-testid="${control}"]`)).toHaveLength(1);
    }

    // Participants, Chat and Leave are rendered once for mobile and once for desktop,
    // exactly like the default footer; responsive wrappers decide which is visible.
    for (const control of ['sdk-participants-toggle', 'sdk-chat-toggle', 'sdk-leave']) {
      expect(container.querySelectorAll(`[data-testid="${control}"]`)).toHaveLength(2);
    }

    const groups = Array.from(container.querySelectorAll('.stage-console-group'));
    expect(groups).toHaveLength(3);

    expect(testIds(groups[0].querySelectorAll('[data-testid]'))).toEqual([
      'sdk-mic',
      'sdk-webcam',
      'sdk-screenshare-control',
      'sdk-whiteboard-control',
      'sdk-notepad-control',
    ]);
    expect(testIds(groups[1].querySelectorAll('[data-testid]'))).toEqual([
      'sdk-reactions',
      'sdk-polls',
      'sdk-breakout',
      'sdk-translation',
      'sdk-ai-chat',
      'sdk-recording',
    ]);
    expect(testIds(groups[2].querySelectorAll('[data-testid]'))).toEqual([
      'sdk-participants-toggle',
      'sdk-chat-toggle',
      'sdk-more-menu',
      'sdk-leave',
      'sdk-participants-toggle',
      'sdk-chat-toggle',
      'sdk-leave',
    ]);
  });

  it('keeps mobile wrappers and the desktop room cluster', () => {
    render(createElement(Room));

    const mobileWrappers = Array.from(container.querySelectorAll('.stage-console-room > div.icon'));
    expect(mobileWrappers).toHaveLength(3);
    for (const wrapper of mobileWrappers) {
      expect(wrapper.classList.contains('md:hidden')).toBe(true);
    }

    const desktopCluster = container.querySelector('.stage-console-room > div.hidden.md\\:flex');
    expect(desktopCluster).not.toBeNull();
    expect(testIds(desktopCluster!.querySelectorAll('[data-testid]'))).toEqual([
      'sdk-participants-toggle',
      'sdk-chat-toggle',
      'sdk-leave',
    ]);
  });
});

describe('stage landing screen', () => {
  it('renders the event poster and joins with devices ready', () => {
    render(createElement(Landing));

    const dialog = container.querySelector('.stage-gate');
    expect(dialog?.getAttribute('role')).toBe('dialog');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.getAttribute('aria-labelledby')).toBe('stage-gate-title');
    expect(container.querySelector('#stage-gate-title')?.textContent).toBe('landing.ready-to-join');
    expect(container.querySelector('[data-testid="stage-logo"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="stage-room-title"]')?.className).toBe(
      'stage-gate-room-title',
    );
    expect(container.querySelector('.stage-gate-lede')?.textContent).toBe('landing.join-prompt');
    const deviceWrapper = container.querySelector('.stage-gate-device');
    expect(deviceWrapper?.querySelector('[data-testid="device-panel"]')).not.toBeNull();
    // The centered message card styles must not leak onto the device panel wrapper.
    expect(container.querySelector('.stage-gate-message')).toBeNull();

    expect(buttons()).toHaveLength(1);
    expect(buttons()[0].textContent).toBe('join');
    act(() => {
      buttons()[0].click();
    });
    expect(h.landing.join).toHaveBeenCalledTimes(1);
  });

  it('offers enable devices and listener when no devices are selected', () => {
    h.device.selectedAudioDevice = '';
    h.device.selectedVideoDevice = '';
    render(createElement(Landing));

    expect(buttons().map((button) => button.textContent)).toEqual([
      'landing.enable-mic-cam-btn',
      'landing.join-as-listener-btn',
    ]);

    act(() => {
      buttons()[0].click();
    });
    expect(h.device.enableDevices).toHaveBeenCalledTimes(1);

    act(() => {
      buttons()[1].click();
    });
    expect(h.landing.joinAsListener).toHaveBeenCalledTimes(1);
  });

  it('offers only the listener path when microphone and camera are locked', () => {
    h.device.micLocked = true;
    h.device.webcamLocked = true;
    render(createElement(Landing));

    expect(buttons()).toHaveLength(1);
    expect(buttons()[0].id).toBe('listenOnlyJoin');
    expect(buttons()[0].textContent).toBe('landing.join-as-listener-btn');
  });

  it('uses a single join action in hybrid mode', () => {
    h.device.isHybrid = true;
    h.device.micLocked = true;
    h.device.webcamLocked = true;
    render(createElement(Landing));

    expect(buttons()).toHaveLength(1);
    expect(buttons()[0].textContent).toBe('join');
  });

  it('shows the connecting status while landing is in progress', () => {
    h.landing.message = 'landing.connecting-media-server';
    render(createElement(Landing));

    expect(buttons()).toHaveLength(0);
    const status = container.querySelector('.stage-gate-status');
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent).toContain('landing.connecting-media-server');
    expect(container.querySelector('[data-testid="loading-icon"]')).not.toBeNull();
  });
});

describe('stage loading and error screens', () => {
  it('announces loading state with the spinner and message', () => {
    render(createElement(LoadingScreen, { message: 'app.connecting' }));

    const status = container.querySelector('.stage-gate');
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('.stage-gate-message')).not.toBeNull();
    const corner = container.querySelector('.stage-gate-brand-corner');
    expect(corner?.querySelector('[data-testid="stage-logo"]')).not.toBeNull();
    expect(container.querySelector('.stage-gate-message .stage-gate-brand')).toBeNull();
    expect(container.querySelector('.stage-gate-spinner')).not.toBeNull();
    expect(container.querySelector('.stage-gate-loading-text')?.textContent).toBe('app.connecting');
  });

  it('falls back to the default loading label', () => {
    render(createElement(LoadingScreen, { message: '' }));

    expect(container.querySelector('.stage-gate-loading-text')?.textContent).toBe('loading...');
  });

  it('renders the error title and text in a centered alert card', () => {
    render(createElement(ErrorScreen, { title: 'Disconnected', text: 'The meeting has ended.' }));

    const alert = container.querySelector('.stage-gate-message-error');
    expect(alert?.getAttribute('role')).toBe('alert');
    expect(container.querySelector('.stage-gate-message-title')?.textContent).toBe('Disconnected');
    expect(container.querySelector('.stage-gate-message-text')?.textContent).toBe(
      'The meeting has ended.',
    );
    const corner = container.querySelector('.stage-gate-brand-corner');
    expect(corner?.querySelector('[data-testid="stage-logo"]')).not.toBeNull();
    expect(container.querySelector('.stage-gate-message .stage-gate-brand')).toBeNull();
    expect(container.querySelector('.stage-gate-alert-badge svg')).not.toBeNull();
  });
});

describe('stage waiting screen', () => {
  it('shows the queue status with the device panel by default', () => {
    render(createElement(Waiting));

    expect(container.querySelector('#stage-gate-title')?.textContent).toBe(
      'landing.waiting-room-title',
    );
    expect(container.querySelector('.stage-gate-lede')?.textContent).toBe(
      'Please wait for approval',
    );
    expect(container.querySelector('.stage-gate-status')?.textContent).toContain(
      'landing.waiting-for-approval-title',
    );
    expect(container.querySelector('[data-testid="device-panel"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="queue-panel"]')).toBeNull();
  });

  it('uses the queue panel for AI session queues', () => {
    h.waiting.isAiSessionQueue = true;
    render(createElement(Waiting));

    expect(container.querySelector('[data-testid="queue-panel"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="device-panel"]')).toBeNull();
  });
});

describe('stage stylesheet contract', () => {
  const css = read('../style.css');

  it('scopes every rule inside the template layer under the stage template id', () => {
    expect(css).toContain('@layer template {');

    const selectorLines = css
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.endsWith('{') && !line.startsWith('@'));

    expect(selectorLines.length).toBeGreaterThan(0);
    for (const selector of selectorLines) {
      expect(selector.startsWith("[data-template='stage']")).toBe(true);
    }
  });

  it('uses a single important declaration for the transparent header', () => {
    const importants = css.match(/!important/g) ?? [];
    expect(importants).toHaveLength(1);
    expect(css).toContain('background: transparent !important;');
  });

  it('does not target fragile shared geometry or customization selectors', () => {
    for (const selector of [
      '.middle-area',
      '.all-webcam-wrapper-inner',
      '.vertical-webcams-wrapper',
      '.footer-icon-bg',
      '.primary-button',
      '.secondary-button',
    ]) {
      expect(css).not.toContain(selector);
    }
  });

  it('floats the notifications panel like the docked side panels', () => {
    expect(css).toMatch(
      /\[data-template='stage'\] \.notifications-panel \{[^}]*margin-top: 0\.75rem;[^}]*border-radius: 1\.125rem;/s,
    );
  });

  it('rounds the whiteboard canvas corners like the floating cards', () => {
    expect(css).toMatch(
      /\[data-template='stage'\] \.wb-canvas-stage \{[^}]*border-radius: 1\.125rem;/,
    );
  });

  it('floats the vertical webcam side rail but not the portrait bottom bar', () => {
    expect(css).toContain(
      "[data-template='stage'] .pnm-webcams-vertical:not(.vertical-bottom-layout) {",
    );
    expect(css).toContain('max-height: calc(100% - 1.5rem);');
  });

  it('floats the docked side panels like the console deck', () => {
    for (const panel of [
      '.chat-panel',
      '.participants-panel',
      '.polls-panel',
      '.breakout-rooms-panel',
    ]) {
      expect(css).toContain(`[data-template='stage'] ${panel}`);
      expect(css).toContain(`[data-template='stage'] ${panel} > .side-panel-bg-color`);
    }
  });

  it('floats the shared notepad only when docked as a side panel', () => {
    expect(css).toContain(
      "[data-template='stage'] .shared-notepad-panel:has(.notepad-side-panel) {",
    );
    expect(css).toContain(
      "[data-template='stage'] .shared-notepad-panel .notepad-side-panel .inner {",
    );
    expect(css).not.toMatch(/\[data-template='stage'\] \.shared-notepad-panel \{/);
  });

  it('loads template styles for every non-room screen', () => {
    for (const file of ['StageGate.tsx', 'Loading.tsx', 'Error.tsx']) {
      expect(read(`../screens/${file}`)).toContain("import '../style.css'");
    }
  });

  it('deepens the dark theme with extra washes and glass surfaces', () => {
    expect(css).toMatch(/body\.dark \.plugNmeet-app \{[^}]*--st-surface-1: #071022;/s);
    expect(css).toContain('--st-spot-c: rgba(45, 212, 191, 0.12);');
    expect(css).toContain(
      'radial-gradient(64% 48% at 50% 112%, var(--st-spot-c), transparent 72%)',
    );
    expect(css).toMatch(/body\.dark \.stage-console-deck \{[^}]*saturate\(140%\)/s);
  });

  it('hugs the console content instead of stretching across the stage', () => {
    expect(css).toContain('width: fit-content;');
    expect(css).toContain('max-width: 100%;');
    expect(css).not.toContain('max-width: 60rem;');
  });

  it('keeps the device wrapper and centered message card classes separate', () => {
    expect(css).not.toContain('.stage-gate-device');
    expect(css).not.toContain('.stage-gate-panel');
    expect(css).toContain("[data-template='stage'] .stage-gate-message {");
  });

  it('never adds overflow to the header, console or deck roots', () => {
    expect(css).not.toMatch(/header#main-header\s*\{[^}]*overflow/);
    expect(css).not.toMatch(/\.stage-console\s*\{[^}]*overflow/);
    expect(css).not.toMatch(/\.stage-console-deck\s*\{[^}]*overflow/);
  });
});
