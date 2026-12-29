// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, unknown> },
  dispatch: vi.fn(),
}));

vi.mock('../../../../../store', () => ({
  store: { getState: () => h.state.current },
  useAppSelector: (selector: (state: Record<string, unknown>) => unknown) =>
    selector(h.state.current),
  useAppDispatch: () => h.dispatch,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('livekit-client', () => ({
  createLocalScreenTracks: vi.fn(),
  Track: { Source: { ScreenShare: 'screen_share', ScreenShareAudio: 'screen_share_audio' } },
}));
vi.mock('../../../../../store/slices/bottomIconsActivitySlice', () => ({
  updateIsActiveScreenshare: () => ({ type: 'test/updateIsActiveScreenshare' }),
}));
vi.mock('../../../../../store/slices/sessionSlice', () => ({
  updateScreenSharing: (payload: unknown) => ({ type: 'test/updateScreenSharing', payload }),
}));
vi.mock('../../../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: () => ({ type: 'test/addUserNotification' }),
}));
vi.mock('../../../../../helpers/utils', () => ({
  getScreenShareResolution: () => ({ width: 1280, height: 720 }),
  isEffectiveMediaLocked: ({
    isAdmin,
    userLock,
    defaultLock,
  }: {
    isAdmin: boolean;
    userLock?: boolean;
    defaultLock?: boolean;
  }) => !isAdmin && !!(userLock ?? defaultLock),
}));
vi.mock('../../../../../helpers/livekit/utils', () => ({
  getMediaServerConnRoom: () => null,
}));
vi.mock('../../../../../helpers/nativeBridge', () => ({
  isHybridMode: () => false,
  publishNativeMedia: vi.fn(),
  unpublishNativeMedia: vi.fn(),
  useNativePublisherStatus: () => ({ available: true }),
}));

import useScreenshare from '../useScreenshare';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const makeState = ({
  isAdmin = false,
  userLock,
  defaultLock,
}: {
  isAdmin?: boolean;
  userLock?: boolean;
  defaultLock?: boolean;
} = {}) => ({
  session: {
    userDeviceType: 'desktop',
    currentUser: {
      metadata: {
        isAdmin,
        lockSettings: userLock === undefined ? undefined : { lockScreenSharing: userLock },
      },
    },
    currentRoom: {
      metadata: {
        roomFeatures: { allowScreenShare: true },
        defaultLockSettings:
          defaultLock === undefined ? undefined : { lockScreenSharing: defaultLock },
      },
    },
    screenSharing: { isActive: false },
  },
  bottomIconsActivity: { isActiveScreenshare: false },
});

let container: HTMLDivElement;
let root: Root | null = null;

const Probe = () => {
  const result = useScreenshare();
  return createElement('div', { 'data-testid': 'screenshare' }, String(result.isLocked));
};

beforeEach(() => {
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

const renderProbe = async () => {
  await act(async () => {
    root?.render(createElement(Probe));
  });
};

describe('useScreenshare', () => {
  it('honors the room default screen-share lock', async () => {
    h.state.current = makeState({ defaultLock: true });
    await renderProbe();
    expect(container.textContent).toBe('true');
  });

  it('prefers a user unlock over the room default', async () => {
    h.state.current = makeState({ defaultLock: true, userLock: false });
    await renderProbe();
    expect(container.textContent).toBe('false');
  });

  it('lets admins bypass the lock', async () => {
    h.state.current = makeState({ isAdmin: true, defaultLock: true, userLock: true });
    await renderProbe();
    expect(container.textContent).toBe('false');
  });
});
