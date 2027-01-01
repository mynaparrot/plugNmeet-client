// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ComponentType, ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
  blocks: {} as Record<string, { allowed: boolean; active: boolean }>,
  mainArea: {} as Record<string, unknown>,
  notepadPlacement: 'floating' as 'central' | 'side' | 'floating',
  videoLayout: {} as Record<string, unknown>,
  layoutInputs: [] as Array<Record<string, unknown>>,
  customInputs: [] as Array<Record<string, unknown>>,
  videoInputs: [] as Array<Record<string, unknown>>,
  openPanel: vi.fn(),
  closePanel: vi.fn(),
  refreshWhiteboard: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@headlessui/react', async () => {
  const React = await import('react');
  return {
    Menu: ({ children }: { children: (state: { open: boolean }) => React.ReactNode }) =>
      React.createElement(React.Fragment, null, children({ open: false })),
    MenuButton: ({ children, ...props }: { children: React.ReactNode }) =>
      React.createElement('button', props, children),
    MenuItems: ({
      children,
      transition: _transition,
      anchor: _anchor,
      ...props
    }: {
      children: React.ReactNode;
      transition?: boolean;
      anchor?: string;
    }) => React.createElement('div', props, children),
  };
});

vi.mock('../../sdk', async () => {
  const React = await import('react');
  const block =
    (testId: string) =>
    ({ className }: { className?: string } = {}) =>
      React.createElement('span', { 'data-testid': testId, className });
  return {
    defineTemplate: (template: unknown) => template,
    openPanel: h.openPanel,
    closePanel: h.closePanel,
    refreshWhiteboard: h.refreshWhiteboard,
    useBlockState: (id: string) => h.blocks[id] ?? { allowed: false, active: false },
    RoomTitle: block('sdk-room-title'),
    AIAgentStatus: block('sdk-ai-agent-status'),
    BackToMainButton: block('sdk-back-to-main'),
    ConnectionStatus: block('sdk-connection-status'),
    CountdownTimer: block('sdk-countdown-timer'),
    DarkThemeSwitcher: block('sdk-dark-theme-switcher'),
    Duration: block('sdk-duration'),
    UserNotifications: block('sdk-user-notifications'),
    VolumeControl: block('sdk-volume-control'),
    AdminMenus: block('sdk-admin-menus'),
    IconsInMenu: ({ exposeSecondaryTools }: { exposeSecondaryTools?: boolean }) =>
      React.createElement('span', {
        'data-testid': 'sdk-icons-in-menu',
        'data-expose-secondary-tools': String(!!exposeSecondaryTools),
      }),
    HeaderMenu: ({
      extraItems,
      showLabel,
      hideLeaveItem,
    }: {
      extraItems?: React.ReactNode;
      showLabel?: boolean;
      hideLeaveItem?: boolean;
    } = {}) =>
      React.createElement(
        'button',
        {
          type: 'button',
          'data-testid': 'sdk-header-menu',
          'data-show-label': String(!!showLabel),
          'data-hide-leave-item': String(!!hideLeaveItem),
        },
        showLabel
          ? React.createElement(
              'span',
              { 'data-testid': 'sdk-header-menu-label' },
              'header.menus.menu',
            )
          : null,
        React.createElement('span', { 'data-testid': 'sdk-header-menu-extra' }, extraItems),
      ),
    MediaDegradationBanner: block('sdk-media-degradation-banner'),
    ActiveSpeakers: block('sdk-active-speakers'),
    ScreenShare: block('sdk-screenshare'),
    Whiteboard: block('sdk-whiteboard'),
    InsightsAiChat: block('sdk-insights-ai-chat'),
    Transcription: block('sdk-transcription'),
    ExternalMediaPlayer: block('sdk-external-media-player'),
    ExternalLink: block('sdk-external-link'),
    BreakoutRooms: block('sdk-breakout-rooms'),
    SharedNotepad: ({ slot }: { slot?: string }) =>
      React.createElement('span', {
        'data-testid': `sdk-shared-notepad-${slot ?? 'auto'}`,
      }),
    Webcams: ({ mode, pinUserId }: { mode?: string; pinUserId?: string }) =>
      React.createElement('span', {
        'data-testid': 'sdk-webcams',
        'data-mode': mode,
        'data-pin': pinUserId ?? '',
      }),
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
    Chat: block('sdk-chat'),
    Participants: block('sdk-participants'),
    Polls: block('sdk-polls'),
    getSharedNotepadPlacement: () => h.notepadPlacement,
    isCentralNotepadVisible: ({
      placement,
      isActiveSharedNotePad,
      hasScreenShareSubscribers,
      isActiveWhiteboard,
      isActiveExternalMediaPlayer,
      isActiveDisplayExternalLink,
    }: {
      placement: string;
      isActiveSharedNotePad: boolean;
      hasScreenShareSubscribers: boolean;
      isActiveWhiteboard: boolean;
      isActiveExternalMediaPlayer?: boolean;
      isActiveDisplayExternalLink?: boolean;
    }) =>
      placement === 'central' &&
      isActiveSharedNotePad &&
      !hasScreenShareSubscribers &&
      !isActiveWhiteboard &&
      !isActiveExternalMediaPlayer &&
      !isActiveDisplayExternalLink,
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
  const gatedControl = (blockId: string, testId: string) => () =>
    h.blocks[blockId]?.allowed
      ? React.createElement('button', { type: 'button', 'data-testid': testId })
      : null;
  const mediaControl =
    (blockId: string, testId: string) =>
    ({ menuPlacement }: { menuPlacement?: string } = {}) =>
      h.blocks[blockId]?.allowed
        ? React.createElement('button', {
            type: 'button',
            'data-testid': testId,
            'data-menu-placement': menuPlacement ?? '',
          })
        : null;
  const labeledControl =
    (blockId: string, testId: string) =>
    ({
      showLabel,
      label,
      showOnCompact,
      recordSymbol,
    }: {
      showLabel?: boolean;
      label?: { idle: string; active: string };
      showOnCompact?: boolean;
      recordSymbol?: boolean;
    } = {}) =>
      h.blocks[blockId]?.allowed
        ? React.createElement(
            'button',
            {
              type: 'button',
              'data-testid': testId,
              'data-show-label': String(!!showLabel),
              'data-show-on-compact': String(!!showOnCompact),
              'data-record-symbol': String(!!recordSymbol),
              'data-label-idle': label?.idle ?? '',
              'data-label-active': label?.active ?? '',
            },
            showLabel ? (label?.idle ?? '') : '',
          )
        : null;
  const reactionsControl = ({
    placement,
    showRaiseHandLabel,
  }: { placement?: string; showRaiseHandLabel?: boolean } = {}) =>
    h.blocks.reactions?.allowed
      ? React.createElement('button', {
          type: 'button',
          'data-testid': 'sdk-reactions',
          'data-placement': placement ?? '',
          'data-show-raise-hand-label': String(!!showRaiseHandLabel),
        })
      : null;
  return {
    MicIcon: mediaControl('microphone', 'sdk-mic'),
    WebcamIcon: mediaControl('webcam', 'sdk-webcam'),
    ScreenShareIcon: labeledControl('screenShareControl', 'sdk-screenshot'),
    WhiteboardIcon: gatedControl('whiteboardControl', 'sdk-whiteboard-control'),
    NotepadIcon: gatedControl('notepadControl', 'sdk-notepad-control'),
    ReactionsIcon: reactionsControl,
    RecordingIcon: labeledControl('recording', 'sdk-recording'),
    TranslationIcon: gatedControl('translation', 'sdk-translation'),
    InsightsAiChatIcon: gatedControl('insightsAiChatControl', 'sdk-ai-chat-control'),
    BreakoutIcon: gatedControl('breakoutControl', 'sdk-breakout-control'),
    ParticipantsIcon: gatedControl('participantsToggle', 'sdk-participants-toggle'),
    MoreMenuIcon: gatedControl('moreMenu', 'sdk-more-menu'),
    LeaveButton: () =>
      React.createElement('button', { type: 'button', 'data-testid': 'sdk-leave' }),
  };
});

vi.mock('../../sdk/unstable', () => ({
  useAppSelector: (selector: (state: Record<string, any>) => unknown) => selector(h.state.current),
}));

import EngagementPanel from '../EngagementPanel';
import Header from '../Header';
import Room from '../Room';
import Stage from '../Stage';
import webinar from '../index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const makeState = () => ({
  session: {
    currentUser: { isRecorder: false, metadata: { isAdmin: false } },
    isActiveRecording: false,
    isActiveRtmpBroadcasting: false,
    totalVideoSubscribers: 2,
  },
  bottomIconsActivity: {
    activeSidePanel: 'PARTICIPANTS' as string | null,
    isActiveScreenshare: false,
  },
  participants: { entities: {} as Record<string, any> },
});

let container: HTMLDivElement;
let root: Root | null = null;

const render = async (element: ReactElement) => {
  await act(async () => {
    root?.render(element);
  });
};

const freshRender = async (element: ReactElement) => {
  await act(async () => {
    root?.unmount();
  });
  root = createRoot(container);
  await render(element);
};

beforeEach(() => {
  h.state.current = makeState();
  h.blocks = {
    chat: { allowed: true, active: true },
    polls: { allowed: true, active: false },
    pollsControl: { allowed: true, active: false },
    participants: { allowed: true, active: false },
    microphone: { allowed: true, active: false },
    webcam: { allowed: true, active: false },
    screenShareControl: { allowed: false, active: false },
    whiteboardControl: { allowed: false, active: false },
    notepadControl: { allowed: false, active: false },
    reactions: { allowed: true, active: false },
    recording: { allowed: false, active: false },
    translation: { allowed: false, active: false },
    insightsAiChatControl: { allowed: false, active: false },
    breakoutControl: { allowed: false, active: false },
  };
  h.mainArea = {
    activeSidePanel: 'PARTICIPANTS',
    isActiveSharedNotePad: false,
    hasScreenShareSubscribers: true,
    hasVideoSubscribers: true,
    isActiveWhiteboard: false,
    isActiveExternalMediaPlayer: false,
    isActiveDisplayExternalLink: false,
  };
  h.notepadPlacement = 'floating';
  h.videoLayout = {
    showVerticalVideoView: true,
    showVideoElms: true,
    pinCamUserId: undefined,
  };
  h.layoutInputs = [];
  h.customInputs = [];
  h.videoInputs = [];
  h.openPanel.mockReset();
  h.closePanel.mockReset();
  h.refreshWhiteboard.mockReset();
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

describe('webinar template', () => {
  it('registers the Webinar template with a lazy room', () => {
    expect(webinar).toMatchObject({
      id: 'webinar',
      name: 'Webinar',
      Room: expect.anything(),
      Loading: expect.anything(),
      Error: expect.anything(),
      Landing: expect.anything(),
    });
  });

  it('lays out the stage beside the inline engagement panel on desktop', async () => {
    await render(createElement(Room));

    expect(container.querySelector('#main-header')).not.toBeNull();
    const main = container.querySelector('main');
    expect(main?.className).not.toContain('wb-expanded');
    const body = container.querySelector('#main-area .wb-body');
    expect(Array.from(body?.children ?? []).map((child) => child.getAttribute('class'))).toEqual([
      'wb-stage',
      expect.stringContaining('wb-engage'),
    ]);
    expect(container.querySelector('.wb-engage [role="tablist"]')).not.toBeNull();
    expect(container.querySelector('.wb-engage [data-testid="sdk-chat"]')).not.toBeNull();
    expect(container.querySelector('.wb-engage [data-testid="sdk-polls"]')).not.toBeNull();
    expect(container.querySelector('.wb-engage [data-testid="sdk-participants"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="sdk-participants"]')).toHaveLength(1);
    expect(
      Array.from(container.querySelectorAll('.wb-engage [role="tab"]')).map(
        (tab) => tab.textContent,
      ),
    ).toEqual(['webinar.chat', 'left-panel.polls-tab', 'left-panel.participants-tab']);
    expect(
      container.querySelector('.wb-engage [role="tab"][aria-selected="true"]')?.textContent,
    ).toBe('left-panel.participants-tab');
    expect(container.querySelector('.wb-engage')?.className).toContain('wb-engage-open');
    expect(h.openPanel).not.toHaveBeenCalled();
    expect(container.querySelector('.wb-engage .chat-panel')).toBeNull();
  });

  it('keeps a clean recorder view without chrome, tabs, or controls', async () => {
    h.state.current.session.currentUser = { isRecorder: true, metadata: {} };
    await render(createElement(Room));

    expect(container.querySelector('#main-header')).toBeNull();
    expect(container.querySelector('.wb-engage')).toBeNull();
    expect(container.querySelector('.wb-expand')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-more-menu"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-participants-toggle"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-header-menu"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-participants"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-screenshare"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-webcams"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-breakout-rooms"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-shared-notepad-panel"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-shared-notepad-central"]')).not.toBeNull();
    expect(h.openPanel).not.toHaveBeenCalled();
  });

  it('expands and restores the stage with click and Escape', async () => {
    await render(createElement(Room));

    const expand = container.querySelector<HTMLButtonElement>('.wb-expand');
    expect(expand?.getAttribute('aria-pressed')).toBe('false');
    expect(expand?.getAttribute('aria-label')).toBe('webinar.expand');
    expect(container.querySelector('main')?.className).not.toContain('wb-expanded');

    await act(async () => {
      expand?.click();
    });
    expect(container.querySelector('main')?.className).toContain('wb-expanded');
    expect(container.querySelector('.wb-expand')?.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('.wb-expand')?.getAttribute('aria-label')).toBe(
      'webinar.collapse',
    );

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(container.querySelector('main')?.className).not.toContain('wb-expanded');
    expect(container.querySelector('.wb-expand')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('refreshes the whiteboard after expanding and restoring the stage', async () => {
    await render(createElement(Room));
    expect(h.refreshWhiteboard).not.toHaveBeenCalled();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('.wb-expand')?.click();
    });
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(container.querySelector('main')?.className).toContain('wb-expanded');
    expect(h.refreshWhiteboard).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(container.querySelector('main')?.className).not.toContain('wb-expanded');
    expect(h.refreshWhiteboard).toHaveBeenCalledTimes(2);
  });
});

describe('webinar header', () => {
  it('groups devices, present, audience, and room controls with one labeled menu and visible exit', async () => {
    h.blocks.screenShareControl = { allowed: true, active: false };
    h.blocks.whiteboardControl = { allowed: true, active: false };
    h.blocks.recording = { allowed: true, active: false };
    await render(createElement(Header));

    const header = container.querySelector<HTMLElement>('#main-header');
    expect(header).not.toBeNull();
    expect(header?.className).toContain('bg-white');
    expect(header?.className).toContain('dark:bg-dark-primary');
    expect(container.querySelector('.wb-title')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-room-title"]')?.className).toContain(
      'text-Gray-950',
    );

    const timers = container.querySelector<HTMLElement>('.wb-header-main .wb-header-timers');
    expect(timers).not.toBeNull();
    expect(
      Array.from(timers!.querySelectorAll('[data-testid]')).map((item) =>
        item.getAttribute('data-testid'),
      ),
    ).toEqual(['sdk-duration', 'sdk-countdown-timer']);

    const actions = container.querySelector<HTMLElement>('.wb-header-actions');
    expect(actions).not.toBeNull();
    const utils = actions!.querySelector<HTMLElement>('.wb-header-utils');
    expect(utils).not.toBeNull();
    expect(
      Array.from(utils!.querySelectorAll('[data-testid]')).map((item) =>
        item.getAttribute('data-testid'),
      ),
    ).toEqual([
      'sdk-ai-agent-status',
      'sdk-back-to-main',
      'sdk-user-notifications',
      'sdk-connection-status',
      'sdk-volume-control',
    ]);
    expect(container.querySelector('[data-testid="sdk-dark-theme-switcher"]')).toBeNull();
    expect(
      Array.from(actions!.querySelectorAll('.wb-group')).map((group) => group.className),
    ).toEqual([
      'wb-group wb-group-devices',
      'wb-group wb-group-present',
      'wb-group wb-group-audience',
      'wb-group wb-group-room',
    ]);
    expect(actions!.querySelectorAll('.wb-sep')).toHaveLength(3);
    expect(actions!.querySelector('.wb-sep-present-before')).not.toBeNull();

    const devices = actions!.querySelector('.wb-group-devices');
    expect(Array.from(devices!.children).map((child) => child.getAttribute('data-testid'))).toEqual(
      ['sdk-mic', 'sdk-webcam'],
    );
    expect(
      devices!.querySelector('[data-testid="sdk-mic"]')?.getAttribute('data-menu-placement'),
    ).toBe('bottom');
    expect(
      devices!.querySelector('[data-testid="sdk-webcam"]')?.getAttribute('data-menu-placement'),
    ).toBe('bottom');

    const present = actions!.querySelector('.wb-group-present');
    expect(Array.from(present!.children).map((child) => child.getAttribute('data-testid'))).toEqual(
      ['sdk-screenshot', 'sdk-whiteboard-control', 'sdk-recording'],
    );
    const share = present!.querySelector('[data-testid="sdk-screenshot"]');
    expect(share?.getAttribute('data-show-on-compact')).toBe('true');
    expect(share?.getAttribute('data-show-label')).toBe('false');
    const recording = present!.querySelector('[data-testid="sdk-recording"]');
    expect(recording?.getAttribute('data-show-label')).toBe('false');
    expect(recording?.getAttribute('data-record-symbol')).toBe('true');

    const audience = actions!.querySelector('.wb-group-audience');
    const reactions = audience!.querySelector('[data-testid="sdk-reactions"]');
    expect(reactions?.getAttribute('data-placement')).toBe('bottom');
    expect(reactions?.getAttribute('data-show-raise-hand-label')).toBe('false');

    const room = actions!.querySelector('.wb-group-room');
    expect(Array.from(room!.children).map((child) => child.getAttribute('data-testid'))).toEqual([
      'sdk-header-menu',
      'sdk-leave',
    ]);
    const menus = container.querySelectorAll('[data-testid="sdk-header-menu"]');
    expect(menus).toHaveLength(1);
    const menu = menus[0];
    expect(menu.getAttribute('data-show-label')).toBe('true');
    expect(menu.getAttribute('data-hide-leave-item')).toBe('true');
    expect(menu.querySelector('[data-testid="sdk-header-menu-label"]')?.textContent).toBe(
      'header.menus.menu',
    );
    expect(menu.querySelector('[data-testid="sdk-icons-in-menu"]')).not.toBeNull();
    expect(
      menu
        .querySelector('[data-testid="sdk-icons-in-menu"]')
        ?.getAttribute('data-expose-secondary-tools'),
    ).toBe('true');
    expect(menu.querySelector('[data-testid="sdk-admin-menus"]')).not.toBeNull();

    expect(room!.querySelector('[data-testid="sdk-leave"]')).not.toBeNull();

    expect(container.querySelector('.wb-primary-controls')).toBeNull();
    expect(container.querySelector('.wb-direct-controls')).toBeNull();
    expect(container.querySelector('.wb-controls-trigger')).toBeNull();
    expect(container.querySelector('.wb-controls-menu')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-more-menu"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-participants-toggle"]')).toBeNull();
  });

  it('skips unavailable groups and dividers while keeping direct mic, webcam, menu, and exit', async () => {
    h.blocks.screenShareControl = { allowed: false, active: false };
    h.blocks.whiteboardControl = { allowed: false, active: false };
    h.blocks.recording = { allowed: false, active: false };
    h.blocks.reactions = { allowed: false, active: false };
    await render(createElement(Header));

    const actions = container.querySelector('.wb-header-actions')!;
    expect(actions.querySelector('.wb-group-devices')).not.toBeNull();
    expect(actions.querySelector('.wb-group-present')).toBeNull();
    expect(actions.querySelector('.wb-group-audience')).toBeNull();
    expect(actions.querySelectorAll('.wb-sep')).toHaveLength(1);
    expect(actions.querySelector('.wb-group-devices [data-testid="sdk-mic"]')).not.toBeNull();
    expect(actions.querySelector('.wb-group-devices [data-testid="sdk-webcam"]')).not.toBeNull();
    expect(actions.querySelector('.wb-group-room [data-testid="sdk-header-menu"]')).not.toBeNull();
    expect(actions.querySelector('.wb-group-room [data-testid="sdk-leave"]')).not.toBeNull();

    h.blocks.screenShareControl = { allowed: true, active: false };
    h.blocks.whiteboardControl = { allowed: true, active: false };
    h.blocks.reactions = { allowed: true, active: false };
    await freshRender(createElement(Header));
    expect(container.querySelector('.wb-group-present')).not.toBeNull();
    expect(container.querySelector('.wb-group-audience')).not.toBeNull();
    expect(container.querySelectorAll('.wb-sep')).toHaveLength(3);

    h.blocks.webcam = { allowed: false, active: false };
    await freshRender(createElement(Header));
    expect(container.querySelector('.wb-group-devices [data-testid="sdk-mic"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-webcam"]')).toBeNull();

    h.blocks.microphone = { allowed: false, active: false };
    h.blocks.screenShareControl = { allowed: false, active: false };
    h.blocks.whiteboardControl = { allowed: false, active: false };
    h.blocks.reactions = { allowed: false, active: false };
    await freshRender(createElement(Header));
    expect(container.querySelector('.wb-group-devices')).toBeNull();
    expect(container.querySelector('.wb-group-present')).toBeNull();
    expect(container.querySelector('.wb-group-audience')).toBeNull();
    expect(container.querySelectorAll('.wb-sep')).toHaveLength(0);
    expect(
      container.querySelector('.wb-group-room [data-testid="sdk-header-menu"]'),
    ).not.toBeNull();
  });

  it('shows the live indicator only while rtmp broadcasting, not recording', async () => {
    await render(createElement(Header));
    expect(container.querySelector('.wb-live')).toBeNull();

    h.state.current.session.isActiveRecording = true;
    await freshRender(createElement(Header));
    expect(container.querySelector('.wb-live')).toBeNull();

    h.state.current.session.isActiveRecording = false;
    h.state.current.session.isActiveRtmpBroadcasting = true;
    await freshRender(createElement(Header));
    expect(container.querySelector('.wb-live')).not.toBeNull();
  });

  it('keeps one labeled standard menu and room exit for both roles without extra triggers or recorder chrome', async () => {
    await render(createElement(Header));
    expect(container.querySelectorAll('[data-testid="sdk-header-menu"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="sdk-leave"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-more-menu"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-participants-toggle"]')).toBeNull();

    h.state.current.session.currentUser.metadata.isAdmin = true;
    await freshRender(createElement(Header));
    expect(container.querySelectorAll('[data-testid="sdk-header-menu"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="sdk-leave"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-more-menu"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-participants-toggle"]')).toBeNull();

    h.state.current.session.currentUser = { isRecorder: true, metadata: { isAdmin: true } };
    await freshRender(createElement(Header));
    expect(container.childElementCount).toBe(0);
  });
});

describe('webinar stage', () => {
  it('composes every supported stage block with the expected layout inputs', async () => {
    await render(createElement(Stage, { expanded: false, onToggleExpanded: vi.fn() }));

    const mainArea = container.querySelector('#main-area');
    expect(mainArea?.className).toContain('sdk-main-area-css');
    const stage = container.querySelector('.wb-stage');
    expect(stage?.querySelector('[data-testid="sdk-active-speakers"]')).not.toBeNull();
    const layout = stage?.querySelector('[data-testid="layout-wrapper"]');
    expect(
      Array.from(layout?.children ?? []).map((child) => child.getAttribute('data-testid')),
    ).toEqual([
      'sdk-webcams',
      'sdk-screenshare',
      'sdk-insights-ai-chat',
      'sdk-whiteboard',
      'sdk-transcription',
      'sdk-external-media-player',
      'sdk-external-link',
      'sdk-shared-notepad-central',
    ]);
    expect(layout?.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-mode')).toBe(
      'vertical',
    );
    expect(layout?.querySelector('[data-testid="sdk-shared-notepad-central"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-shared-notepad-panel"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-breakout-rooms"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sdk-participants"]')).toBeNull();

    expect(h.customInputs[h.customInputs.length - 1]).toEqual({
      hasScreenShareSubscribers: true,
      isActiveWhiteboard: false,
      isActiveExternalMediaPlayer: false,
      isActiveDisplayExternalLink: false,
      isActiveCentralNotepad: false,
    });
    expect(h.videoInputs[h.videoInputs.length - 1]).toEqual({
      hasScreenShareSubscribers: true,
      isActiveWhiteboard: false,
      isActiveExternalMediaPlayer: false,
      isActiveDisplayExternalLink: false,
      isActiveCentralNotepad: false,
      hasVideoSubscribers: true,
    });
    expect(h.layoutInputs[h.layoutInputs.length - 1]).toEqual({
      isActiveScreenShare: true,
      showVideoElms: true,
      showVerticalVideoView: true,
      pinCamUserId: undefined,
    });
  });

  it('passes the actual central-notepad layout flag to layout hooks', async () => {
    h.notepadPlacement = 'central';
    h.mainArea = {
      ...h.mainArea,
      isActiveSharedNotePad: true,
      hasScreenShareSubscribers: false,
      isActiveWhiteboard: false,
      isActiveExternalMediaPlayer: false,
      isActiveDisplayExternalLink: false,
    };
    await render(createElement(Stage, { expanded: false, onToggleExpanded: vi.fn() }));
    expect(h.customInputs[h.customInputs.length - 1]?.isActiveCentralNotepad).toBe(true);
    expect(h.videoInputs[h.videoInputs.length - 1]?.isActiveCentralNotepad).toBe(true);

    h.mainArea = { ...h.mainArea, isActiveWhiteboard: true };
    await render(createElement(Stage, { expanded: false, onToggleExpanded: vi.fn() }));
    expect(h.customInputs[h.customInputs.length - 1]?.isActiveCentralNotepad).toBe(false);
    expect(h.videoInputs[h.videoInputs.length - 1]?.isActiveCentralNotepad).toBe(false);

    h.mainArea = { ...h.mainArea, isActiveWhiteboard: false };
    h.notepadPlacement = 'side';
    await render(createElement(Stage, { expanded: false, onToggleExpanded: vi.fn() }));
    expect(h.customInputs[h.customInputs.length - 1]?.isActiveCentralNotepad).toBe(false);
    expect(h.videoInputs[h.videoInputs.length - 1]?.isActiveCentralNotepad).toBe(false);
  });

  it('leaves docked side-panel notepad rendering to the engagement panel', async () => {
    h.notepadPlacement = 'side';
    await render(createElement(Stage, { expanded: false, onToggleExpanded: vi.fn() }));

    expect(container.querySelector('[data-testid="sdk-shared-notepad-panel"]')).toBeNull();
  });

  it('keeps pinning explicit instead of auto-pinning the presenter', async () => {
    h.state.current.participants.entities = {
      presenter: { userId: 'presenter', metadata: { isPresenter: true }, videoTracks: 1 },
      viewer: { userId: 'viewer', metadata: { isPresenter: false }, videoTracks: 1 },
    };
    h.videoLayout = {
      showVerticalVideoView: false,
      showVideoElms: true,
      pinCamUserId: undefined,
    };
    await render(createElement(Stage, { expanded: false, onToggleExpanded: vi.fn() }));

    expect(h.layoutInputs[h.layoutInputs.length - 1]?.pinCamUserId).toBeUndefined();
    expect(container.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-pin')).toBe(
      '',
    );

    h.videoLayout = {
      showVerticalVideoView: true,
      showVideoElms: true,
      pinCamUserId: 'viewer',
    };
    await render(createElement(Stage, { expanded: false, onToggleExpanded: vi.fn() }));
    expect(h.layoutInputs[h.layoutInputs.length - 1]?.pinCamUserId).toBe('viewer');
    expect(container.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-pin')).toBe(
      '',
    );
  });

  it('keeps the camera stage when idle', async () => {
    h.videoLayout = {
      showVerticalVideoView: false,
      showVideoElms: true,
      pinCamUserId: undefined,
    };
    h.mainArea = {
      ...h.mainArea,
      hasScreenShareSubscribers: false,
      hasVideoSubscribers: true,
    };
    h.state.current.session.totalVideoSubscribers = 1;
    await render(createElement(Stage, { expanded: false, onToggleExpanded: vi.fn() }));
    expect(container.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-mode')).toBe(
      'grid',
    );
  });

  it('toggles expansion from the stage control and omits it for recorders', async () => {
    const onToggleExpanded = vi.fn();
    await render(createElement(Stage, { expanded: false, onToggleExpanded }));
    expect(container.querySelector('.wb-expand')?.className).toContain('border-Gray-200');
    await act(async () => {
      container.querySelector<HTMLButtonElement>('.wb-expand')?.click();
    });
    expect(onToggleExpanded).toHaveBeenCalledTimes(1);

    await render(createElement(Stage, { expanded: true, onToggleExpanded }));
    expect(container.querySelector('.wb-expand')?.className).toContain('bg-primary-color');

    h.state.current.session.currentUser.isRecorder = true;
    await render(createElement(Stage, { expanded: false, onToggleExpanded }));
    expect(container.querySelector('.wb-expand')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-breakout-rooms"]')).toBeNull();
  });
});

describe('webinar engagement panel', () => {
  it('maps global panel state, including automatic participants opens, to one tab', async () => {
    const selectedTab = () =>
      container.querySelector('.wb-engage [role="tab"][aria-selected="true"]')?.textContent;
    const body = () => container.querySelector('.wb-engage-body');

    h.state.current.bottomIconsActivity.activeSidePanel = 'PARTICIPANTS';
    await render(createElement(EngagementPanel));
    expect(selectedTab()).toBe('left-panel.participants-tab');
    expect(container.querySelector('.wb-engage')?.className).toContain('wb-engage-open');
    expect(body()?.getAttribute('aria-labelledby')).toBe(
      container.querySelector('[role="tab"][aria-selected="true"]')?.id,
    );
    expect(h.openPanel).not.toHaveBeenCalled();
    expect(h.closePanel).not.toHaveBeenCalled();

    h.state.current.bottomIconsActivity.activeSidePanel = 'CHAT';
    await freshRender(createElement(EngagementPanel));
    expect(selectedTab()).toBe('webinar.chat');

    h.state.current.bottomIconsActivity.activeSidePanel = 'POLLS';
    await freshRender(createElement(EngagementPanel));
    expect(selectedTab()).toBe('left-panel.polls-tab');

    h.state.current.bottomIconsActivity.activeSidePanel = null;
    await freshRender(createElement(EngagementPanel));
    expect(selectedTab()).toBeUndefined();
    expect(container.querySelector('.wb-engage')?.className).not.toContain('wb-engage-open');
    expect(h.openPanel).not.toHaveBeenCalled();
    expect(h.closePanel).not.toHaveBeenCalled();

    for (const panel of ['BREAKOUT_ROOMS', 'SHARED_NOTEPAD']) {
      h.state.current.bottomIconsActivity.activeSidePanel = panel;
      await freshRender(createElement(EngagementPanel));
      expect(selectedTab()).toBeUndefined();
      expect(h.openPanel).not.toHaveBeenCalled();
      expect(h.closePanel).not.toHaveBeenCalled();
    }
  });

  it('shows the shared notepad as an inline panel tab when docked and active', async () => {
    h.blocks.sharedNotepad = { allowed: true, active: true };
    h.notepadPlacement = 'side';
    h.state.current.bottomIconsActivity.activeSidePanel = 'SHARED_NOTEPAD';
    await render(createElement(EngagementPanel));

    const tabs = () => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs().map((tab) => tab.textContent)).toEqual([
      'webinar.chat',
      'left-panel.polls-tab',
      'left-panel.participants-tab',
      'footer.modal.shared-notepad',
    ]);
    expect(tabs()[3].getAttribute('aria-selected')).toBe('true');
    expect(
      container.querySelector('.wb-engage-body [data-testid="sdk-shared-notepad-panel"]'),
    ).not.toBeNull();

    h.state.current.bottomIconsActivity.activeSidePanel = 'CHAT';
    await freshRender(createElement(EngagementPanel));
    h.openPanel.mockReset();
    await act(async () => {
      tabs()[3].click();
    });
    expect(h.openPanel).toHaveBeenCalledWith('notepad');

    h.notepadPlacement = 'floating';
    await freshRender(createElement(EngagementPanel));
    expect(tabs().map((tab) => tab.textContent)).toEqual([
      'webinar.chat',
      'left-panel.polls-tab',
      'left-panel.participants-tab',
    ]);
    expect(
      container.querySelector('.wb-engage-body [data-testid="sdk-shared-notepad-panel"]'),
    ).toBeNull();

    h.notepadPlacement = 'side';
    h.blocks.sharedNotepad = { allowed: true, active: false };
    await freshRender(createElement(EngagementPanel));
    expect(tabs().map((tab) => tab.textContent)).toEqual([
      'webinar.chat',
      'left-panel.polls-tab',
      'left-panel.participants-tab',
    ]);
  });

  it('restores the selected tab when local screen sharing starts', async () => {
    // EngagementPanel is memoized and the test selector mock has no store
    // subscription, so a changing prop forces the same mounted instance to render again.
    const Panel = EngagementPanel as unknown as ComponentType<{ tick: number }>;
    h.state.current.bottomIconsActivity.activeSidePanel = 'PARTICIPANTS';
    h.state.current.bottomIconsActivity.isActiveScreenshare = false;
    await render(createElement(Panel, { tick: 1 }));
    expect(
      container.querySelector('.wb-engage [role="tab"][aria-selected="true"]')?.textContent,
    ).toBe('left-panel.participants-tab');

    h.openPanel.mockReset();
    // The global slice clears activeSidePanel as screen sharing begins.
    h.state.current.bottomIconsActivity.isActiveScreenshare = true;
    h.state.current.bottomIconsActivity.activeSidePanel = null;
    await render(createElement(Panel, { tick: 2 }));
    expect(h.openPanel).toHaveBeenCalledWith('participants');
  });

  it('does not reopen the panel when screen sharing starts while it is already closed', async () => {
    const Panel = EngagementPanel as unknown as ComponentType<{ tick: number }>;
    h.state.current.bottomIconsActivity.activeSidePanel = null;
    h.state.current.bottomIconsActivity.isActiveScreenshare = false;
    await render(createElement(Panel, { tick: 1 }));

    h.openPanel.mockReset();
    h.state.current.bottomIconsActivity.isActiveScreenshare = true;
    await render(createElement(Panel, { tick: 2 }));
    expect(h.openPanel).not.toHaveBeenCalled();
  });

  it('falls back to another available tab when an active feature is disabled', async () => {
    h.state.current.bottomIconsActivity.activeSidePanel = 'CHAT';
    h.blocks.chat = { allowed: false, active: false };
    await render(createElement(EngagementPanel));
    expect(h.openPanel).toHaveBeenCalledWith('polls');

    h.openPanel.mockReset();
    h.state.current.bottomIconsActivity.activeSidePanel = 'POLLS';
    h.blocks.chat = { allowed: true, active: false };
    h.blocks.pollsControl = { allowed: false, active: false };
    await freshRender(createElement(EngagementPanel));
    expect(h.openPanel).toHaveBeenCalledWith('chat');

    h.openPanel.mockReset();
    h.state.current.bottomIconsActivity.activeSidePanel = 'CHAT';
    h.blocks.chat = { allowed: false, active: false };
    h.blocks.pollsControl = { allowed: false, active: false };
    await freshRender(createElement(EngagementPanel));
    expect(h.openPanel).toHaveBeenCalledWith('participants');

    h.openPanel.mockReset();
    h.state.current.bottomIconsActivity.activeSidePanel = 'PARTICIPANTS';
    h.blocks.participants = { allowed: false, active: false };
    h.blocks.pollsControl = { allowed: true, active: true };
    await freshRender(createElement(EngagementPanel));
    expect(h.openPanel).toHaveBeenCalledWith('polls');

    h.openPanel.mockReset();
    h.closePanel.mockReset();
    h.state.current.bottomIconsActivity.activeSidePanel = 'PARTICIPANTS';
    h.blocks.chat = { allowed: false, active: false };
    h.blocks.polls = { allowed: false, active: false };
    await freshRender(createElement(EngagementPanel));
    expect(container.querySelector('.wb-engage')).toBeNull();
    expect(h.closePanel).toHaveBeenCalledTimes(1);
  });

  it('switches consistently between chat, polls, and participants tabs', async () => {
    h.state.current.bottomIconsActivity.activeSidePanel = 'CHAT';
    await render(createElement(EngagementPanel));

    const tabs = () => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs().map((tab) => tab.textContent)).toEqual([
      'webinar.chat',
      'left-panel.polls-tab',
      'left-panel.participants-tab',
    ]);
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs()[0].getAttribute('aria-controls')).toBe(
      container.querySelector('.wb-engage-body')?.id,
    );
    expect(container.querySelector('.wb-engage-body')?.getAttribute('aria-labelledby')).toBe(
      tabs()[0].id,
    );

    await act(async () => {
      tabs()[1].click();
    });
    expect(h.openPanel).toHaveBeenCalledWith('polls');

    await act(async () => {
      tabs()[2].click();
    });
    expect(h.openPanel).toHaveBeenCalledWith('participants');

    // Clicking the selected tab keeps it open on the desktop layout.
    await act(async () => {
      tabs()[0].click();
    });
    expect(h.closePanel).not.toHaveBeenCalled();

    h.state.current.bottomIconsActivity.activeSidePanel = 'POLLS';
    await freshRender(createElement(EngagementPanel));
    expect(tabs()[1].getAttribute('aria-selected')).toBe('true');
    await act(async () => {
      tabs()[1].click();
    });
    expect(h.closePanel).not.toHaveBeenCalled();
  });

  it('collapses the selected tab on the stacked layout only', async () => {
    const previousWidth = window.innerWidth;
    h.state.current.bottomIconsActivity.activeSidePanel = 'CHAT';

    try {
      window.innerWidth = 1024;
      await render(createElement(EngagementPanel));
      const tabs = () => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));

      await act(async () => {
        tabs()[0].click();
      });
      expect(h.closePanel).not.toHaveBeenCalled();
      expect(tabs()[0].getAttribute('aria-selected')).toBe('true');

      window.innerWidth = 600;
      await act(async () => {
        tabs()[0].click();
      });
      expect(h.closePanel).toHaveBeenCalledTimes(1);

      h.closePanel.mockReset();
      await act(async () => {
        tabs()[1].click();
      });
      expect(h.openPanel).toHaveBeenCalledWith('polls');
      expect(h.closePanel).not.toHaveBeenCalled();
    } finally {
      window.innerWidth = previousWidth;
    }
  });

  it('supports arrow-key tab switching, hides unavailable tabs, and hides for recorders', async () => {
    h.state.current.bottomIconsActivity.activeSidePanel = 'CHAT';
    await render(createElement(EngagementPanel));
    const tabs = () => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));

    await act(async () => {
      tabs()[0].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
      );
    });
    expect(h.openPanel).toHaveBeenCalledWith('participants');
    expect(document.activeElement).toBe(tabs()[2]);

    h.openPanel.mockReset();
    await act(async () => {
      tabs()[0].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      );
    });
    expect(h.openPanel).toHaveBeenCalledWith('polls');

    h.blocks.pollsControl = { allowed: false, active: false };
    await freshRender(createElement(EngagementPanel));
    expect(tabs().map((tab) => tab.textContent)).toEqual([
      'webinar.chat',
      'left-panel.participants-tab',
    ]);

    h.blocks.chat = { allowed: false, active: false };
    await freshRender(createElement(EngagementPanel));
    expect(tabs().map((tab) => tab.textContent)).toEqual(['left-panel.participants-tab']);

    h.openPanel.mockReset();
    h.state.current.session.currentUser.isRecorder = true;
    await freshRender(createElement(EngagementPanel));
    expect(container.querySelector('.wb-engage')).toBeNull();
    expect(h.openPanel).not.toHaveBeenCalled();
  });
});

describe('webinar stylesheet contract', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

  it('scopes every rule inside the template layer under the webinar id', () => {
    expect(css).toMatch(/@layer template\s*\{/);
    const selectorLines = css
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.endsWith('{') && !line.startsWith('@'));
    expect(selectorLines.length).toBeGreaterThan(0);
    for (const selector of selectorLines) {
      expect(
        selector.startsWith("[data-template='webinar']") ||
          selector.startsWith("body.dark [data-template='webinar']"),
      ).toBe(true);
    }
    expect(css).not.toContain("[data-template='webinar'] body.dark");
    expect(css).toContain("body.dark [data-template='webinar'] .wb-sep");
    expect(css).toContain("body.dark [data-template='webinar'] .wb-engage");
  });

  it('preserves existing branding anchors instead of defining a fixed palette', () => {
    expect(css).not.toMatch(
      /--wb-(?:surface|surface-2|border|ink|muted|accent|stage|overlay|shadow|active-soft|danger|warning)\b/,
    );
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\[data-template='webinar'\] \.wb-stage \{[^}]*background:/s);
    expect(css).not.toMatch(/\.footer-icon-bg \{[^}]*background:/s);
    expect(css).not.toMatch(/\.footer-icon-bg \{[^}]*color:/s);
    expect(css).not.toMatch(/\.side-panel-bg-color \{[^}]*background:/s);
    expect(css).not.toContain('header#main-header');
    expect(css).not.toContain('.primary-button');
    expect(css).not.toContain('.secondary-button');
    expect(css).not.toContain('.add .text-secondary-color');
  });

  it('sizes the header groups and portals the More menu for narrow screens', () => {
    expect(css).toContain("[data-template='webinar'] .wb-header-actions {");
    expect(css).toContain("[data-template='webinar'] .wb-group {");
    expect(css).toContain("[data-template='webinar'] .wb-sep {");
    expect(css).toMatch(
      /\[data-template='webinar'\] \.wb-header-actions \{[^}]*flex: 0 1 auto;[^}]*flex-wrap: nowrap;/,
    );
    expect(css).toMatch(/\[data-template='webinar'\] \.wb-header-main \{[^}]*min-width: 4\.5rem;/);
    expect(css).toMatch(
      /@media \(max-width: 479px\)[\s\S]*\.wb-header-main \{\s*flex-basis: 100%;/,
    );
    expect(css).toMatch(
      /@media \(max-width: 479px\)[\s\S]*\.header-menu-trigger svg \{\s*display: none;/,
    );
    expect(css).not.toMatch(/\.header-menu-label \{[^}]*display:\s*none/);
    expect(css).toContain("[data-template='webinar'] .HeaderSettingMenu {");
    expect(css).toContain('width: min(18rem, calc(100vw - 1rem)) !important;');
    expect(css).toContain('overflow-y: auto !important;');
    expect(css).not.toContain('.wb-controls');
  });

  it('hosts the SDK panels inline and hides their side-panel chrome', () => {
    expect(css).toContain("[data-template='webinar'] .wb-engage-body {");
    expect(css).toContain('position: relative;');
    expect(css).toContain('position: absolute !important;');
    expect(css).toContain('inset: 0 !important;');
    expect(css).toContain('width: 100% !important;');
    expect(css).toContain('height: 100% !important;');
    expect(css).toContain('translate: none !important;');
    expect(css).toContain('transition: none !important;');
    expect(css).toContain('.wb-engage-body .chat-panel');
    expect(css).toContain('.wb-engage-body .polls-panel');
    expect(css).toContain('.wb-engage-body .participants-panel');
    expect(css).toContain("> div[role='separator']");
    expect(css).toContain('> button[aria-expanded]');
    expect(css).toContain(
      '.wb-engage-body .participants-panel > .side-panel-bg-color > button:first-of-type',
    );
  });

  it('keeps direct primary controls visible and preserves SDK state styling', () => {
    expect(css).toContain(
      "[data-template='webinar'] .wb-header-actions .footer-icon[class*='cursor-not-allowed']",
    );
    expect(css).toContain("[data-template='webinar'] .wb-group-devices .footer-icon,");
    expect(css).toContain("[data-template='webinar'] .wb-group-devices .footer-icon-bg > button {");
    expect(css).toContain(
      "[data-template='webinar'] .wb-group-devices .footer-icon .menu > button {",
    );
    expect(css).not.toContain('rotate(180deg)');
    expect(css).toContain("[data-template='webinar'] .wb-header-actions .header-menu-trigger {");
    expect(css).toContain(
      "[data-template='webinar'] .wb-header-actions .header-menu-trigger .header-menu-label {",
    );
    expect(css).not.toContain('.end-meeting-label');
    expect(css).not.toContain('.wb-group-room .end-meeting-button');
    expect(css).toContain(
      "[data-template='webinar'] .wb-header-actions .footer-icon-bg > svg:not(.primaryColor),",
    );
    expect(css).not.toContain('.control-label');
    expect(css).toContain("[data-template='webinar'] .wb-header-main {");
    expect(css).toContain('flex: 1 1 auto;');
    expect(css).toContain('overflow: hidden;');
    expect(css).toContain("[data-template='webinar'] .wb-title {");
    expect(css).toContain('text-overflow: ellipsis;');
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*--wb-control-size: 2rem;[\s\S]*gap: 0\.25rem 0\.375rem;/,
    );
    expect(css).not.toMatch(/\.wb-header-actions \.footer-icon \{[^}]*display:/);
    expect(css).toContain(
      "[data-template='webinar'] .wb-header-actions .footer-icon:not(.hidden) {",
    );
    expect(css).not.toMatch(/\.wb-header-actions \.footer-icon \{[^}]*display:\s*none/);
    expect(css).not.toMatch(/\.header-menu-trigger \{[^}]*display:\s*none/);
  });

  it('keeps desktop panels beside the stage and mobile panels below it', () => {
    expect(css).toContain('@media (min-width: 768px)');
    expect(css).toContain('@media (max-width: 767px)');
    expect(css).toContain("[data-template='webinar'] .wb-engage {");
    expect(css).toContain('flex-direction: column;');
    expect(css).toContain('flex-direction: row;');
    expect(css).toContain('.wb-engage:not(.wb-engage-open) .wb-engage-body');
  });

  it('hides the engagement panel when expanded while keeping presenter webcams visible', () => {
    expect(css).toContain("[data-template='webinar'] .wb-expanded .wb-engage {");
    expect(css).toContain(
      '.wb-expanded .wb-stage .vertical-webcams-wrapper:not(.vertical-bottom-layout)',
    );
    expect(css).not.toContain('.wb-expanded .wb-stage .vertical-webcams-wrapper {');
    expect(css).toContain('.wb-expand');
    expect(css).not.toContain("aria-pressed='true'");
  });

  it('floats a compact presenter camera strip while presenting', () => {
    expect(css).toContain('.vertical-webcams-wrapper:not(.vertical-bottom-layout)');
    expect(css).toContain('padding-inline-end: 0 !important;');
    expect(css).toContain('width: 11rem !important;');
    expect(css).toContain('bottom: 3.5rem !important;');
  });

  it('limits important overrides and keeps the stylesheet modest', () => {
    const importantCount = (css.match(/!important/g) ?? []).length;
    expect(importantCount).toBeGreaterThan(0);
    expect(importantCount).toBeLessThanOrEqual(120);
    expect(css).not.toContain('.all-webcam-wrapper');
    expect(css).not.toContain('#main-area');
  });
});
