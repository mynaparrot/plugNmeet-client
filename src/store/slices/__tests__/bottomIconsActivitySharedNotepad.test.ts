import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

import reducer, {
  setActiveSidePanel,
  updateIsActiveSharedNotePad,
  updateIsSharedNotepadDocked,
} from '../bottomIconsActivitySlice';
import type { RootState } from '../../index';
import {
  getSharedNotepadPlacement,
  isCentralNotepadVisible,
  isCentralNotepadWorkspace,
  resolveSharedNotepadClose,
  resolveSharedNotepadToggle,
} from '../../../helpers/aiAgentSession';

// Same minimal environment as the other slice tests: the slice graph reads
// `window` config and boots i18next at import time.
vi.hoisted(() => {
  const doc = { cookie: '', documentElement: { lang: 'en' } };
  const g = globalThis as Record<string, unknown>;
  g.window = {
    plugNmeetConfig: {},
    location: { href: 'http://localhost/' },
    document: doc,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    postMessage: () => {},
  };
  g.document = doc;
  g.IS_PRODUCTION = false;
  g.PNM_VERSION = 'test';
  g.BUILD_TIME = 0;
});

vi.mock('../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));

vi.mock('../../../helpers/utils', () => ({
  getConfigValue: (_key: string, defaultValue: unknown) => defaultValue,
}));

vi.mock('../../../store', () => ({
  store: { getState: () => ({}), dispatch: () => {} },
  useAppDispatch: () => () => {},
  useAppSelector: () => undefined,
}));

const createTestStore = () => configureStore({ reducer: { bottomIconsActivity: reducer } });

describe('shared notepad side panel slot', () => {
  it('opens the panel when a docked pad becomes active', () => {
    const store = createTestStore();

    store.dispatch(updateIsSharedNotepadDocked(true));
    store.dispatch(updateIsActiveSharedNotePad(true));

    expect(store.getState().bottomIconsActivity.activeSidePanel).toBe('SHARED_NOTEPAD');
  });

  it('leaves the panel alone when a floating pad becomes active', () => {
    const store = createTestStore();
    store.dispatch(setActiveSidePanel('CHAT'));

    store.dispatch(updateIsActiveSharedNotePad(true));

    expect(store.getState().bottomIconsActivity.activeSidePanel).toBe('CHAT');
  });

  it('closes the panel when the pad is closed from it', () => {
    const store = createTestStore();
    store.dispatch(updateIsSharedNotepadDocked(true));
    store.dispatch(updateIsActiveSharedNotePad(true));

    store.dispatch(updateIsActiveSharedNotePad(false));

    expect(store.getState().bottomIconsActivity.activeSidePanel).toBeNull();
  });

  it('keeps another panel open when the pad is closed', () => {
    const store = createTestStore();
    store.dispatch(updateIsActiveSharedNotePad(true));
    store.dispatch(setActiveSidePanel('CHAT'));

    store.dispatch(updateIsActiveSharedNotePad(false));

    expect(store.getState().bottomIconsActivity.activeSidePanel).toBe('CHAT');
  });

  it('does not steal the panel back on a repeated open', () => {
    const store = createTestStore();
    store.dispatch(updateIsSharedNotepadDocked(true));
    store.dispatch(updateIsActiveSharedNotePad(true));
    store.dispatch(setActiveSidePanel(null));

    store.dispatch(updateIsActiveSharedNotePad(true));

    expect(store.getState().bottomIconsActivity.activeSidePanel).toBeNull();
  });

  it('docking an open pad selects its panel, undocking releases it', () => {
    const store = createTestStore();
    store.dispatch(updateIsActiveSharedNotePad(true));

    store.dispatch(updateIsSharedNotepadDocked(true));
    expect(store.getState().bottomIconsActivity.activeSidePanel).toBe('SHARED_NOTEPAD');

    store.dispatch(updateIsSharedNotepadDocked(false));
    expect(store.getState().bottomIconsActivity.activeSidePanel).toBeNull();
  });
});

const eligibleRoom = {
  isBreakoutRoom: true,
  roomFeatures: {
    whiteboardFeatures: { isAllow: false },
    insightsFeatures: { aiAgentFeatures: { isAllow: true } },
  },
};
const whiteboardRoom = {
  isBreakoutRoom: true,
  roomFeatures: {
    whiteboardFeatures: { isAllow: true },
    insightsFeatures: { aiAgentFeatures: { isAllow: true } },
  },
};
const normalRoom = {
  roomFeatures: {
    whiteboardFeatures: { isAllow: true },
  },
};

const stateWithRoom = (
  store: ReturnType<typeof createTestStore>,
  metadata: Record<string, unknown>,
  agent: Record<string, unknown> | null = null,
): RootState =>
  ({
    session: { currentRoom: { metadata } },
    bottomIconsActivity: store.getState().bottomIconsActivity,
    aiAgent: { agent },
  }) as unknown as RootState;

describe('shared notepad workspace placement', () => {
  it('defaults to central only in the AI-controlled notepad-only workspace without auto-opening', () => {
    const store = createTestStore();
    const state = stateWithRoom(store, eligibleRoom);

    expect(isCentralNotepadWorkspace(state)).toBe(true);
    expect(getSharedNotepadPlacement(state)).toBe('central');
    expect(store.getState().bottomIconsActivity.isActiveSharedNotePad).toBe(false);
  });

  it('treats a per-user AI session without a whiteboard as the same central workspace', () => {
    const store = createTestStore();
    const perUserRoom = {
      roomFeatures: {
        whiteboardFeatures: { isAllow: false },
        insightsFeatures: { aiAgentFeatures: { isAllow: true } },
      },
    };
    const state = stateWithRoom(store, perUserRoom, { sessionId: 's1' });

    expect(getSharedNotepadPlacement(state)).toBe('central');
  });

  it('keeps a whiteboard-enabled AI workspace docked and leaves non-AI rooms floating', () => {
    const store = createTestStore();

    expect(getSharedNotepadPlacement(stateWithRoom(store, whiteboardRoom))).toBe('side');
    expect(isCentralNotepadWorkspace(stateWithRoom(store, whiteboardRoom))).toBe(false);
    expect(getSharedNotepadPlacement(stateWithRoom(store, normalRoom))).toBe('floating');

    store.dispatch(updateIsSharedNotepadDocked(true));
    expect(getSharedNotepadPlacement(stateWithRoom(store, normalRoom))).toBe('side');
  });

  it('keeps a manual side-panel choice across close/reopen and agent opens', () => {
    const store = createTestStore();
    const state = () => stateWithRoom(store, eligibleRoom);

    store.dispatch(updateIsSharedNotepadDocked(true));
    store.dispatch(updateIsActiveSharedNotePad(true));
    expect(getSharedNotepadPlacement(state())).toBe('side');
    expect(store.getState().bottomIconsActivity.activeSidePanel).toBe('SHARED_NOTEPAD');

    store.dispatch(updateIsActiveSharedNotePad(false));
    store.dispatch(updateIsActiveSharedNotePad(true));
    store.dispatch(updateIsActiveSharedNotePad(true));

    expect(getSharedNotepadPlacement(state())).toBe('side');
    expect(store.getState().bottomIconsActivity.activeSidePanel).toBe('SHARED_NOTEPAD');
  });

  it('does not let an agent open steal the side-panel slot in central mode', () => {
    const store = createTestStore();
    store.dispatch(setActiveSidePanel('CHAT'));

    store.dispatch(updateIsActiveSharedNotePad(true));
    store.dispatch(updateIsActiveSharedNotePad(true));

    expect(getSharedNotepadPlacement(stateWithRoom(store, eligibleRoom))).toBe('central');
    expect(store.getState().bottomIconsActivity.activeSidePanel).toBe('CHAT');
  });
});

describe('central shared notepad visibility and toggle intent', () => {
  const baseVisibility = {
    placement: 'central' as const,
    isActiveSharedNotePad: true,
    hasScreenShareSubscribers: false,
    isActiveWhiteboard: false,
    isActiveExternalMediaPlayer: false,
    isActiveDisplayExternalLink: false,
  };

  it('is visible only while central, active and no higher-priority central content is on', () => {
    expect(isCentralNotepadVisible(baseVisibility)).toBe(true);
    expect(isCentralNotepadVisible({ ...baseVisibility, placement: 'side' })).toBe(false);
    expect(isCentralNotepadVisible({ ...baseVisibility, placement: 'floating' })).toBe(false);
    expect(isCentralNotepadVisible({ ...baseVisibility, isActiveSharedNotePad: false })).toBe(
      false,
    );
    expect(isCentralNotepadVisible({ ...baseVisibility, hasScreenShareSubscribers: true })).toBe(
      false,
    );
    expect(isCentralNotepadVisible({ ...baseVisibility, isActiveWhiteboard: true })).toBe(false);
    expect(isCentralNotepadVisible({ ...baseVisibility, isActiveExternalMediaPlayer: true })).toBe(
      false,
    );
    expect(isCentralNotepadVisible({ ...baseVisibility, isActiveDisplayExternalLink: true })).toBe(
      false,
    );
  });

  it('resolves central footer/mobile clicks locally instead of opening the side panel', () => {
    expect(
      resolveSharedNotepadToggle({
        isAiWorkspaceControlled: true,
        placement: 'central',
        isActiveSharedNotePad: true,
        activeSidePanel: 'CHAT',
        isPresenterPadInProgress: true,
      }),
    ).toBe('toggle-local');
    expect(
      resolveSharedNotepadToggle({
        isAiWorkspaceControlled: true,
        placement: 'central',
        isActiveSharedNotePad: false,
        activeSidePanel: 'CHAT',
        isPresenterPadInProgress: true,
      }),
    ).toBe('toggle-local');
  });

  it('keeps AI side-panel and whiteboard-enabled toggle behavior intact', () => {
    expect(
      resolveSharedNotepadToggle({
        isAiWorkspaceControlled: true,
        placement: 'side',
        isActiveSharedNotePad: false,
        activeSidePanel: null,
        isPresenterPadInProgress: false,
      }),
    ).toBe('activate-local');
    expect(
      resolveSharedNotepadToggle({
        isAiWorkspaceControlled: true,
        placement: 'side',
        isActiveSharedNotePad: true,
        activeSidePanel: 'CHAT',
        isPresenterPadInProgress: false,
      }),
    ).toBe('open-side-panel');
  });

  it('preserves non-AI floating and docked toggle behavior', () => {
    expect(
      resolveSharedNotepadToggle({
        isAiWorkspaceControlled: false,
        placement: 'floating',
        isActiveSharedNotePad: false,
        activeSidePanel: 'PARTICIPANTS',
        isPresenterPadInProgress: false,
      }),
    ).toBe('toggle-local');
    expect(
      resolveSharedNotepadToggle({
        isAiWorkspaceControlled: false,
        placement: 'floating',
        isActiveSharedNotePad: true,
        activeSidePanel: 'PARTICIPANTS',
        isPresenterPadInProgress: true,
      }),
    ).toBe('warn-in-progress');
    expect(
      resolveSharedNotepadToggle({
        isAiWorkspaceControlled: false,
        placement: 'side',
        isActiveSharedNotePad: true,
        activeSidePanel: 'CHAT',
        isPresenterPadInProgress: false,
      }),
    ).toBe('open-side-panel');
    expect(
      resolveSharedNotepadToggle({
        isAiWorkspaceControlled: false,
        placement: 'side',
        isActiveSharedNotePad: true,
        activeSidePanel: 'SHARED_NOTEPAD',
        isPresenterPadInProgress: false,
      }),
    ).toBe('toggle-local');
  });

  it('closes the central pad locally while keeping AI side-panel close behavior', () => {
    expect(
      resolveSharedNotepadClose({
        placement: 'central',
        isAiWorkspaceControlled: true,
        isPresenter: false,
        isNotepadVisibleByPresenter: true,
      }),
    ).toBe('hide-pad');
    expect(
      resolveSharedNotepadClose({
        placement: 'side',
        isAiWorkspaceControlled: true,
        isPresenter: false,
        isNotepadVisibleByPresenter: true,
      }),
    ).toBe('close-side-panel');
    expect(
      resolveSharedNotepadClose({
        placement: 'floating',
        isAiWorkspaceControlled: false,
        isPresenter: false,
        isNotepadVisibleByPresenter: true,
      }),
    ).toBe('hide-pad');
    expect(
      resolveSharedNotepadClose({
        placement: 'side',
        isAiWorkspaceControlled: false,
        isPresenter: false,
        isNotepadVisibleByPresenter: true,
      }),
    ).toBe('close-side-panel');
    expect(
      resolveSharedNotepadClose({
        placement: 'side',
        isAiWorkspaceControlled: false,
        isPresenter: true,
        isNotepadVisibleByPresenter: true,
      }),
    ).toBe('hide-pad');
  });
});
