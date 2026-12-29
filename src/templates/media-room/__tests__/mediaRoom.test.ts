// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  currentUser: null as null | { isRecorder?: boolean },
  mainArea: {
    columnCameraWidth: 3,
    columnCameraPosition: 'left',
    activeSidePanel: 'CHAT' as string | null,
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
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../default/Header', async () => {
  const React = await import('react');

  return {
    default: () => React.createElement('header', { 'data-testid': 'default-header' }),
  };
});

vi.mock('../../sdk', async () => {
  const React = await import('react');

  const panel =
    (testId: string) =>
    ({ onResizeStateChange }: { onResizeStateChange?: (isResizing: boolean) => void }) =>
      React.createElement('section', {
        'data-testid': testId,
        'data-resize-callback': String(typeof onResizeStateChange === 'function'),
      });

  return {
    defineTemplate: (template: unknown) => template,
    APP_LAYOUT_CLASSES: { middleAreaOpen: h.middleAreaOpen },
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
    Webcams: ({ mode }: { mode?: string }) =>
      React.createElement('span', { 'data-testid': 'sdk-webcams', 'data-mode': mode }),
    ScreenShare: () => React.createElement('span', { 'data-testid': 'sdk-screenshare' }),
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
  const button = (testId: string) => () => React.createElement('span', { 'data-testid': testId });

  return {
    MicIcon: button('sdk-mic'),
    WebcamIcon: button('sdk-webcam'),
    ScreenShareIcon: button('sdk-screenshare-control'),
    ReactionsIcon: button('sdk-reactions'),
    ParticipantsIcon: button('sdk-participants-toggle'),
    ChatIcon: button('sdk-chat-toggle'),
    LeaveButton: button('sdk-leave'),
  };
});

vi.mock('../../sdk/unstable', () => ({
  store: {
    getState: () => ({ session: { currentUser: h.currentUser } }),
  },
}));

import Layout from '../Layout';
import mediaRoom from '../index';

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
  h.mainArea = {
    columnCameraWidth: 3,
    columnCameraPosition: 'left',
    activeSidePanel: 'CHAT',
    hasScreenShareSubscribers: true,
    hasVideoSubscribers: true,
  };
  h.customInputs = [];
  h.videoInputs = [];
  h.layoutInputs = [];
  h.videoLayout = {
    showVerticalVideoView: true,
    showVideoElms: true,
    pinCamUserId: 'user-1',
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

describe('media-room template', () => {
  it('registers the media-room layout without pre-room screens', () => {
    expect(mediaRoom.id).toBe('media-room');
    expect(mediaRoom.name).toBe('Media Room');
    expect(mediaRoom.Layout).toBeDefined();
    expect(mediaRoom.Loading).toBeUndefined();
    expect(mediaRoom.Error).toBeUndefined();
    expect(mediaRoom.E2EEKey).toBeUndefined();
    expect(mediaRoom.Landing).toBeUndefined();
    expect(mediaRoom.Waiting).toBeUndefined();
  });

  it('reuses the default header and renders the media stage with only chat/participants panels', async () => {
    await render(createElement(Layout));

    const main = container.querySelector<HTMLElement>('main.plugNmeet-app');
    expect(main?.getAttribute('aria-label')).toBe('Main content');
    expect(main?.firstElementChild?.getAttribute('data-testid')).toBe('default-header');

    const mainArea = container.querySelector<HTMLElement>('#main-area');
    expect(mainArea?.className).toContain('plugNmeet-app-main-area');
    expect(mainArea?.className).toContain('sdk-main-area-css');
    expect(mainArea?.className).toContain('column-camera-width-3');
    expect(mainArea?.className).toContain('column-camera-position-left');

    const middle = container.querySelector<HTMLElement>('.middle-area');
    expect(middle?.className).toContain(h.middleAreaOpen);

    const layout = container.querySelector<HTMLElement>('[data-testid="layout-wrapper"]');
    expect(Array.from(layout!.children).map((child) => child.getAttribute('data-testid'))).toEqual([
      'sdk-webcams',
      'sdk-screenshare',
    ]);
    expect(layout?.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-mode')).toBe(
      'vertical',
    );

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
      pinCamUserId: 'user-1',
    });

    const inner = container.querySelector<HTMLElement>('.inner');
    expect(
      Array.from(inner!.children).map(
        (child) =>
          child.getAttribute('data-testid') ??
          (child.classList.contains('middle-area') ? 'middle-area' : child.className),
      ),
    ).toEqual(['middle-area', 'sdk-participants', 'sdk-chat']);
    expect(container.querySelector('[data-testid="sdk-polls"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-breakout"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-notepad-panel"]')).toBeNull();
    expect(container.querySelector('[data-testid="sdk-notepad-central"]')).toBeNull();
    expect(
      container
        .querySelector('[data-testid="sdk-participants"]')
        ?.getAttribute('data-resize-callback'),
    ).toBe('true');
    expect(
      container.querySelector('[data-testid="sdk-chat"]')?.getAttribute('data-resize-callback'),
    ).toBe('true');
  });

  it('treats only chat or participants panels as open', async () => {
    h.mainArea = { ...h.mainArea, activeSidePanel: 'PARTICIPANTS' };
    await render(createElement(Layout));

    expect(container.querySelector<HTMLElement>('.middle-area')?.className).toContain(
      h.middleAreaOpen,
    );
  });

  it('does not reserve middle-area space for a non-rendered panel', async () => {
    h.mainArea = { ...h.mainArea, activeSidePanel: 'POLLS' };
    await render(createElement(Layout));

    expect(container.querySelector<HTMLElement>('.middle-area')?.className).not.toContain(
      h.middleAreaOpen,
    );
  });

  it('renders only the media footer controls without notifications or duration', async () => {
    await render(createElement(Layout));

    const footer = container.querySelector<HTMLElement>('#main-footer');
    expect(footer).not.toBeNull();
    expect(footer?.getAttribute('aria-label')).toBe('footer.aria-label');
    expect(footer?.className).toContain('h-[54px] 3xl:h-[76px]');
    expect(footer?.className).not.toContain('hidden');
    expect(footer?.querySelector('.footer-inner')?.className).not.toContain('flex-wrap');

    expect(testIds(footer!.querySelector('.footer-left')!.children)).toEqual([
      'sdk-mic',
      'sdk-webcam',
    ]);
    const middle = footer!.querySelector<HTMLElement>('.footer-middle')!;
    expect(testIds(middle.children)).toEqual([
      'sdk-screenshare-control',
      'sdk-reactions',
      'sdk-participants-toggle',
      'sdk-chat-toggle',
      'sdk-leave',
    ]);
    expect(
      Array.from(middle.children)
        .filter((child) => child.classList.contains('icon'))
        .map((child) => child.className),
    ).toEqual(['icon block md:hidden', 'icon block md:hidden', 'icon block md:hidden']);

    const right = footer!.querySelector<HTMLElement>('.footer-right')!;
    expect(right.className).toContain('hidden md:flex');
    expect(testIds(right.children)).toEqual([
      'sdk-participants-toggle',
      'sdk-chat-toggle',
      'line h-6 w-px bg-Gray-200 dark:bg-Gray-700',
      'sdk-leave',
    ]);

    expect(footer?.querySelector('[data-testid="sdk-user-notifications"]')).toBeNull();
    expect(footer?.querySelector('[data-testid="sdk-duration"]')).toBeNull();
    expect(footer?.querySelector('[data-testid="sdk-whiteboard"]')).toBeNull();
    expect(footer?.querySelector('[data-testid="sdk-notepad"]')).toBeNull();
    expect(footer?.querySelector('[data-testid="sdk-more-menu"]')).toBeNull();
  });

  it('uses grid webcams when no vertical stage is active', async () => {
    h.mainArea = {
      ...h.mainArea,
      hasScreenShareSubscribers: false,
      hasVideoSubscribers: true,
    };
    h.videoLayout = {
      showVerticalVideoView: false,
      showVideoElms: true,
      pinCamUserId: undefined,
    };

    await render(createElement(Layout));

    expect(container.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-mode')).toBe(
      'grid',
    );
    expect(container.querySelector('[data-testid="sdk-screenshare"]')).not.toBeNull();
    expect(h.videoInputs[h.videoInputs.length - 1]).toMatchObject({
      hasScreenShareSubscribers: false,
      hasVideoSubscribers: true,
    });
  });

  it('keeps the footer mounted with the existing hidden class for the recorder', async () => {
    h.currentUser = { isRecorder: true };

    await render(createElement(Layout));

    const footer = container.querySelector<HTMLElement>('#main-footer');
    expect(footer).not.toBeNull();
    expect(footer?.className).toContain('hidden');
    expect(footer?.querySelector('[data-testid="sdk-mic"]')).not.toBeNull();
    expect(footer?.querySelector('[data-testid="sdk-leave"]')).not.toBeNull();
  });
});
