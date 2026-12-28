// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { dir: () => 'ltr', language: 'en' },
  }),
}));

vi.mock('../../../store', () => ({
  store: { getState: () => ({ session: {} }) },
  useAppDispatch: () => vi.fn(),
  useAppSelector: () => false,
}));

vi.mock('../../../store/slices/sessionSlice', () => ({
  addServerVersion: vi.fn(),
  addToken: vi.fn(),
}));

vi.mock('../../../store/slices/bottomIconsActivitySlice', () => ({
  setActiveSidePanel: vi.fn(),
}));

vi.mock('../helper', () => ({ verifyToken: vi.fn() }));

vi.mock('../../../helpers/hooks/useKeyboardShortcuts', () => ({ default: () => {} }));
vi.mock('../../../helpers/hooks/useClientCustomization', () => ({ default: () => {} }));
vi.mock('../../../helpers/hooks/useWatchWindowSize', () => ({
  default: () => ({ deviceClass: '', orientationClass: '' }),
}));
vi.mock('../../../helpers/hooks/useWatchVisibilityChange', () => ({ default: () => {} }));
vi.mock('../../../helpers/hooks/useThemeSettings', () => ({ default: () => {} }));

vi.mock('../../../helpers/utils', () => ({
  getConfigValue: (_key: string, defaultValue?: unknown) => defaultValue,
  isUserRecorder: () => false,
}));
vi.mock('../../../helpers/nats', () => ({ startNatsConn: vi.fn() }));

vi.mock('../../extra-pages/Loading', () => ({ default: () => null }));
vi.mock('../../landing', () => ({ default: () => null }));
vi.mock('../../../engine/controllers', () => ({
  default: () => null,
  RoomEntryEffects: () => null,
}));
vi.mock('../../../engine/dialogs', () => ({ default: () => null }));
vi.mock('../../../engine/templates', () => ({ default: () => null }));
vi.mock('../dummyAudio', () => ({ default: () => null }));
vi.mock('../audioNotification', () => ({ default: () => null }));
vi.mock('../audioPlayModal', () => ({ default: () => null }));
vi.mock('../../reactions', () => ({ default: () => null }));
vi.mock('../../media-elements/audios', () => ({ default: () => null }));
vi.mock('../../pip/pipProvider', () => ({
  PipProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../../pip/publicChatPip', () => ({ default: () => null }));
vi.mock('../ErrorBoundary', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

import App from '../index';
import { verifyToken } from '../helper';

const verifyTokenMock = vi.mocked(verifyToken);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const renderApp = async () => {
  await act(async () => {
    root?.render(createElement(App));
  });
};

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

beforeEach(() => {
  verifyTokenMock.mockReset();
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

describe('App core screens', () => {
  it('wraps the error screen and keeps the legacy #errorPage element', async () => {
    verifyTokenMock.mockImplementation(async (setLoading, setError) => {
      setLoading(false);
      setError({ title: 'Error title', text: 'Error text' });
    });

    await renderApp();
    await flush();

    const screen = container.querySelector<HTMLElement>('[data-pnm-screen="error"]');
    expect(screen?.className).toContain('h-full');
    expect(screen?.querySelector('#errorPage')).not.toBeNull();
    expect(screen?.textContent).toContain('Error title');
  });

  it('wraps the e2ee screen and keeps the legacy #errorPage element', async () => {
    verifyTokenMock.mockImplementation(
      async (setLoading, _setError, _setOpenConnInfo, setRoomConnectionStatus) => {
        setLoading(false);
        setRoomConnectionStatus('insert-e2ee-key');
      },
    );

    await renderApp();
    await flush();

    const screen = container.querySelector<HTMLElement>('[data-pnm-screen="e2ee"]');
    expect(screen?.className).toContain('h-full');
    expect(screen?.querySelector('#errorPage')).not.toBeNull();
    expect(screen?.querySelector('form')).not.toBeNull();
  });
});
