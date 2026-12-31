// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  currentUser: null as null | { isRecorder?: boolean },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../sdk/unstable', () => ({
  store: {
    getState: () => ({ session: { currentUser: h.currentUser } }),
  },
}));

vi.mock('../../sdk', async () => {
  const React = await import('react');
  const component =
    (testId: string) =>
    ({ children }: { children?: React.ReactNode } = {}) =>
      React.createElement('span', { 'data-testid': `sdk-${testId}` }, children ?? `sdk-${testId}`);

  return {
    Logo: component('logo'),
    RoomTitle: component('room-title'),
    Duration: component('duration'),
    ConnectionStatus: component('connection-status'),
    CountdownTimer: component('countdown-timer'),
    DarkThemeSwitcher: component('dark-theme-switcher'),
    UserNotifications: component('user-notifications'),
    VolumeControl: component('volume-control'),
    AIAgentStatus: component('ai-agent-status'),
    BackToMainButton: component('back-to-main'),
    MediaDegradationBanner: component('media-degradation-banner'),
    HeaderMenu: ({ extraItems }: { extraItems?: React.ReactNode } = {}) =>
      React.createElement(
        'span',
        { 'data-testid': 'sdk-header-menu' },
        extraItems ?? 'sdk-header-menu',
      ),
    DefaultStage: () => React.createElement('section', { 'data-testid': 'sdk-default-stage' }),
  };
});

vi.mock('../../sdk/controls', async () => {
  const React = await import('react');
  const component =
    (testId: string) =>
    ({ children }: { children?: React.ReactNode } = {}) =>
      React.createElement('span', { 'data-testid': `sdk-${testId}` }, children ?? `sdk-${testId}`);

  return {
    MicIcon: component('mic'),
    WebcamIcon: component('webcam'),
    ScreenShareIcon: component('screenshare'),
    WhiteboardIcon: component('whiteboard'),
    ReactionsIcon: component('reactions'),
    NotepadIcon: component('notepad'),
    PollsIcon: component('polls'),
    BreakoutIcon: component('breakout'),
    TranslationIcon: component('translation'),
    InsightsAiChatIcon: component('insights-ai-chat'),
    RecordingIcon: component('recording'),
    ParticipantsIcon: component('participants-toggle'),
    ChatIcon: component('chat-toggle'),
    MoreMenuIcon: ({ extraItems }: { extraItems?: React.ReactNode } = {}) =>
      React.createElement(
        'span',
        { 'data-testid': 'sdk-more-menu' },
        extraItems ?? 'sdk-more-menu',
      ),
    LeaveButton: component('leave'),
  };
});

import Header from '../Header';
import Footer from '../Footer';
import Room from '../Room';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const render = async (element: ReactElement) => {
  await act(async () => {
    root?.render(element);
  });
};

const testIds = (elements: HTMLCollection) =>
  Array.from(elements).map(
    (element) =>
      element.getAttribute('data-testid') ??
      element.querySelector('[data-testid]')?.getAttribute('data-testid') ??
      element.className,
  );

beforeEach(() => {
  h.currentUser = { isRecorder: false };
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

describe('default template room composition', () => {
  it('preserves the header structure and places the degradation banner after it', async () => {
    await render(createElement(Header));

    const header = container.querySelector<HTMLElement>('#main-header');
    expect(header).not.toBeNull();
    expect(header?.className).toContain('min-h-[54px] 3xl:min-h-[68px]');
    expect(header?.getAttribute('aria-label')).toBe('header.aria-label');

    expect(testIds(header!.querySelector('.left')!.children)).toEqual([
      'sdk-logo',
      'sdk-dark-theme-switcher',
      'sdk-countdown-timer',
      'sdk-ai-agent-status',
    ]);
    expect(header?.querySelector('.middle [data-testid="sdk-room-title"]')).not.toBeNull();
    expect(testIds(header!.querySelector('.right')!.children)).toEqual([
      'sdk-back-to-main',
      'sdk-duration',
      'sdk-user-notifications',
      'sdk-connection-status',
      'sdk-volume-control',
      'sdk-header-menu',
    ]);
    expect(container.lastElementChild?.getAttribute('data-testid')).toBe(
      'sdk-media-degradation-banner',
    );
  });

  it('hides the header composition for the recorder', async () => {
    h.currentUser = { isRecorder: true };
    await render(createElement(Header));
    expect(container.firstChild).toBeNull();
  });

  it('preserves footer wrappers, order, and chat toggles', async () => {
    await render(createElement(Footer));

    const footer = container.querySelector<HTMLElement>('#main-footer');
    expect(footer).not.toBeNull();
    expect(footer?.className).toContain('h-[54px] 3xl:h-[76px]');
    expect(footer?.className).not.toContain('hidden');

    expect(testIds(footer!.querySelector('.footer-left')!.children)).toEqual([
      'sdk-mic',
      'sdk-webcam',
    ]);
    expect(testIds(footer!.querySelector('.footer-middle')!.children)).toEqual([
      'sdk-screenshare',
      'sdk-whiteboard',
      'sdk-reactions',
      'sdk-notepad',
      'sdk-polls',
      'sdk-breakout',
      'sdk-translation',
      'sdk-insights-ai-chat',
      'sdk-recording',
      'sdk-participants-toggle',
      'sdk-chat-toggle',
      'sdk-more-menu',
      'sdk-leave',
    ]);
    expect(testIds(footer!.querySelector('.footer-right')!.children)).toEqual([
      'sdk-participants-toggle',
      'sdk-chat-toggle',
      'line h-6 w-px bg-Gray-200 dark:bg-Gray-700',
      'sdk-leave',
    ]);
  });

  it('keeps the footer mounted with its existing hidden class for the recorder', async () => {
    h.currentUser = { isRecorder: true };
    await render(createElement(Footer));
    const footer = container.querySelector('#main-footer');
    expect(footer).not.toBeNull();
    expect(footer?.className).toContain('hidden');
  });

  it('forwards extra menu items to the default header and footer menus', async () => {
    await render(
      createElement(Header, {
        extraItems: createElement('span', { 'data-testid': 'header-extra-item' }),
      }),
    );
    expect(
      container.querySelector('[data-testid="sdk-header-menu"] [data-testid="header-extra-item"]'),
    ).not.toBeNull();

    await render(
      createElement(Footer, {
        extraItems: createElement('span', { 'data-testid': 'footer-extra-item' }),
      }),
    );
    expect(
      container.querySelector('[data-testid="sdk-more-menu"] [data-testid="footer-extra-item"]'),
    ).not.toBeNull();
  });

  it('composes the default room from Header, DefaultStage, and Footer', async () => {
    await render(createElement(Room));

    const main = container.querySelector<HTMLElement>('main.plugNmeet-app');
    expect(main).not.toBeNull();
    expect(main?.getAttribute('aria-label')).toBe('Main content');
    expect(
      Array.from(main!.children).map(
        (element) => element.id || element.getAttribute('data-testid'),
      ),
    ).toEqual(['main-header', 'sdk-media-degradation-banner', 'sdk-default-stage', 'main-footer']);
  });
});
