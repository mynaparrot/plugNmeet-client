// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, unknown> },
  placement: 'central',
  centralVisible: true,
  customInputs: [] as Array<Record<string, unknown>>,
  videoInputs: [] as Array<Record<string, unknown>>,
  layoutInputs: [] as Array<Record<string, unknown>>,
  centralInputs: [] as Array<Record<string, unknown>>,
  mainArea: {
    current: {
      columnCameraWidth: 3,
      columnCameraPosition: 'right',
      activeSidePanel: 'CHAT',
      isActiveSharedNotePad: true,
      hasScreenShareSubscribers: false,
      hasVideoSubscribers: true,
      isActiveWhiteboard: false,
      isActiveExternalMediaPlayer: false,
      isActiveDisplayExternalLink: false,
    },
  },
  videoLayout: {
    current: {
      showVerticalVideoView: true,
      showVideoElms: true,
      pinCamUserId: 'user-1',
    } as {
      showVerticalVideoView: boolean;
      showVideoElms: boolean;
      pinCamUserId: string | undefined;
    },
  },
}));

vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, unknown>) => unknown) =>
    selector(h.state.current),
}));
vi.mock('../../../helpers/aiAgentSession', () => ({
  getSharedNotepadPlacement: () => h.placement,
  isCentralNotepadVisible: (input: Record<string, unknown>) => {
    h.centralInputs.push(input);
    return h.centralVisible;
  },
}));
vi.mock('../../../components/main-area/hooks/useMainAreaState', () => ({
  useMainAreaState: () => h.mainArea.current,
}));
vi.mock('../../../components/main-area/hooks/useMainAreaCustomCSS', () => ({
  useMainAreaCustomCSS: (input: Record<string, unknown>) => {
    h.customInputs.push(input);
    return 'custom-css';
  },
}));
vi.mock('../../../components/main-area/hooks/useVideoLayout', () => ({
  useVideoLayout: (input: Record<string, unknown>) => {
    h.videoInputs.push(input);
    return h.videoLayout.current;
  },
}));
vi.mock('../../../components/main-area/layoutWrapper', async () => {
  const React = await import('react');
  return {
    default: ({ children, ...props }: Record<string, unknown>) => {
      h.layoutInputs.push(props);
      return React.createElement(
        'div',
        { 'data-testid': 'layout-wrapper' },
        children as React.ReactNode,
      );
    },
  };
});

vi.mock('../blocks/stage', async () => {
  const React = await import('react');
  const component = (testId: string) => () =>
    React.createElement('span', { 'data-testid': `sdk-${testId}` });
  return {
    Webcams: ({ mode }: { mode?: string }) =>
      React.createElement('span', { 'data-testid': 'sdk-webcams', 'data-mode': mode }),
    ScreenShare: component('screenshare'),
    InsightsAiChat: component('insights-ai-chat'),
    Whiteboard: component('whiteboard'),
    Transcription: component('transcription'),
    ExternalMediaPlayer: ({ display }: { display?: string }) =>
      React.createElement('span', {
        'data-testid': 'sdk-external-media-player',
        'data-display': display ?? 'omitted',
      }),
    ExternalLink: ({ display }: { display?: string }) =>
      React.createElement('span', {
        'data-testid': 'sdk-external-link',
        'data-display': display ?? 'omitted',
      }),
    ActiveSpeakers: component('active-speakers'),
  };
});

vi.mock('../blocks/panels', async () => {
  const React = await import('react');
  const panel =
    (testId: string) =>
    ({ onResizeStateChange }: { onResizeStateChange?: (isResizing: boolean) => void }) =>
      React.createElement(
        'section',
        {
          'data-testid': testId,
          'data-resize-callback': String(typeof onResizeStateChange === 'function'),
        },
        React.createElement('button', {
          'data-testid': `${testId}-resize-on`,
          onClick: () => onResizeStateChange?.(true),
        }),
        React.createElement('button', {
          'data-testid': `${testId}-resize-off`,
          onClick: () => onResizeStateChange?.(false),
        }),
      );

  return {
    Chat: panel('sdk-chat'),
    Participants: panel('sdk-participants'),
    Polls: panel('sdk-polls'),
    BreakoutRooms: panel('sdk-breakout'),
    SharedNotepad: ({
      slot,
      onResizeStateChange,
    }: {
      slot?: string;
      onResizeStateChange?: (isResizing: boolean) => void;
    }) =>
      React.createElement(
        'aside',
        {
          'data-testid': `sdk-notepad-${slot}`,
          'data-resize-callback': String(typeof onResizeStateChange === 'function'),
        },
        slot === 'panel'
          ? React.createElement('button', {
              'data-testid': 'sdk-notepad-panel-resize-on',
              onClick: () => onResizeStateChange?.(true),
            })
          : null,
      ),
  };
});

import { DefaultStage } from '../blocks/defaultStage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const renderStage = async () => {
  await act(async () => {
    root?.render(createElement(DefaultStage));
  });
};

beforeEach(() => {
  h.state.current = {};
  h.placement = 'central';
  h.centralVisible = true;
  h.customInputs = [];
  h.videoInputs = [];
  h.layoutInputs = [];
  h.centralInputs = [];
  h.mainArea.current = {
    columnCameraWidth: 3,
    columnCameraPosition: 'right',
    activeSidePanel: 'CHAT',
    isActiveSharedNotePad: true,
    hasScreenShareSubscribers: false,
    hasVideoSubscribers: true,
    isActiveWhiteboard: false,
    isActiveExternalMediaPlayer: false,
    isActiveDisplayExternalLink: false,
  };
  h.videoLayout.current = {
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

describe('SDK DefaultStage', () => {
  it('preserves main-area classes, stage precedence hooks, and stage slots', async () => {
    await renderStage();

    const main = container.querySelector<HTMLElement>('#main-area');
    expect(main?.className).toContain('custom-css');
    expect(main?.className).toContain('column-camera-width-3');
    expect(main?.className).toContain('column-camera-position-right');

    const middle = container.querySelector<HTMLElement>('.middle-area');
    expect(middle?.className).toContain('pb-[300px]');
    expect(
      middle?.firstElementChild?.querySelector('[data-testid="sdk-active-speakers"]'),
    ).not.toBeNull();

    const layout = container.querySelector<HTMLElement>('[data-testid="layout-wrapper"]');
    expect(Array.from(layout!.children).map((child) => child.getAttribute('data-testid'))).toEqual([
      'sdk-webcams',
      'sdk-screenshare',
      'sdk-insights-ai-chat',
      'sdk-whiteboard',
      'sdk-transcription',
      'sdk-external-media-player',
      'sdk-external-link',
      'sdk-notepad-central',
    ]);
    expect(layout?.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-mode')).toBe(
      'vertical',
    );
    expect(
      layout
        ?.querySelector('[data-testid="sdk-external-media-player"]')
        ?.getAttribute('data-display'),
    ).toBe('omitted');
    expect(
      layout?.querySelector('[data-testid="sdk-external-link"]')?.getAttribute('data-display'),
    ).toBe('omitted');

    expect(h.layoutInputs[h.layoutInputs.length - 1]).toEqual({
      isActiveScreenShare: false,
      showVideoElms: true,
      showVerticalVideoView: true,
      pinCamUserId: 'user-1',
    });
    expect(h.centralInputs[h.centralInputs.length - 1]).toEqual({
      placement: 'central',
      isActiveSharedNotePad: true,
      hasScreenShareSubscribers: false,
      isActiveWhiteboard: false,
      isActiveExternalMediaPlayer: false,
      isActiveDisplayExternalLink: false,
    });
    expect(h.customInputs[h.customInputs.length - 1]).toMatchObject({
      hasScreenShareSubscribers: false,
      isActiveCentralNotepad: true,
    });
    expect(h.videoInputs[h.videoInputs.length - 1]).toMatchObject({
      hasVideoSubscribers: true,
      isActiveCentralNotepad: true,
    });
  });

  it('places shared notepad and side panels as siblings after the middle area', async () => {
    await renderStage();

    const inner = container.querySelector<HTMLElement>('.inner');
    expect(
      Array.from(inner!.children).map(
        (child) => child.getAttribute('data-testid') || child.className,
      ),
    ).toEqual([
      'middle-area relative transition-all duration-300 w-full pb-[300px] md:pb-0 md:pe-[var(--side-panel-width,300px)] 3xl:pe-[var(--side-panel-width,340px)] ',
      'sdk-notepad-panel',
      'sdk-participants',
      'sdk-chat',
      'sdk-polls',
      'sdk-breakout',
    ]);

    expect(
      container
        .querySelector('[data-testid="sdk-notepad-central"]')
        ?.getAttribute('data-resize-callback'),
    ).toBe('false');
    expect(
      container
        .querySelector('[data-testid="sdk-notepad-panel"]')
        ?.getAttribute('data-resize-callback'),
    ).toBe('true');
    for (const id of ['sdk-participants', 'sdk-chat', 'sdk-polls', 'sdk-breakout']) {
      expect(
        container.querySelector(`[data-testid="${id}"]`)?.getAttribute('data-resize-callback'),
      ).toBe('true');
    }
  });

  it('propagates panel resize state to the main and middle areas', async () => {
    await renderStage();
    const main = container.querySelector<HTMLElement>('#main-area');
    const middle = container.querySelector<HTMLElement>('.middle-area');
    expect(main?.className).not.toContain('side-panel-resizing');
    expect(middle?.className).not.toContain('transition-none!');

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="sdk-chat-resize-on"]')?.click();
    });
    expect(main?.className).toContain('side-panel-resizing');
    expect(middle?.className).toContain('transition-none!');

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="sdk-chat-resize-off"]')?.click();
    });
    expect(main?.className).not.toContain('side-panel-resizing');
    expect(middle?.className).not.toContain('transition-none!');
  });

  it('uses grid webcam mode when no vertical stage feature is active', async () => {
    h.videoLayout.current = {
      showVerticalVideoView: false,
      showVideoElms: true,
      pinCamUserId: undefined,
    };
    await renderStage();
    expect(container.querySelector('[data-testid="sdk-webcams"]')?.getAttribute('data-mode')).toBe(
      'grid',
    );
  });
});
