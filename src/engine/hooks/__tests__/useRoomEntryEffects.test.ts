import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../store', () => ({
  store: { getState: () => ({}) },
  useAppDispatch: () => vi.fn(),
}));
vi.mock('../../../store/slices/bottomIconsActivitySlice', () => ({
  setActiveSidePanel: vi.fn(),
  updateIsEnabledExtendedVerticalCamView: vi.fn(),
}));
vi.mock('../../../helpers/nativeBridge', () => ({
  useHybridLockForwarder: vi.fn(),
}));

import {
  shouldCloseChatSidePanel,
  shouldRequestNotificationPermission,
} from '../useRoomEntryEffects';

describe('shouldCloseChatSidePanel', () => {
  it('closes CHAT only when chat is not allowed', () => {
    expect(shouldCloseChatSidePanel(false, 'CHAT')).toBe(true);
    expect(shouldCloseChatSidePanel(undefined, 'CHAT')).toBe(true);
    expect(shouldCloseChatSidePanel(true, 'CHAT')).toBe(false);
    expect(shouldCloseChatSidePanel(false, 'PARTICIPANTS')).toBe(false);
    expect(shouldCloseChatSidePanel(false, null)).toBe(false);
  });
});

describe('shouldRequestNotificationPermission', () => {
  it('asks participants while the permission is undecided or granted', () => {
    expect(shouldRequestNotificationPermission(false, true, 'default')).toBe(true);
    expect(shouldRequestNotificationPermission(false, true, 'granted')).toBe(true);
  });

  it('skips recorders, unsupported browsers and rejected permissions', () => {
    expect(shouldRequestNotificationPermission(true, true, 'default')).toBe(false);
    expect(shouldRequestNotificationPermission(false, false, 'default')).toBe(false);
    expect(shouldRequestNotificationPermission(false, true, 'denied')).toBe(false);
    expect(shouldRequestNotificationPermission(false, false, undefined)).toBe(false);
  });
});
