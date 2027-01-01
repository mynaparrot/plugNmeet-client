// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
}));

vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, any>) => unknown) => selector(h.state.current),
  useAppDispatch: () => vi.fn(),
  store: { getState: () => h.state.current, dispatch: vi.fn() },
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

vi.mock('../../../components/footer/icons/microphone', async () => {
  const React = await import('react');
  return {
    default: ({ menuPlacement }: { menuPlacement?: string } = {}) =>
      React.createElement('div', {
        'data-testid': 'mic-control',
        'data-menu-placement': menuPlacement ?? '',
      }),
  };
});
vi.mock('../../../components/footer/icons/webcam', async () => {
  const React = await import('react');
  return {
    default: ({ menuPlacement }: { menuPlacement?: string } = {}) =>
      React.createElement('div', {
        'data-testid': 'webcam-control',
        'data-menu-placement': menuPlacement ?? '',
      }),
  };
});
vi.mock('../../../components/footer/icons/screenshare', async () => {
  const React = await import('react');
  return {
    default: ({ showOnCompact }: { showOnCompact?: boolean } = {}) =>
      React.createElement('div', {
        'data-testid': 'screenshare-control',
        'data-show-on-compact': String(!!showOnCompact),
      }),
  };
});
vi.mock('../../../components/footer/icons/whiteboard', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'whiteboard-control' }) };
});
vi.mock('../../../components/footer/icons/reactions', async () => {
  const React = await import('react');
  return {
    default: ({ placement }: { placement?: string } = {}) =>
      React.createElement('div', {
        'data-testid': 'reactions-control',
        'data-placement': placement ?? '',
      }),
  };
});
vi.mock('../../../components/footer/icons/sharedNotePad', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'notepad-control' }) };
});
vi.mock('../../../components/footer/icons/polls', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'polls-control' }) };
});
vi.mock('../../../components/footer/icons/breakoutRooms', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'breakout-control' }) };
});
vi.mock('../../../components/footer/icons/translation', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'translation-control' }) };
});
vi.mock('../../../components/footer/icons/recording', async () => {
  const React = await import('react');
  return {
    default: ({ recordSymbol }: { recordSymbol?: boolean } = {}) =>
      React.createElement('div', {
        'data-testid': 'recording-control',
        'data-record-symbol': String(!!recordSymbol),
      }),
  };
});
vi.mock('../../../components/footer/icons/insightAiTextChat', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'insights-chat-control' }) };
});
vi.mock('../../../components/footer/icons/participant', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'participants-toggle' }) };
});
vi.mock('../../../components/footer/icons/chat', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'chat-toggle' }) };
});
vi.mock('../../../components/footer/icons/menus', async () => {
  const React = await import('react');
  return {
    default: ({ isAdmin, extraItems }: { isAdmin?: boolean; extraItems?: React.ReactNode }) =>
      React.createElement(
        'div',
        {
          'data-testid': 'more-menu',
          'data-admin': String(!!isAdmin),
        },
        extraItems,
      ),
  };
});
vi.mock('../../../components/footer/icons/endMeeting', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('div', { 'data-testid': 'leave-button' }),
  };
});

import {
  BreakoutIcon,
  ChatIcon,
  InsightsAiChatIcon,
  LeaveButton,
  MicIcon,
  MoreMenuIcon,
  NotepadIcon,
  ParticipantsIcon,
  PollsIcon,
  ReactionsIcon,
  RecordingIcon,
  ScreenShareIcon,
  TranslationIcon,
  WebcamIcon,
  WhiteboardIcon,
} from '../controls';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const defaultFeatures = {
  allowWebcams: true,
  adminOnlyWebcams: false,
  allowScreenShare: true,
  allowReactions: true,
  allowRaiseHand: true,
  chatFeatures: { isAllow: true },
  sharedNotePadFeatures: { isAllow: true, isActive: true, visible: false },
  whiteboardFeatures: { isAllow: true, visible: false },
  pollsFeatures: { isAllow: true, isActive: true },
  breakoutRoomFeatures: { isAllow: true, isActive: true },
  recordingFeatures: { isAllow: true },
  insightsFeatures: {
    isAllow: true,
    transcriptionFeatures: { isAllow: true, isEnabled: true },
    aiFeatures: { isAllow: true, aiTextChatFeatures: { isAllow: true, isEnabled: true } },
  },
};

interface StateOptions {
  admin?: boolean;
  presenter?: boolean;
  recorder?: boolean;
  features?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  locks?: Record<string, boolean>;
  bottomIcons?: Record<string, unknown>;
}

const makeState = ({
  admin = false,
  presenter = true,
  recorder = false,
  features = {},
  metadata = {},
  locks,
  bottomIcons = {},
}: StateOptions = {}) => ({
  session: {
    currentUser: {
      userId: 'me',
      name: 'Me',
      isRecorder: recorder,
      metadata: { isAdmin: admin, isPresenter: presenter, lockSettings: locks },
    },
    currentRoom: {
      sid: 'sid-1',
      roomId: 'room-1',
      metadata: {
        isBreakoutRoom: false,
        roomFeatures: { ...defaultFeatures, ...features },
        ...metadata,
      },
    },
    screenSharing: { isActive: false, sharedBy: '' },
    totalVideoSubscribers: 0,
    isActiveRecording: false,
  },
  bottomIconsActivity: {
    activeSidePanel: null,
    isActiveMicrophone: false,
    isActiveWebcam: false,
    isActiveScreenshare: false,
    isActiveSharedNotePad: false,
    isActiveWhiteboard: false,
    isActiveInsightsAiTextChat: false,
    isActiveRaisehand: false,
    showSpeechSettingOptionsModal: false,
    isSharedNotepadDocked: false,
    ...bottomIcons,
  },
  participants: {
    ids: ['me'],
    entities: {
      me: { userId: 'me', name: 'Me', metadata: { isAdmin: admin, isPresenter: presenter } },
    },
  },
  activeSpeakers: { ids: [], entities: {} },
  aiAgent: { agent: null, isLocalAudioMuted: false },
});

let container: HTMLDivElement;
let root: Root | null = null;

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const renderBlock = async (Block: ComponentType) => {
  await act(async () => {
    root?.render(createElement(Block));
  });
  await flush();
};

const expectVisible = async (Block: ComponentType, testId: string) => {
  await renderBlock(Block);
  expect(container.querySelector(`[data-testid="${testId}"]`)).not.toBeNull();
};

const expectHidden = async (Block: ComponentType) => {
  await renderBlock(Block);
  expect(container.firstElementChild).toBeNull();
};

beforeEach(() => {
  h.state.current = makeState();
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

describe('SDK control blocks', () => {
  it('hides controls whose feature is disabled', async () => {
    h.state.current = makeState({ features: { allowWebcams: false } });
    await expectHidden(WebcamIcon);

    h.state.current = makeState({ features: { allowScreenShare: false } });
    await expectHidden(ScreenShareIcon);

    h.state.current = makeState({ features: { whiteboardFeatures: { isAllow: false } } });
    await expectHidden(WhiteboardIcon);

    h.state.current = makeState({ features: { chatFeatures: { isAllow: false } } });
    await expectHidden(ChatIcon);

    h.state.current = makeState({
      features: { pollsFeatures: { isAllow: true, isActive: false } },
    });
    await expectHidden(PollsIcon);

    h.state.current = makeState({ features: { breakoutRoomFeatures: { isActive: false } } });
    await expectHidden(BreakoutIcon);

    h.state.current = makeState({
      features: {
        insightsFeatures: {
          isAllow: true,
          transcriptionFeatures: { isAllow: true, isEnabled: false },
        },
      },
    });
    await expectHidden(TranslationIcon);

    h.state.current = makeState({
      features: {
        insightsFeatures: {
          isAllow: true,
          aiFeatures: { isAllow: true, aiTextChatFeatures: { isAllow: true, isEnabled: false } },
        },
      },
    });
    await expectHidden(InsightsAiChatIcon);

    h.state.current = makeState({
      features: { sharedNotePadFeatures: { isAllow: false, isActive: true, visible: false } },
    });
    await expectHidden(NotepadIcon);

    h.state.current = makeState({
      features: { allowReactions: false, allowRaiseHand: false },
    });
    await expectHidden(ReactionsIcon);
  });

  it('keeps locked controls visible for participants who can still see them', async () => {
    h.state.current = makeState({
      locks: {
        lockMicrophone: true,
        lockWebcam: true,
        lockScreenSharing: true,
        lockWhiteboard: true,
        lockReactions: true,
      },
    });

    await expectVisible(MicIcon, 'mic-control');
    await expectVisible(WebcamIcon, 'webcam-control');
    await expectVisible(ScreenShareIcon, 'screenshare-control');
    await expectVisible(WhiteboardIcon, 'whiteboard-control');
    await expectVisible(ReactionsIcon, 'reactions-control');
  });

  it('hides interactive controls for the recorder', async () => {
    h.state.current = makeState({ recorder: true });
    for (const [Block] of [
      [MicIcon],
      [WebcamIcon],
      [ScreenShareIcon],
      [WhiteboardIcon],
      [ReactionsIcon],
      [NotepadIcon],
      [PollsIcon],
      [BreakoutIcon],
      [TranslationIcon],
      [RecordingIcon],
      [InsightsAiChatIcon],
      [ParticipantsIcon],
      [ChatIcon],
      [MoreMenuIcon],
      [LeaveButton],
    ] as const) {
      await expectHidden(Block);
    }

    h.state.current = makeState({
      recorder: true,
      features: { sharedNotePadFeatures: { isAllow: true, isActive: true, visible: true } },
    });
    await expectVisible(NotepadIcon, 'notepad-control');
  });

  it('restricts recording controls to admins', async () => {
    h.state.current = makeState({ features: { recordingFeatures: { isAllow: true } } });
    await expectHidden(RecordingIcon);

    h.state.current = makeState({
      admin: true,
      features: { recordingFeatures: { isAllow: true } },
    });
    await expectVisible(RecordingIcon, 'recording-control');
  });

  it('gates admin-only webcams by role', async () => {
    h.state.current = makeState({ features: { adminOnlyWebcams: true } });
    await expectHidden(WebcamIcon);

    h.state.current = makeState({ admin: true, features: { adminOnlyWebcams: true } });
    await expectVisible(WebcamIcon, 'webcam-control');
  });

  it('leaves active styling to the existing controls', async () => {
    h.state.current = makeState({
      bottomIcons: { isActiveWebcam: true, activeSidePanel: 'CHAT' },
    });
    await expectVisible(WebcamIcon, 'webcam-control');
    await expectVisible(ChatIcon, 'chat-toggle');
    await expectVisible(ParticipantsIcon, 'participants-toggle');

    h.state.current = makeState({
      bottomIcons: { isActiveWebcam: false, activeSidePanel: null },
    });
    await expectVisible(WebcamIcon, 'webcam-control');
    await expectVisible(ChatIcon, 'chat-toggle');
    await expectVisible(ParticipantsIcon, 'participants-toggle');
  });

  it('derives admin state for the more menu and preserves leave gating', async () => {
    h.state.current = makeState({ admin: true });
    await renderBlock(MoreMenuIcon);
    expect(container.querySelector('[data-testid="more-menu"]')?.getAttribute('data-admin')).toBe(
      'true',
    );

    h.state.current = makeState({ admin: false });
    await renderBlock(MoreMenuIcon);
    expect(container.querySelector('[data-testid="more-menu"]')?.getAttribute('data-admin')).toBe(
      'false',
    );

    h.state.current = makeState();
    await expectVisible(LeaveButton, 'leave-button');

    h.state.current = makeState({ admin: true, recorder: true });
    await expectHidden(MoreMenuIcon);
    await expectHidden(LeaveButton);
  });

  it('forwards extra items to the more menu', async () => {
    await act(async () => {
      root?.render(
        createElement(MoreMenuIcon, {
          extraItems: createElement('span', { 'data-testid': 'custom-menu-item' }),
        }),
      );
    });

    expect(
      container.querySelector('[data-testid="more-menu"] [data-testid="custom-menu-item"]'),
    ).not.toBeNull();
  });

  it('keeps control block defaults free of opt-in header placement and visibility props', async () => {
    await renderBlock(MicIcon);
    expect(
      container.querySelector('[data-testid="mic-control"]')?.getAttribute('data-menu-placement'),
    ).toBe('');
    await renderBlock(WebcamIcon);
    expect(
      container
        .querySelector('[data-testid="webcam-control"]')
        ?.getAttribute('data-menu-placement'),
    ).toBe('');
    await renderBlock(ScreenShareIcon);
    expect(
      container
        .querySelector('[data-testid="screenshare-control"]')
        ?.getAttribute('data-show-on-compact'),
    ).toBe('false');
    await renderBlock(ReactionsIcon);
    expect(
      container.querySelector('[data-testid="reactions-control"]')?.getAttribute('data-placement'),
    ).toBe('');

    h.state.current = makeState({ admin: true });
    await renderBlock(RecordingIcon);
    expect(
      container
        .querySelector('[data-testid="recording-control"]')
        ?.getAttribute('data-record-symbol'),
    ).toBe('false');
  });

  it('forwards opt-in header placement and compact visibility props', async () => {
    await act(async () => {
      root?.render(createElement(MicIcon, { menuPlacement: 'bottom' }));
    });
    expect(
      container.querySelector('[data-testid="mic-control"]')?.getAttribute('data-menu-placement'),
    ).toBe('bottom');

    await act(async () => {
      root?.render(createElement(WebcamIcon, { menuPlacement: 'bottom' }));
    });
    expect(
      container
        .querySelector('[data-testid="webcam-control"]')
        ?.getAttribute('data-menu-placement'),
    ).toBe('bottom');

    await act(async () => {
      root?.render(createElement(ScreenShareIcon, { showOnCompact: true }));
    });
    expect(
      container
        .querySelector('[data-testid="screenshare-control"]')
        ?.getAttribute('data-show-on-compact'),
    ).toBe('true');

    await act(async () => {
      root?.render(createElement(ReactionsIcon, { placement: 'bottom' }));
    });
    expect(
      container.querySelector('[data-testid="reactions-control"]')?.getAttribute('data-placement'),
    ).toBe('bottom');

    h.state.current = makeState({ admin: true });
    await act(async () => {
      root?.render(createElement(RecordingIcon, { recordSymbol: true }));
    });
    expect(
      container
        .querySelector('[data-testid="recording-control"]')
        ?.getAttribute('data-record-symbol'),
    ).toBe('true');
  });
});
