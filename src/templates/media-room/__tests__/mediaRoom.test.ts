// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  currentUser: null as null | { isRecorder?: boolean },
  recordingBlock: { allowed: false, active: false },
  mainArea: {
    activeSidePanel: 'PARTICIPANTS' as string | null,
    hasScreenShareSubscribers: true,
    hasVideoSubscribers: true,
  },
  customInputs: [] as Array<Record<string, unknown>>,
  videoInputs: [] as Array<Record<string, unknown>>,
  layoutInputs: [] as Array<Record<string, unknown>>,
  videoLayout: {
    showVerticalVideoView: true,
    showVideoElms: true,
    pinCamUserId: 'user-1' as string | undefined,
  },
  middleAreaOpen:
    'pb-[300px] md:pb-0 md:pe-[var(--side-panel-width,300px)] 3xl:pe-[var(--side-panel-width,340px)]',
  docking: { sidePanel: false, webcamStrip: false },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../sdk', async () => {
  const React = await import('react');
  const block =
    (testId: string) =>
    ({ className }: { className?: string } = {}) =>
      React.createElement('span', { 'data-testid': testId, className });
  const panel =
    (testId: string) =>
    ({ onResizeStateChange }: { onResizeStateChange?: (isResizing: boolean) => void }) =>
      React.createElement('section', {
        'data-testid': testId,
        'data-resize-callback': String(typeof onResizeStateChange === 'function'),
      });

  return {
    defineTemplate: (template: unknown) => template,
    StageDockingProvider: ({
      children,
      sidePanel = false,
      webcamStrip = false,
    }: {
      children?: React.ReactNode;
      sidePanel?: boolean;
      webcamStrip?: boolean;
    }) => {
      h.docking = { sidePanel, webcamStrip };
      return React.createElement(React.Fragment, null, children);
    },
    useBlockState: (id: string) =>
      id === 'recording' ? h.recordingBlock : { allowed: false, active: false },
    APP_LAYOUT_CLASSES: { middleAreaOpen: h.middleAreaOpen },
    Logo: block('sdk-logo'),
    RoomTitle: block('sdk-room-title'),
    Duration: block('sdk-duration'),
    ConnectionStatus: block('sdk-connection-status'),
    CountdownTimer: block('sdk-countdown-timer'),
    DarkThemeSwitcher: block('sdk-dark-theme-switcher'),
    UserNotifications: block('sdk-user-notifications'),
    VolumeControl: block('sdk-volume-control'),
    AIAgentStatus: block('sdk-ai-agent-status'),
    BackToMainButton: block('sdk-back-to-main'),
    MediaDegradationBanner: block('sdk-media-degradation-banner'),
    HeaderMenu: block('sdk-header-menu'),
    LayoutWrapper: ({
      children,
      ...props
    }: {
      children?: React.ReactNode;
      [key: string]: unknown;
    }) => {
      h.layoutInputs.push(props);
      return React.createElement(
        'div',
        { 'data-testid': 'layout-wrapper' },
        children as React.ReactNode,
      );
    },
    ActiveSpeakers: block('sdk-active-speakers'),
    Webcams: ({ mode }: { mode?: string }) =>
      React.createElement('span', { 'data-testid': 'sdk-webcams', 'data-mode': mode }),
    ScreenShare: block('sdk-screenshare'),
    Participants: panel('sdk-participants'),
    Chat: panel('sdk-chat'),
    useMainAreaState: () => h.mainArea,
    useMainAreaCustomCSS: (input: Record<string, unknown>) => {
      h.customInputs.push(input);
      return 'sdk-main-area-css';
    },
    useVideoLayout: (input: Record<string, unknown>) => {
      h.videoInputs.push(input);
      return h.videoLayout;
    },
  };
});

vi.mock('../../sdk/controls', async () => {
  const React = await import('react');
  const control = (testId: string) => () => React.createElement('span', { 'data-testid': testId });

  return {
    MicIcon: control('sdk-mic'),
    WebcamIcon: control('sdk-webcam'),
    ScreenShareIcon: control('sdk-screenshare-control'),
    ReactionsIcon: control('sdk-reactions'),
    RecordingIcon: control('sdk-recording-icon'),
    RecIconSVG: control('sdk-rec-icon'),
    ChatIcon: control('sdk-chat-toggle'),
    ParticipantsIcon: control('sdk-participants-count-toggle'),
    LeaveButton: control('sdk-leave'),
  };
});

vi.mock('../../sdk/unstable', () => ({
  store: {
    getState: () => ({ session: { currentUser: h.currentUser } }),
  },
}));

import ControlRail from '../ControlRail';
import Header from '../Header';
import Room from '../Room';
import Stage from '../Stage';
import mediaRoom from '../index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const render = async (element: ReactElement) => {
  await act(async () => {
    root?.render(element);
  });
};

const testIds = (elements: ArrayLike<Element>) =>
  Array.from(elements).map(
    (element) =>
      element.getAttribute('data-testid') ??
      element.querySelector('[data-testid]')?.getAttribute('data-testid') ??
      element.className,
  );

beforeEach(() => {
  h.currentUser = null;
  h.mainArea = {
    activeSidePanel: 'PARTICIPANTS',
    hasScreenShareSubscribers: true,
    hasVideoSubscribers: true,
  };
  h.recordingBlock = { allowed: false, active: false };
  h.customInputs = [];
  h.videoInputs = [];
  h.layoutInputs = [];
  h.videoLayout = {
    showVerticalVideoView: true,
    showVideoElms: true,
    pinCamUserId: 'user-1',
  };
  h.docking = { sidePanel: false, webcamStrip: false };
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

describe('media-room template', () => {
  it('registers with the lazy room', () => {
    expect(mediaRoom).toMatchObject({
      id: 'media-room',
      name: 'Media Room',
      Room: expect.anything(),
    });
  });

  it('composes Header followed by Stage', async () => {
    await render(createElement(Room));
    expect(h.docking).toEqual({ sidePanel: false, webcamStrip: true });
    const children = Array.from(container.querySelector('main')?.children ?? []);
    expect(children.map((child) => child.tagName)).toEqual(['HEADER', 'SPAN', 'DIV']);
    expect(children[0].id).toBe('main-header');
    expect(children[1].getAttribute('data-testid')).toBe('sdk-media-degradation-banner');
    expect(children[2].id).toBe('main-area');
  });

  it('keeps a centered room title and compact utility actions in the header', async () => {
    await render(createElement(Header));
    const header = container.querySelector('#main-header');
    expect(header).not.toBeNull();

    const left = header?.querySelector('.mr-header-left');
    const center = header?.querySelector('.mr-header-center');
    const right = header?.querySelector('.mr-header-right');

    expect(left?.querySelector('.mr-brand [data-testid="sdk-logo"]')).not.toBeNull();
    expect(testIds(left?.querySelectorAll('.mr-header-extras > *') ?? [])).toEqual([
      'sdk-ai-agent-status',
      'sdk-countdown-timer',
    ]);

    expect(center?.querySelector('.mr-header-title[data-testid="sdk-room-title"]')).not.toBeNull();
    expect(right?.querySelector('[data-testid="sdk-back-to-main"]')).not.toBeNull();
    expect(right?.querySelector('[data-testid="sdk-duration"]')).not.toBeNull();
    expect(testIds(right?.querySelectorAll('.mr-header-actions > *') ?? [])).toEqual([
      'sdk-user-notifications',
      'sdk-connection-status',
      'sdk-volume-control',
      'sdk-header-menu',
    ]);
    expect(
      right?.querySelector('.mr-header-tool [data-testid="sdk-connection-status"]'),
    ).not.toBeNull();
    expect(
      right?.querySelector('.mr-header-tool [data-testid="sdk-volume-control"]'),
    ).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-dark-theme-switcher"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-recording-indicator"]')).toBeNull();

    expect(container.children[1].getAttribute('data-testid')).toBe('sdk-media-degradation-banner');
  });

  it('hides the header and control rail for recorders', async () => {
    h.currentUser = { isRecorder: true };
    await render(createElement(Header));
    await render(createElement(ControlRail));
    expect(container.querySelector('#main-header')).toBeNull();
    expect(container.querySelector('#main-footer')?.classList.contains('hidden')).toBe(true);
  });

  it('renders the control rail beside the stage and panels', async () => {
    h.recordingBlock = { allowed: true, active: false };
    await render(createElement(Stage));

    const mainArea = container.querySelector('#main-area');
    expect(mainArea?.className).toContain('plugNmeet-app-main-area');
    expect(mainArea?.className).toContain('sdk-main-area-css');

    const middle = container.querySelector('.middle-area');
    expect(middle?.className).toContain('middle-area');
    expect(middle?.className).toContain(h.middleAreaOpen);
    expect(
      middle?.querySelector('.mr-stage-shell > [data-testid="layout-wrapper"]'),
    ).not.toBeNull();
    expect(middle?.querySelector('#main-footer')).toBeNull();

    const footer = container.querySelector('#main-area .inner > #main-footer');
    expect(footer?.className).toContain('mr-rail');
    expect(footer?.querySelectorAll('.mr-rail-group')).toHaveLength(2);
    expect(footer?.querySelectorAll('.mr-rail-group .footer-icon')).toHaveLength(0);
    expect(testIds(footer?.querySelectorAll('.mr-rail-nav > *') ?? [])).toEqual([
      'sdk-chat-toggle',
      'sdk-participants-count-toggle',
    ]);
    expect(testIds(footer?.querySelectorAll('.mr-rail-media > *') ?? [])).toEqual([
      'sdk-mic',
      'sdk-webcam',
      'sdk-screenshare-control',
      'sdk-reactions',
      'sdk-recording-icon',
    ]);
    expect(footer?.querySelector('.mr-rail-divider')).not.toBeNull();
    expect(footer?.querySelector('.mr-rail-leave [data-testid="sdk-leave"]')).not.toBeNull();
    expect(footer?.querySelector('[data-testid="sdk-whiteboard"]')).toBeNull();
    expect(footer?.querySelector('[data-testid="sdk-polls"]')).toBeNull();

    const layout = middle?.querySelector('[data-testid="layout-wrapper"]');
    expect(testIds(layout?.children ?? [])).toEqual([
      'sdk-active-speakers',
      'sdk-webcams',
      'sdk-screenshare',
    ]);
    expect(layout?.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-mode')).toBe(
      'vertical',
    );

    const panels = Array.from(container.querySelectorAll('#main-area .inner > *'));
    expect(panels).toHaveLength(4);
    expect(panels[0].classList.contains('middle-area')).toBe(true);
    expect(panels[1].getAttribute('data-testid')).toBe('sdk-participants');
    expect(panels[2].getAttribute('data-testid')).toBe('sdk-chat');
    expect(panels[3].id).toBe('main-footer');
    expect(panels[1].getAttribute('data-resize-callback')).toBe('true');
    expect(panels[2].getAttribute('data-resize-callback')).toBe('true');
  });

  it('shows the admin recording control or a read-only recording status', async () => {
    const freshRender = async () => {
      await act(async () => {
        root?.unmount();
      });
      root = createRoot(container);
      await render(createElement(ControlRail));
    };

    h.recordingBlock = { allowed: true, active: false };
    await freshRender();
    expect(container.querySelector('[data-testid="sdk-recording-icon"]')).not.toBeNull();
    expect(container.querySelector('[role="status"]')).toBeNull();

    h.recordingBlock = { allowed: false, active: true };
    await freshRender();
    const status = container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status?.querySelector('.tooltip')?.textContent).toBe('notifications.session-recording');
    expect(container.querySelector('[data-testid="sdk-recording-icon"]')).toBeNull();

    h.recordingBlock = { allowed: false, active: false };
    await freshRender();
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-recording-icon"]')).toBeNull();
  });

  it('passes the expected composition inputs and falls back to grid webcams', async () => {
    h.videoLayout = { showVerticalVideoView: false, showVideoElms: true, pinCamUserId: undefined };
    await render(createElement(Stage));

    expect(h.layoutInputs).toEqual([
      {
        isActiveScreenShare: true,
        showVideoElms: true,
        showVerticalVideoView: false,
        pinCamUserId: undefined,
      },
    ]);
    expect(container.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-mode')).toBe(
      'grid',
    );
    expect(h.customInputs).toEqual([
      {
        hasScreenShareSubscribers: true,
        isActiveWhiteboard: false,
        isActiveExternalMediaPlayer: false,
        isActiveDisplayExternalLink: false,
        isActiveCentralNotepad: false,
      },
    ]);
    expect(h.videoInputs).toEqual([
      {
        hasScreenShareSubscribers: true,
        isActiveWhiteboard: false,
        isActiveExternalMediaPlayer: false,
        isActiveDisplayExternalLink: false,
        isActiveCentralNotepad: false,
        hasVideoSubscribers: true,
      },
    ]);
  });

  it('uses the shared middle-area class when a side panel is active', async () => {
    h.mainArea = { ...h.mainArea, activeSidePanel: null };
    await render(createElement(Stage));
    expect(container.querySelector('.middle-area')?.className).not.toContain(h.middleAreaOpen);
  });

  it('keeps the template styles scoped and the stage surface transparent', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

    expect(css).toMatch(/@layer template\s*\{/);
    const selectorLines = css
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.endsWith('{'));
    const violations = selectorLines.filter(
      (line) =>
        !line.startsWith('@') &&
        !line.startsWith("[data-template='media-room']") &&
        !line.startsWith('body.dark'),
    );
    expect(violations).toEqual([]);

    const importantLines = css.split('\n').filter((line) => line.includes('!important'));
    expect(importantLines.length).toBeGreaterThan(0);
    expect(importantLines.length).toBeLessThan(150);

    expect(css).toContain(
      "[data-template='media-room'] .mr-stage-shell > .middle-fullscreen-wrapper",
    );
    expect(css).toContain("[data-template='media-room'] .video-camera-item .name");
    expect(css).toContain("[data-template='media-room'] .active-speakers-wrap");
    expect(css).toContain("[data-template='media-room'] .mr-rail");
    expect(css).toContain("[data-template='media-room'] .mr-rail-group");
    expect(css).toMatch(/\.mr-rail[\s\S]*?\.footer-icon-bg/);
    expect(css).toContain('inset-inline-end: var(--mr-rail-width) !important');
    expect(css).toContain('--mr-rail-width');
    expect(css).toContain("[data-template='media-room'] .mr-rail .reactions > div");
    expect(css).toContain('translate: 0 -50% !important');
    expect(css).toContain('bottom: 4.5rem !important');
    expect(css).toContain('.mr-rail .micro-muted-tooltip');

    expect(css).not.toMatch(/\.middle-fullscreen-wrapper\s*\{[^}]*background:/);
    expect(css).not.toContain('.pnm-webcams');
  });

  it('keeps the surface light rather than a dark backdrop card', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

    expect(css).not.toMatch(/\.mr-stage-shell\s*\{[^}]*background:/);
    expect(css).toContain('--mr-surface');
    expect(css).toContain('--mr-border');
    expect(css).toContain('--mr-accent');
    expect(css).toContain('body.dark');
  });
});
