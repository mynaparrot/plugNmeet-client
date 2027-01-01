// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  landing: { current: {} as Record<string, any> },
  device: { current: {} as Record<string, any> },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../../sdk', async () => {
  const React = await import('react');
  return {
    Logo: () => React.createElement('span', { 'data-testid': 'logo' }),
    RoomTitle: ({ className }: { className?: string }) =>
      React.createElement('h2', { 'data-testid': 'room-title', className }),
    useLandingController: () => h.landing.current,
    useDeviceSetupController: () => h.device.current,
  };
});
vi.mock('../../sdk/landing', async () => {
  const React = await import('react');
  return {
    DevicePanel: () => React.createElement('div', { 'data-testid': 'device-panel' }),
    LoadingIcon: ({ className }: { className?: string }) =>
      React.createElement('span', { 'data-testid': 'loading-icon', className }),
    Volume: () => React.createElement('span', { 'data-testid': 'volume' }),
  };
});

import Landing from '../screens/Landing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const render = async () => {
  await act(async () => {
    root?.render(createElement(Landing));
  });
};

const button = (label: string) =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
    (item) => item.textContent === label,
  );

beforeEach(() => {
  h.landing.current = {
    joinPrompt: 'landing.join-prompt',
    join: vi.fn(),
    joinAsListener: vi.fn(),
    isJoinRequested: false,
    message: undefined,
  };
  h.device.current = {
    selectedAudioDevice: '',
    selectedVideoDevice: '',
    enableDevices: vi.fn().mockResolvedValue(undefined),
    micLocked: false,
    webcamLocked: false,
    isWebcamAllowed: true,
    isHybrid: false,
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

describe('webinar landing', () => {
  it('renders the green room dialog with room identity and device setup', async () => {
    await render();

    const dialog = container.querySelector('.wb-landing');
    expect(dialog?.getAttribute('role')).toBe('dialog');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.getAttribute('aria-labelledby')).toBe('wb-landing-title');
    expect(container.querySelector('[data-testid="logo"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="room-title"]')?.className).toBe(
      'wb-landing-room-title',
    );
    expect(container.querySelector('#wb-landing-title')?.textContent).toBe('landing.ready-to-join');
    expect(container.querySelector('.wb-landing-lede')?.textContent).toBe('landing.join-prompt');
    expect(container.querySelector('[data-testid="device-panel"]')).not.toBeNull();
    expect(container.querySelector('.wb-landing-card-title')?.textContent).toBe(
      'landing.modal-title',
    );
  });

  it('keeps listen-only primary until a device is enabled', async () => {
    await render();

    const listener = container.querySelector<HTMLButtonElement>('#listenOnlyJoin');
    expect(listener?.textContent).toContain('landing.join-as-listener-btn');
    expect(listener?.className).toContain('wb-landing-btn-primary');

    const enable = button('landing.enable-mic-cam-btn');
    expect(enable?.className).toContain('wb-landing-btn-secondary');

    await act(async () => {
      listener?.click();
    });
    expect(h.landing.current.joinAsListener).toHaveBeenCalledTimes(1);

    await act(async () => {
      enable?.click();
    });
    expect(h.device.current.enableDevices).toHaveBeenCalledTimes(1);
  });

  it('shows join with devices and listener alternative when devices are selected', async () => {
    h.device.current.selectedAudioDevice = 'mic-1';
    await render();

    const join = button('join');
    expect(join?.className).toContain('wb-landing-btn-primary');
    const listener = container.querySelector<HTMLButtonElement>('#listenOnlyJoin');
    expect(listener?.className).toContain('wb-landing-btn-secondary');

    await act(async () => {
      join?.click();
    });
    expect(h.landing.current.join).toHaveBeenCalledTimes(1);
  });

  it('offers only listen-only when microphone and camera are unavailable', async () => {
    h.device.current.micLocked = true;
    h.device.current.webcamLocked = true;
    await render();

    expect(button('landing.enable-mic-cam-btn')).toBeUndefined();
    expect(button('landing.enable-cam-btn')).toBeUndefined();
    expect(button('landing.enable-mic-btn')).toBeUndefined();
    const listener = container.querySelector<HTMLButtonElement>('#listenOnlyJoin');
    expect(listener?.textContent).toContain('landing.join-as-listener-btn');
    expect(listener?.className).toContain('wb-landing-btn-primary');
  });

  it('offers only join in hybrid mode', async () => {
    h.device.current.isHybrid = true;
    await render();

    expect(button('join')).not.toBeUndefined();
    expect(container.querySelector('#listenOnlyJoin')).toBeNull();
  });

  it('shows connecting status instead of actions', async () => {
    h.landing.current.message = 'landing.connecting-media-server';
    await render();

    const status = container.querySelector('.wb-landing-status');
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.textContent).toContain('landing.connecting-media-server');
    expect(container.querySelector('[data-testid="loading-icon"]')?.className).toContain(
      'animate-spin',
    );
    expect(container.querySelector('.wb-landing-actions button')).toBeNull();
  });
});
