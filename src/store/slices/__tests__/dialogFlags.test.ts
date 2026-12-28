import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

import roomSettingsReducer, {
  updateShowExportHub,
  updateShowKeyboardShortcutsModal,
  updateShowLogoutConfirmation,
  updateShowRoomSettingsModal,
  updateUserSelectedTemplateId,
} from '../roomSettingsSlice';
import bottomIconsReducer, {
  updateDisplayExternalLinkRoomModal,
  updateDisplayInsightsAISettingsModal,
  updateDisplaySpeechSettingsModal,
  updateShowExternalMediaPlayerModal,
  updateShowLockSettingsModal,
  updateShowManageBreakoutRoomModal,
  updateShowManageWaitingRoomModal,
  updateShowRtmpModal,
} from '../bottomIconsActivitySlice';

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

const createTestStore = () =>
  configureStore({
    reducer: {
      roomSettings: roomSettingsReducer,
      bottomIconsActivity: bottomIconsReducer,
    },
  });

describe('room settings dialog flags', () => {
  it('starts closed', () => {
    const state = createTestStore().getState().roomSettings;

    expect(state.isShowRoomSettingsModal).toBe(false);
    expect(state.isShowKeyboardShortcuts).toBe(false);
    expect(state.isShowExportHub).toBe(false);
    expect(state.isShowLogoutConfirmation).toBe(false);
  });

  it('starts without a user-selected template and updates it', () => {
    const store = createTestStore();

    expect(store.getState().roomSettings.userSelectedTemplateId).toBeNull();

    store.dispatch(updateUserSelectedTemplateId('acme'));
    expect(store.getState().roomSettings.userSelectedTemplateId).toBe('acme');

    store.dispatch(updateUserSelectedTemplateId(null));
    expect(store.getState().roomSettings.userSelectedTemplateId).toBeNull();
  });

  it('updates header dialog flags', () => {
    const store = createTestStore();

    store.dispatch(updateShowRoomSettingsModal(true));
    store.dispatch(updateShowKeyboardShortcutsModal(true));
    store.dispatch(updateShowExportHub(true));
    store.dispatch(updateShowLogoutConfirmation(true));

    expect(store.getState().roomSettings).toMatchObject({
      isShowRoomSettingsModal: true,
      isShowKeyboardShortcuts: true,
      isShowExportHub: true,
      isShowLogoutConfirmation: true,
    });

    store.dispatch(updateShowRoomSettingsModal(false));
    store.dispatch(updateShowKeyboardShortcutsModal(false));
    store.dispatch(updateShowExportHub(false));
    store.dispatch(updateShowLogoutConfirmation(false));

    expect(store.getState().roomSettings).toMatchObject({
      isShowRoomSettingsModal: false,
      isShowKeyboardShortcuts: false,
      isShowExportHub: false,
      isShowLogoutConfirmation: false,
    });
  });
});

describe('bottom icons dialog flags', () => {
  it('starts closed', () => {
    const state = createTestStore().getState().bottomIconsActivity;

    expect(state.showLockSettingsModal).toBe(false);
    expect(state.showRtmpModal).toBe(false);
    expect(state.showExternalMediaPlayerModal).toBe(false);
    expect(state.showManageWaitingRoomModal).toBe(false);
    expect(state.showManageBreakoutRoomModal).toBe(false);
    expect(state.showDisplayExternalLinkModal).toBe(false);
    expect(state.showSpeechSettingsModal).toBe(false);
    expect(state.showInsightsAISettingsModal).toBe(false);
  });

  it('updates footer dialog flags', () => {
    const store = createTestStore();

    store.dispatch(updateShowLockSettingsModal(true));
    store.dispatch(updateShowRtmpModal(true));
    store.dispatch(updateShowExternalMediaPlayerModal(true));
    store.dispatch(updateShowManageWaitingRoomModal(true));
    store.dispatch(updateShowManageBreakoutRoomModal(true));
    store.dispatch(updateDisplayExternalLinkRoomModal(true));
    store.dispatch(updateDisplaySpeechSettingsModal(true));
    store.dispatch(updateDisplayInsightsAISettingsModal(true));

    expect(store.getState().bottomIconsActivity).toMatchObject({
      showLockSettingsModal: true,
      showRtmpModal: true,
      showExternalMediaPlayerModal: true,
      showManageWaitingRoomModal: true,
      showManageBreakoutRoomModal: true,
      showDisplayExternalLinkModal: true,
      showSpeechSettingsModal: true,
      showInsightsAISettingsModal: true,
    });

    store.dispatch(updateShowLockSettingsModal(false));
    store.dispatch(updateShowRtmpModal(false));
    store.dispatch(updateShowExternalMediaPlayerModal(false));
    store.dispatch(updateShowManageWaitingRoomModal(false));
    store.dispatch(updateShowManageBreakoutRoomModal(false));
    store.dispatch(updateDisplayExternalLinkRoomModal(false));
    store.dispatch(updateDisplaySpeechSettingsModal(false));
    store.dispatch(updateDisplayInsightsAISettingsModal(false));

    expect(store.getState().bottomIconsActivity).toMatchObject({
      showLockSettingsModal: false,
      showRtmpModal: false,
      showExternalMediaPlayerModal: false,
      showManageWaitingRoomModal: false,
      showManageBreakoutRoomModal: false,
      showDisplayExternalLinkModal: false,
      showSpeechSettingsModal: false,
      showInsightsAISettingsModal: false,
    });
  });
});
