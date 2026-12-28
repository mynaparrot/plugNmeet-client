// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, unknown> },
  dispatch: vi.fn(),
  imports: {
    whiteboard: 0,
    externalMedia: 0,
    externalLink: 0,
    transcription: 0,
    insightsChat: 0,
  },
}));

vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, unknown>) => unknown) =>
    selector(h.state.current),
  useAppDispatch: () => h.dispatch,
  store: { getState: () => h.state.current, dispatch: h.dispatch },
}));
vi.mock('../../../helpers/api/plugNmeetAPI', () => ({ default: vi.fn() }));
vi.mock('../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));
vi.mock('../../../store/services/breakoutRoomApi', () => ({
  breakoutRoomApi: { endpoints: { backToMain: { initiate: () => () => ({}) } } },
}));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: () => ({ type: 'test/addUserNotification' }),
}));
vi.mock('../../../store/slices/breakoutRoomSlice', () => ({
  setReturningToMainRoom: () => ({ type: 'test/setReturningToMainRoom' }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../../../engine/controllers/landing/useDeviceSetupController', () => ({
  useDeviceSetupController: vi.fn(),
}));
vi.mock('../../../engine/controllers/landing/useLandingController', () => ({
  useLandingController: vi.fn(),
}));
vi.mock('../../../engine/controllers/landing/useWaitingRoomController', () => ({
  useWaitingRoomController: vi.fn(),
}));
vi.mock('../../../engine/controllers/landing/useE2EEKeyController', () => ({
  useE2EEKeyController: vi.fn(),
}));

vi.mock('../../../components/media-elements/videos', async () => {
  const React = await import('react');
  return {
    default: ({ isVertical }: { isVertical?: boolean }) =>
      React.createElement('div', {
        'data-testid': 'videos',
        'data-vertical': String(!!isVertical),
      }),
  };
});
vi.mock('../../../components/media-elements/screenshare', async () => {
  const React = await import('react');
  return {
    default: ({ withWebcams = false }: { withWebcams?: boolean }) =>
      React.createElement('div', {
        'data-testid': 'screenshare',
        'data-with-webcams': String(withWebcams),
      }),
  };
});
vi.mock('../../../components/active-speakers', async () => {
  const React = await import('react');
  return {
    default: ({ activeSidePanel }: { activeSidePanel?: string | null }) =>
      React.createElement('div', {
        'data-testid': 'active-speakers',
        'data-panel': activeSidePanel ?? '',
      }),
  };
});
vi.mock('../../../components/whiteboard', async () => {
  const React = await import('react');
  h.imports.whiteboard += 1;
  return { default: () => React.createElement('div', { 'data-testid': 'whiteboard-lazy' }) };
});
vi.mock('../../../components/external-media-player', async () => {
  const React = await import('react');
  h.imports.externalMedia += 1;
  return { default: () => React.createElement('div', { 'data-testid': 'external-media-lazy' }) };
});
vi.mock('../../../components/display-external-link', async () => {
  const React = await import('react');
  h.imports.externalLink += 1;
  return { default: () => React.createElement('div', { 'data-testid': 'external-link-lazy' }) };
});
vi.mock('../../../components/translation-transcription', async () => {
  const React = await import('react');
  h.imports.transcription += 1;
  return { default: () => React.createElement('div', { 'data-testid': 'transcription-lazy' }) };
});
vi.mock('../../../components/insights-ai/ai-text-chat/display', async () => {
  const React = await import('react');
  h.imports.insightsChat += 1;
  return { default: () => React.createElement('div', { 'data-testid': 'insights-chat-lazy' }) };
});

import {
  ActiveSpeakers,
  ExternalLink,
  ExternalMediaPlayer,
  InsightsAiChat,
  ScreenShare,
  Transcription,
  Webcams,
  Whiteboard,
} from '../index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface StateOptions {
  recorder?: boolean;
  videoSubscribers?: number;
  screenShare?: boolean;
  whiteboardAllow?: boolean;
  whiteboardActive?: boolean;
  externalMediaAllow?: boolean;
  externalMediaActive?: boolean;
  externalLinkAllow?: boolean;
  externalLinkActive?: boolean;
  transcriptionEnabled?: boolean;
  aiChatEnabled?: boolean;
  aiChatActive?: boolean;
  activeSidePanel?: string | null;
  speakers?: Array<{ userId: string; isSpeaking: boolean }>;
}

const makeState = ({
  recorder = false,
  videoSubscribers = 0,
  screenShare = false,
  whiteboardAllow = true,
  whiteboardActive = false,
  externalMediaAllow = true,
  externalMediaActive = false,
  externalLinkAllow = true,
  externalLinkActive = false,
  transcriptionEnabled = false,
  aiChatEnabled = false,
  aiChatActive = false,
  activeSidePanel = null,
  speakers = [],
}: StateOptions = {}) => ({
  session: {
    currentUser: {
      userId: 'me',
      name: 'Me',
      isRecorder: recorder,
      metadata: { isAdmin: false, isPresenter: false },
    },
    currentRoom: {
      sid: 'sid-1',
      roomId: 'room-1',
      metadata: {
        isBreakoutRoom: false,
        roomFeatures: {
          allowWebcams: true,
          allowScreenShare: true,
          whiteboardFeatures: { isAllow: whiteboardAllow, visible: whiteboardActive },
          externalMediaPlayerFeatures: {
            isAllow: externalMediaAllow,
            isActive: externalMediaActive,
          },
          displayExternalLinkFeatures: {
            isAllow: externalLinkAllow,
            isActive: externalLinkActive,
          },
          insightsFeatures: {
            isAllow: true,
            transcriptionFeatures: { isAllow: true, isEnabled: transcriptionEnabled },
            aiFeatures: {
              isAllow: true,
              aiTextChatFeatures: { isAllow: true, isEnabled: aiChatEnabled },
            },
          },
        },
      },
    },
    screenSharing: { isActive: screenShare, sharedBy: '' },
    totalVideoSubscribers: videoSubscribers,
  },
  bottomIconsActivity: {
    activeSidePanel,
    isActiveWhiteboard: whiteboardActive,
    isActiveInsightsAiTextChat: aiChatActive,
    isEnabledExtendedVerticalCamView: false,
  },
  participants: { ids: ['me'], entities: { me: { userId: 'me', name: 'Me' } } },
  activeSpeakers: {
    ids: speakers.map((s) => s.userId),
    entities: Object.fromEntries(
      speakers.map((s) => [s.userId, { ...s, name: s.userId, audioLevel: 1, lastSpokeAt: 0 }]),
    ),
  },
  aiAgent: { agent: null },
});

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

const renderBlock = async (Block: ComponentType<any>, props = {}) => {
  await act(async () => {
    root?.render(createElement(Block, props));
  });
  await flush();
};

beforeEach(() => {
  h.state.current = makeState();
  h.dispatch.mockReset();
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

describe('SDK stage blocks', () => {
  it('does not statically import lazy stage implementations', () => {
    expect(h.imports).toEqual({
      whiteboard: 0,
      externalMedia: 0,
      externalLink: 0,
      transcription: 0,
      insightsChat: 0,
    });
  });

  it('renders webcams only when active and maps the requested mode', async () => {
    h.state.current = makeState({ videoSubscribers: 2 });
    await renderBlock(Webcams, { mode: 'vertical' });
    expect(container.querySelector('[data-testid="videos"]')?.getAttribute('data-vertical')).toBe(
      'true',
    );

    await renderBlock(Webcams);
    expect(container.querySelector('[data-testid="videos"]')?.getAttribute('data-vertical')).toBe(
      'false',
    );

    h.state.current = makeState();
    await renderBlock(Webcams);
    expect(container.querySelector('[data-testid="videos"]')).toBeNull();
  });

  it('renders screen share only when active', async () => {
    h.state.current = makeState({ screenShare: true });
    await renderBlock(ScreenShare);
    expect(container.querySelector('[data-testid="screenshare"]')).not.toBeNull();

    h.state.current = makeState();
    await renderBlock(ScreenShare);
    expect(container.querySelector('[data-testid="screenshare"]')).toBeNull();
  });

  it('keeps whiteboard behind a lazy boundary and applies allowed and precedence checks', async () => {
    h.state.current = makeState({ whiteboardActive: true });
    await renderBlock(Whiteboard);
    expect(container.querySelector('[data-testid="whiteboard-lazy"]')).not.toBeNull();
    expect(h.imports.whiteboard).toBe(1);

    h.state.current = makeState({ whiteboardActive: true, whiteboardAllow: false });
    await renderBlock(Whiteboard);
    expect(container.querySelector('[data-testid="whiteboard-lazy"]')).toBeNull();

    h.state.current = makeState({ whiteboardActive: true, screenShare: true });
    await renderBlock(Whiteboard);
    expect(container.querySelector('[data-testid="whiteboard-lazy"]')).toBeNull();
  });

  it('applies stage precedence to external media and external link', async () => {
    h.state.current = makeState({ externalMediaActive: true });
    await renderBlock(ExternalMediaPlayer);
    expect(container.querySelector('[data-testid="external-media-lazy"]')).not.toBeNull();

    h.state.current = makeState({ externalMediaActive: true, whiteboardActive: true });
    await renderBlock(ExternalMediaPlayer);
    expect(container.querySelector('[data-testid="external-media-lazy"]')).toBeNull();

    h.state.current = makeState({ externalMediaActive: true, screenShare: true });
    await renderBlock(ExternalMediaPlayer);
    expect(container.querySelector('[data-testid="external-media-lazy"]')).toBeNull();

    h.state.current = makeState({ externalMediaAllow: false, externalMediaActive: true });
    await renderBlock(ExternalMediaPlayer);
    expect(container.querySelector('[data-testid="external-media-lazy"]')).toBeNull();

    h.state.current = makeState({ externalLinkActive: true });
    await renderBlock(ExternalLink);
    expect(container.querySelector('[data-testid="external-link-lazy"]')).not.toBeNull();

    h.state.current = makeState({ externalLinkActive: true, externalMediaActive: true });
    await renderBlock(ExternalLink);
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();

    h.state.current = makeState({ externalLinkActive: true, whiteboardActive: true });
    await renderBlock(ExternalLink);
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();

    h.state.current = makeState({ externalLinkActive: true, screenShare: true });
    await renderBlock(ExternalLink);
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();

    h.state.current = makeState({ externalLinkAllow: false, externalLinkActive: true });
    await renderBlock(ExternalLink);
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();
  });

  it('supports whenActive presentation while preserving default gates and screen-share priority', async () => {
    const coexistState = makeState({
      whiteboardActive: true,
      externalMediaActive: true,
      externalLinkActive: true,
    });

    h.state.current = coexistState;
    await renderBlock(ExternalMediaPlayer);
    expect(container.querySelector('[data-testid="external-media-lazy"]')).toBeNull();
    await renderBlock(ExternalLink);
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();

    await renderBlock(ExternalMediaPlayer, { display: 'default' });
    expect(container.querySelector('[data-testid="external-media-lazy"]')).toBeNull();
    await renderBlock(ExternalLink, { display: 'default' });
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();

    const Coexist = () =>
      createElement(
        'div',
        null,
        createElement(Whiteboard),
        createElement(ExternalMediaPlayer, { display: 'whenActive' }),
        createElement(ExternalLink, { display: 'whenActive' }),
      );
    await renderBlock(Coexist);
    expect(container.querySelector('[data-testid="whiteboard-lazy"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="external-media-lazy"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="external-link-lazy"]')).not.toBeNull();

    h.state.current = makeState({
      screenShare: true,
      whiteboardActive: true,
      externalMediaActive: true,
      externalLinkActive: true,
    });
    await renderBlock(ExternalMediaPlayer, { display: 'whenActive' });
    expect(container.querySelector('[data-testid="external-media-lazy"]')).toBeNull();
    await renderBlock(ExternalLink, { display: 'whenActive' });
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();

    h.state.current = makeState({
      externalMediaAllow: false,
      externalMediaActive: true,
      externalLinkAllow: false,
      externalLinkActive: true,
    });
    await renderBlock(ExternalMediaPlayer, { display: 'whenActive' });
    expect(container.querySelector('[data-testid="external-media-lazy"]')).toBeNull();
    await renderBlock(ExternalLink, { display: 'whenActive' });
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();

    h.state.current = makeState();
    await renderBlock(ExternalMediaPlayer, { display: 'whenActive' });
    expect(container.querySelector('[data-testid="external-media-lazy"]')).toBeNull();
    await renderBlock(ExternalLink, { display: 'whenActive' });
    expect(container.querySelector('[data-testid="external-link-lazy"]')).toBeNull();
  });

  it('gates transcription and insights AI chat by allowed and active state', async () => {
    h.state.current = makeState({ transcriptionEnabled: true });
    await renderBlock(Transcription);
    expect(container.querySelector('[data-testid="transcription-lazy"]')).not.toBeNull();

    h.state.current = makeState();
    await renderBlock(Transcription);
    expect(container.querySelector('[data-testid="transcription-lazy"]')).toBeNull();

    h.state.current = makeState({ aiChatEnabled: true, aiChatActive: true });
    await renderBlock(InsightsAiChat);
    expect(container.querySelector('[data-testid="insights-chat-lazy"]')).not.toBeNull();

    h.state.current = makeState({ aiChatEnabled: true, aiChatActive: false });
    await renderBlock(InsightsAiChat);
    expect(container.querySelector('[data-testid="insights-chat-lazy"]')).toBeNull();

    h.state.current = makeState({ aiChatEnabled: false, aiChatActive: true });
    await renderBlock(InsightsAiChat);
    expect(container.querySelector('[data-testid="insights-chat-lazy"]')).toBeNull();
  });

  it('renders active speakers only when someone is speaking and preserves panel context', async () => {
    h.state.current = makeState({
      speakers: [{ userId: 'u1', isSpeaking: true }],
      activeSidePanel: 'CHAT',
    });
    await renderBlock(ActiveSpeakers);
    expect(
      container.querySelector('[data-testid="active-speakers"]')?.getAttribute('data-panel'),
    ).toBe('CHAT');

    h.state.current = makeState();
    await renderBlock(ActiveSpeakers);
    expect(container.querySelector('[data-testid="active-speakers"]')).toBeNull();
  });

  it('marks screen share and external media when webcams are active', async () => {
    h.state.current = makeState({ screenShare: true, videoSubscribers: 1 });
    await renderBlock(ScreenShare);
    expect(
      container.querySelector('[data-testid="screenshare"]')?.getAttribute('data-with-webcams'),
    ).toBe('true');

    h.state.current = makeState({ screenShare: true });
    await renderBlock(ScreenShare);
    expect(
      container.querySelector('[data-testid="screenshare"]')?.getAttribute('data-with-webcams'),
    ).toBe('false');

    h.state.current = makeState({ externalMediaActive: true, videoSubscribers: 1 });
    await renderBlock(ExternalMediaPlayer);
    expect(container.querySelector('.Div-external-media-player')?.className).toContain(
      'pnm-external-media-with-webcams',
    );

    h.state.current = makeState({ externalMediaActive: true });
    await renderBlock(ExternalMediaPlayer);
    expect(container.querySelector('.Div-external-media-player')?.className).not.toContain(
      'pnm-external-media-with-webcams',
    );
  });

  it('keeps stage content visible to the recorder', async () => {
    h.state.current = makeState({ recorder: true, videoSubscribers: 1 });
    await renderBlock(Webcams);
    expect(container.querySelector('[data-testid="videos"]')).not.toBeNull();

    h.state.current = makeState({ recorder: true, whiteboardActive: true });
    await renderBlock(Whiteboard);
    expect(container.querySelector('[data-testid="whiteboard-lazy"]')).not.toBeNull();

    h.state.current = makeState({ recorder: true, externalMediaActive: true });
    await renderBlock(ExternalMediaPlayer);
    expect(container.querySelector('[data-testid="external-media-lazy"]')).not.toBeNull();
  });
});
