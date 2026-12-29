// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Fragment, act, createElement } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
  dispatch: vi.fn(),
  imports: { polls: 0, breakout: 0, sharedNotepad: 0 },
}));

vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, any>) => unknown) => selector(h.state.current),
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
  updateIsSidePanelOpened: (value: boolean) => ({ type: 'test/setSidePanelOpened', value }),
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

vi.mock('../../../components/main-area/sidePanel', async () => {
  const React = await import('react');
  return {
    default: ({
      isActive,
      unmount = true,
      isFloating = false,
      panelClass = '',
      ariaLabel = '',
      dragHandleProps = null,
      onResizeStateChange,
      children,
    }: any) =>
      React.createElement(
        'section',
        {
          'data-testid': 'side-panel',
          'data-active': String(isActive),
          'data-unmount': String(unmount),
          'data-floating': String(isFloating),
          'data-panel-class': panelClass,
          'data-aria-label': ariaLabel,
          'data-drag': String(!!dragHandleProps),
          'data-resize-callback': String(typeof onResizeStateChange === 'function'),
        },
        dragHandleProps
          ? React.createElement('div', { 'data-testid': 'drag-handle', ...dragHandleProps })
          : null,
        isActive || unmount === false ? children : null,
      ),
  };
});
vi.mock('../../../components/chat', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'chat-content' }) };
});
vi.mock('../../../components/participants', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'participants-content' }) };
});
vi.mock('../../../components/polls', async () => {
  const React = await import('react');
  h.imports.polls += 1;
  return { default: () => React.createElement('div', { 'data-testid': 'polls-content' }) };
});
vi.mock('../../../components/breakout-room/roomsPanel', async () => {
  const React = await import('react');
  h.imports.breakout += 1;
  return { default: () => React.createElement('div', { 'data-testid': 'breakout-content' }) };
});
vi.mock('../../../components/shared-notepad', async () => {
  const React = await import('react');
  h.imports.sharedNotepad += 1;
  return { default: () => React.createElement('div', { 'data-testid': 'notepad-content' }) };
});
vi.mock('../../../components/active-speakers', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div') };
});
vi.mock('../../../components/media-elements/videos', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div') };
});
vi.mock('../../../components/media-elements/screenshare', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div') };
});
vi.mock('../../../components/main-area/lazyFeatureFallback', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'lazy-fallback' }) };
});

import { BreakoutRooms, Chat, Participants, Polls, SharedNotepad, SidePanel } from '../index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface StateOptions {
  recorder?: boolean;
  sidePanel?: string | null;
  chatAllow?: boolean;
  pollsAllow?: boolean;
  pollsActive?: boolean;
  breakoutActive?: boolean;
  isBreakoutRoom?: boolean;
  notepadAllow?: boolean;
  notepadRoomActive?: boolean;
  notepadActive?: boolean;
  docked?: boolean;
  aiAgent?: boolean;
  whiteboardAllow?: boolean;
  whiteboardActive?: boolean;
  screenShare?: boolean;
  externalMediaActive?: boolean;
  externalLinkActive?: boolean;
}

const makeState = ({
  recorder = false,
  sidePanel = null,
  chatAllow = true,
  pollsAllow = true,
  pollsActive = true,
  breakoutActive = true,
  isBreakoutRoom = false,
  notepadAllow = true,
  notepadRoomActive = true,
  notepadActive = false,
  docked = false,
  aiAgent = false,
  whiteboardAllow = true,
  whiteboardActive = false,
  screenShare = false,
  externalMediaActive = false,
  externalLinkActive = false,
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
        isBreakoutRoom,
        roomFeatures: {
          chatFeatures: { isAllow: chatAllow },
          pollsFeatures: { isAllow: pollsAllow, isActive: pollsActive },
          breakoutRoomFeatures: { isActive: breakoutActive },
          sharedNotePadFeatures: {
            isAllow: notepadAllow,
            isActive: notepadRoomActive,
            visible: false,
          },
          whiteboardFeatures: { isAllow: whiteboardAllow, visible: whiteboardActive },
          externalMediaPlayerFeatures: {
            isAllow: true,
            isActive: externalMediaActive,
          },
          displayExternalLinkFeatures: {
            isAllow: true,
            isActive: externalLinkActive,
          },
          insightsFeatures: {
            transcriptionFeatures: { isEnabled: false },
            aiAgentFeatures: { isAllow: false },
          },
        },
      },
    },
    screenSharing: { isActive: screenShare, sharedBy: '' },
    totalVideoSubscribers: 0,
  },
  bottomIconsActivity: {
    activeSidePanel: sidePanel,
    isActiveSharedNotePad: notepadActive,
    isSharedNotepadDocked: docked,
    isActiveWhiteboard: whiteboardActive,
    isEnabledExtendedVerticalCamView: false,
    screenWidth: 1024,
  },
  participants: { ids: ['me'], entities: { me: { userId: 'me', name: 'Me' } } },
  activeSpeakers: { ids: [], entities: {} },
  aiAgent: { agent: aiAgent ? { sessionId: 'agent-session' } : null },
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
  window.sessionStorage.clear();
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

describe('SDK panel blocks', () => {
  it('does not statically import lazy panel implementations', () => {
    expect(h.imports).toEqual({ polls: 0, breakout: 0, sharedNotepad: 0 });
  });

  it('gates Chat by feature and active panel state', async () => {
    h.state.current = makeState({ sidePanel: 'CHAT' });
    await renderBlock(Chat);
    expect(container.querySelector('[data-testid="chat-content"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-active')).toBe(
      'true',
    );
    expect(
      container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-panel-class'),
    ).toBe('chat-panel');

    h.state.current = makeState();
    await renderBlock(Chat);
    expect(container.querySelector('[data-testid="chat-content"]')).toBeNull();
    expect(container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-active')).toBe(
      'false',
    );

    h.state.current = makeState({ sidePanel: 'CHAT', chatAllow: false });
    await renderBlock(Chat);
    expect(container.querySelector('[data-testid="side-panel"]')).toBeNull();
  });

  it('keeps Participants visible for the recorder but disables resize', async () => {
    h.state.current = makeState({ sidePanel: 'PARTICIPANTS' });
    await renderBlock(Participants);
    expect(container.querySelector('[data-testid="participants-content"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-drag')).toBe(
      'true',
    );

    h.state.current = makeState({ sidePanel: 'PARTICIPANTS', recorder: true });
    await renderBlock(Participants);
    expect(container.querySelector('[data-testid="participants-content"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-drag')).toBe(
      'false',
    );
  });

  it('gates Polls and BreakoutRooms and loads their lazy implementations on demand', async () => {
    h.state.current = makeState({ pollsAllow: false, sidePanel: 'POLLS' });
    await renderBlock(Polls);
    expect(container.querySelector('[data-testid="side-panel"]')).toBeNull();
    expect(h.imports.polls).toBe(0);

    h.state.current = makeState({ sidePanel: 'POLLS' });
    await renderBlock(Polls);
    expect(container.querySelector('[data-testid="polls-content"]')).not.toBeNull();
    expect(h.imports.polls).toBe(1);

    h.state.current = makeState({ isBreakoutRoom: true, sidePanel: 'BREAKOUT_ROOMS' });
    await renderBlock(BreakoutRooms);
    expect(container.querySelector('[data-testid="side-panel"]')).toBeNull();
    expect(h.imports.breakout).toBe(0);

    h.state.current = makeState({ sidePanel: 'BREAKOUT_ROOMS' });
    await renderBlock(BreakoutRooms);
    expect(container.querySelector('[data-testid="breakout-content"]')).not.toBeNull();
    expect(h.imports.breakout).toBe(1);
  });

  it('keeps SharedNotepad mounted across side/floating panels and respects central placement', async () => {
    h.state.current = makeState({ notepadActive: true });
    await renderBlock(SharedNotepad);
    expect(container.querySelector('[data-testid="notepad-content"]')).not.toBeNull();
    expect(
      container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-unmount'),
    ).toBe('false');
    expect(
      container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-floating'),
    ).toBe('true');
    expect(h.imports.sharedNotepad).toBe(1);

    h.state.current = makeState({
      notepadActive: false,
      docked: true,
      sidePanel: 'CHAT',
    });
    await renderBlock(SharedNotepad);
    expect(container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-active')).toBe(
      'false',
    );
    expect(
      container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-floating'),
    ).toBe('false');
    expect(container.querySelector('[data-testid="notepad-content"]')).not.toBeNull();

    h.state.current = makeState({
      aiAgent: true,
      whiteboardAllow: false,
      notepadActive: true,
      sidePanel: null,
    });
    await renderBlock(SharedNotepad);
    expect(container.querySelector('[data-testid="side-panel"]')).toBeNull();
    expect(container.firstElementChild?.className).toBe('h-full w-full min-w-0 flex-1');

    h.state.current = makeState({
      aiAgent: true,
      whiteboardAllow: false,
      whiteboardActive: true,
      notepadActive: true,
      sidePanel: null,
    });
    await renderBlock(SharedNotepad);
    expect(container.firstElementChild?.className).toBe('hidden');
  });

  it('supports explicit SharedNotepad central and panel slots without duplicates', async () => {
    const BothSlots = () =>
      createElement(
        Fragment,
        null,
        createElement(SharedNotepad, { slot: 'central' }),
        createElement(SharedNotepad, { slot: 'panel' }),
      );

    h.state.current = makeState({
      aiAgent: true,
      whiteboardAllow: false,
      notepadActive: true,
      sidePanel: null,
    });
    await renderBlock(BothSlots);
    expect(container.querySelectorAll('[data-testid="notepad-content"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="side-panel"]')).toBeNull();
    expect(container.firstElementChild?.className).toBe('h-full w-full min-w-0 flex-1');

    h.state.current = makeState({ docked: true, notepadActive: true, sidePanel: 'CHAT' });
    await renderBlock(BothSlots);
    expect(container.querySelectorAll('[data-testid="notepad-content"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-active')).toBe(
      'false',
    );
    expect(
      container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-unmount'),
    ).toBe('false');

    h.state.current = makeState({
      aiAgent: true,
      whiteboardAllow: false,
      notepadActive: true,
      sidePanel: null,
    });
    await renderBlock(SharedNotepad, { slot: 'panel' });
    expect(container.querySelector('[data-testid="side-panel"]')).toBeNull();
    expect(container.querySelector('[data-testid="notepad-content"]')).toBeNull();

    h.state.current = makeState({ docked: true, notepadActive: true });
    await renderBlock(SharedNotepad, { slot: 'central' });
    expect(container.querySelector('[data-testid="side-panel"]')).toBeNull();
    expect(container.querySelector('[data-testid="notepad-content"]')).toBeNull();
  });

  it('forwards resize-state callbacks through feature panel blocks', async () => {
    const onResizeStateChange = vi.fn();

    h.state.current = makeState({ sidePanel: 'CHAT' });
    await renderBlock(Chat, { onResizeStateChange });
    expect(onResizeStateChange).toHaveBeenLastCalledWith(false);

    onResizeStateChange.mockClear();
    h.state.current = makeState({ sidePanel: 'PARTICIPANTS' });
    await renderBlock(Participants, { onResizeStateChange });
    expect(onResizeStateChange).toHaveBeenLastCalledWith(false);

    onResizeStateChange.mockClear();
    h.state.current = makeState({ sidePanel: 'POLLS' });
    await renderBlock(Polls, { onResizeStateChange });
    expect(onResizeStateChange).toHaveBeenLastCalledWith(false);

    onResizeStateChange.mockClear();
    h.state.current = makeState({ sidePanel: 'BREAKOUT_ROOMS' });
    await renderBlock(BreakoutRooms, { onResizeStateChange });
    expect(onResizeStateChange).toHaveBeenLastCalledWith(false);

    onResizeStateChange.mockClear();
    h.state.current = makeState({ docked: true, notepadActive: true });
    await renderBlock(SharedNotepad, { slot: 'panel', onResizeStateChange });
    expect(onResizeStateChange).toHaveBeenLastCalledWith(false);
  });

  it('reports SidePanel resize state for the default layout classes', async () => {
    const onResizeStateChange = vi.fn();
    const previousWidth = window.innerWidth;
    window.innerWidth = 1400;

    try {
      h.state.current = makeState();
      await renderBlock(SidePanel, {
        isActive: true,
        ariaLabel: 'Custom panel',
        onResizeStateChange,
        children: createElement('div', { 'data-testid': 'custom-content' }),
      });
      expect(onResizeStateChange).toHaveBeenLastCalledWith(false);

      const dragHandle = container.querySelector('[data-testid="drag-handle"]') as HTMLElement & {
        setPointerCapture: (pointerId: number) => void;
      };
      dragHandle.setPointerCapture = vi.fn();

      await act(async () => {
        dragHandle.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
            pointerId: 1,
            pointerType: 'mouse',
            button: 0,
            clientX: 200,
          }),
        );
      });
      expect(onResizeStateChange).toHaveBeenLastCalledWith(true);

      await act(async () => {
        dragHandle.dispatchEvent(
          new PointerEvent('pointerup', {
            bubbles: true,
            pointerId: 1,
            clientX: 160,
          }),
        );
      });
      expect(onResizeStateChange).toHaveBeenLastCalledWith(false);
    } finally {
      window.innerWidth = previousWidth;
    }
  });

  it('passes unmount and floating options through the reusable SidePanel', async () => {
    h.state.current = makeState();
    await renderBlock(SidePanel, {
      isActive: false,
      ariaLabel: 'Custom panel',
      panelClass: 'custom-panel',
      unmount: false,
      isFloating: true,
      children: createElement('div', { 'data-testid': 'custom-content' }),
    });
    expect(container.querySelector('[data-testid="custom-content"]')).not.toBeNull();
    expect(
      container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-aria-label'),
    ).toBe('Custom panel');
    expect(
      container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-panel-class'),
    ).toBe('custom-panel');
    expect(
      container.querySelector('[data-testid="side-panel"]')?.getAttribute('data-floating'),
    ).toBe('true');
  });
});
