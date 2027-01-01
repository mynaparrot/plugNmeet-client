// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
  dispatch: vi.fn(),
  openDialog: vi.fn(),
}));

vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, any>) => unknown) => selector(h.state.current),
  useAppDispatch: () => h.dispatch,
  store: { getState: () => h.state.current, dispatch: h.dispatch },
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@headlessui/react', async () => {
  const React = await import('react');
  return {
    Menu: ({ children }: { children: (state: { open: boolean }) => unknown }) =>
      children({ open: true }),
    MenuButton: ({ children, ...props }: { children: React.ReactNode }) =>
      React.createElement('button', props, children),
  };
});
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  updateShowExportHub: (value: boolean) => ({ type: 'test/showExportHub', payload: value }),
}));
vi.mock('../actions', () => ({
  openDialog: h.openDialog,
}));
vi.mock('../../../assets/Icons/HeaderMenuIcon', async () => {
  const React = await import('react');
  return {
    HeaderMenuIcon: () => React.createElement('span', { 'data-testid': 'header-menu-icon' }),
  };
});

vi.mock('../../../components/header/headerLogo', async () => {
  const React = await import('react');
  return { default: () => React.createElement('span', { 'data-testid': 'logo' }) };
});
vi.mock('../../../components/header/durationView', async () => {
  const React = await import('react');
  return { default: () => React.createElement('span', { 'data-testid': 'duration' }) };
});
vi.mock('../../../components/header/connectionStatus', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('span', { 'data-testid': 'connection-status' }),
  };
});
vi.mock('../../../components/countdown-timer', async () => {
  const React = await import('react');
  return { default: () => React.createElement('span', { 'data-testid': 'countdown-timer' }) };
});
vi.mock('../../../components/header/darkThemeSwitcher', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('span', { 'data-testid': 'dark-theme-switcher' }),
  };
});
vi.mock('../../../components/user-notifications', async () => {
  const React = await import('react');
  return { default: () => React.createElement('span', { 'data-testid': 'user-notifications' }) };
});
vi.mock('../../../components/header/volumeControl', async () => {
  const React = await import('react');
  return { default: () => React.createElement('span', { 'data-testid': 'volume-control' }) };
});
vi.mock('../../../components/insights-ai/ai-agent/ui/AIAgentStatusBar', async () => {
  const React = await import('react');
  return { default: () => React.createElement('span', { 'data-testid': 'ai-agent-status' }) };
});
vi.mock('../../../components/breakout-room/backToMainBtn', async () => {
  const React = await import('react');
  return { default: () => React.createElement('span', { 'data-testid': 'back-to-main' }) };
});
vi.mock('../../../components/header/mediaDegradationBanner', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('span', { 'data-testid': 'media-degradation-banner' }),
  };
});
vi.mock('../../../components/footer/icons/menus/adminMenus', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('div', { 'data-testid': 'admin-menus' }),
  };
});
vi.mock('../../../components/footer/icons/menus/iconsInMenu', async () => {
  const React = await import('react');
  return {
    default: ({ exposeSecondaryTools }: { exposeSecondaryTools?: boolean }) =>
      React.createElement('div', {
        'data-testid': 'icons-in-menu',
        'data-expose-secondary-tools': String(!!exposeSecondaryTools),
      }),
  };
});

vi.mock('../../../components/header/menus', async () => {
  const React = await import('react');
  return {
    default: ({
      onOpenAlert,
      onOpenExportHub,
      extraItems,
      hideLeaveItem,
    }: {
      onOpenAlert: (task: string) => void;
      onOpenExportHub: () => void;
      extraItems?: React.ReactNode;
      hideLeaveItem?: boolean;
    }) =>
      React.createElement(
        'div',
        {
          'data-testid': 'header-menus',
          'data-hide-leave-item': String(!!hideLeaveItem),
        },
        React.createElement('button', {
          'data-testid': 'open-logout',
          onClick: () => onOpenAlert('logout'),
        }),
        React.createElement('button', {
          'data-testid': 'open-export',
          onClick: onOpenExportHub,
        }),
        extraItems,
      ),
  };
});

import {
  AIAgentStatus,
  BackToMainButton,
  ConnectionStatus,
  CountdownTimer,
  DarkThemeSwitcher,
  Duration,
  HeaderMenu,
  Logo,
  MediaDegradationBanner,
  RoomTitle,
  UserNotifications,
  VolumeControl,
} from '../blocks/header';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const renderElement = async (element: React.ReactElement) => {
  await act(async () => {
    root?.render(element);
  });
};

beforeEach(() => {
  h.state.current = {};
  h.dispatch.mockReset();
  h.openDialog.mockReset();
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

describe('SDK header blocks', () => {
  it('delegates basic header wrappers to their existing components', async () => {
    const cases: Array<[ComponentType, string]> = [
      [Logo, 'logo'],
      [Duration, 'duration'],
      [ConnectionStatus, 'connection-status'],
      [CountdownTimer, 'countdown-timer'],
      [DarkThemeSwitcher, 'dark-theme-switcher'],
      [UserNotifications, 'user-notifications'],
      [VolumeControl, 'volume-control'],
      [AIAgentStatus, 'ai-agent-status'],
      [BackToMainButton, 'back-to-main'],
      [MediaDegradationBanner, 'media-degradation-banner'],
    ];

    for (const [Component, testId] of cases) {
      await renderElement(createElement(Component));
      expect(container.querySelector(`[data-testid="${testId}"]`)).not.toBeNull();
    }
  });

  it('renders the room title from Redux state', async () => {
    h.state.current = {
      session: { currentRoom: { metadata: { roomTitle: 'Planning Room' } } },
    };
    await renderElement(createElement(RoomTitle));
    expect(container.querySelector('h2')?.textContent).toBe('Planning Room');
    expect(container.querySelector('h2')?.className).toContain('header-title');

    h.state.current = {
      session: { currentRoom: { metadata: { roomTitle: 'Review Room' } } },
    };
    await renderElement(createElement(RoomTitle));
    expect(container.querySelector('h2')?.textContent).toBe('Review Room');

    await renderElement(createElement(RoomTitle, { className: 'custom-title' }));
    expect(container.querySelector('h2')?.className).toBe('custom-title');
  });

  it('keeps the previous room title when metadata becomes empty', async () => {
    h.state.current = {
      session: { currentRoom: { metadata: { roomTitle: 'Planning Room' } } },
    };
    await renderElement(createElement(RoomTitle));
    expect(container.querySelector('h2')?.textContent).toBe('Planning Room');

    h.state.current = {
      session: { currentRoom: { metadata: { roomTitle: '' } } },
    };
    await renderElement(createElement(RoomTitle));
    expect(container.querySelector('h2')?.textContent).toBe('Planning Room');

    h.state.current = {
      session: { currentRoom: { metadata: {} } },
    };
    await renderElement(createElement(RoomTitle));
    expect(container.querySelector('h2')?.textContent).toBe('Planning Room');
  });

  it('renders the header menu and delegates its existing dialog actions', async () => {
    await renderElement(createElement(HeaderMenu));

    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label="header.menus.menu"]',
    );
    expect(button).not.toBeNull();
    expect(button?.className).toContain('header-menu-trigger');
    expect(button?.className).toContain('bg-Gray-50');
    expect(button?.querySelector('.header-menu-label')).toBeNull();
    expect(container.querySelector('[data-testid="header-menu-icon"]')).not.toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="open-logout"]')?.click();
      container.querySelector<HTMLButtonElement>('[data-testid="open-export"]')?.click();
    });

    expect(h.openDialog).toHaveBeenCalledWith('logoutConfirmation');
    expect(h.dispatch).toHaveBeenCalledWith({ type: 'test/showExportHub', payload: true });
  });

  it('forwards extra menu items to the header menu', async () => {
    await renderElement(
      createElement(HeaderMenu, {
        extraItems: createElement('span', { 'data-testid': 'custom-menu-item' }),
      }),
    );

    expect(
      container.querySelector('[data-testid="header-menus"] [data-testid="custom-menu-item"]'),
    ).not.toBeNull();
  });

  it('does not hide header blocks for recorder state', async () => {
    h.state.current = { session: { currentUser: { isRecorder: true } } };
    await renderElement(createElement(HeaderMenu));
    expect(container.querySelector('[data-testid="header-menus"]')).not.toBeNull();
  });

  it('supports an opt-in visible menu label from the existing translation', async () => {
    await renderElement(createElement(HeaderMenu, { showLabel: true }));

    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label="header.menus.menu"]',
    );
    expect(button).not.toBeNull();
    expect(button?.querySelector('.header-menu-label')?.textContent).toBe('header.menus.menu');
    expect(
      container.querySelector('[data-testid="header-menus"]')?.getAttribute('data-hide-leave-item'),
    ).toBe('false');
  });

  it('can hide the duplicate leave item when a template shows the exit directly', async () => {
    await renderElement(createElement(HeaderMenu, { hideLeaveItem: true }));

    expect(
      container.querySelector('[data-testid="header-menus"]')?.getAttribute('data-hide-leave-item'),
    ).toBe('true');
  });
});
