// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
  dispatch: vi.fn(),
}));

vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, any>) => unknown) => selector(h.state.current),
  useAppDispatch: () => h.dispatch,
}));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  updateShowKeyboardShortcutsModal: (value: boolean) => ({
    type: 'test/showKeyboardShortcuts',
    payload: value,
  }),
  updateShowRoomSettingsModal: (value: boolean) => ({
    type: 'test/showRoomSettings',
    payload: value,
  }),
}));
vi.mock('../../../helpers/utils', () => ({
  getConnectionQualityColor: () => '#000',
}));
vi.mock('../../breakout-room/utils/breakoutRoom', () => ({
  canLeaveBreakoutRoom: () => true,
  getEndActionUi: () => ({ menuLabelKey: 'header.menus.logout' }),
}));
vi.mock('../connectionStatus', async () => {
  const React = await import('react');
  return {
    ConnectionStatusPanel: () =>
      React.createElement('span', { 'data-testid': 'connection-status-panel' }),
  };
});
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@headlessui/react', async () => {
  const React = await import('react');
  return {
    MenuItem: ({ children }: { children?: React.ReactNode }) =>
      React.createElement('div', {}, children),
    MenuItems: ({ children }: { children?: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'header-menu-items' }, children),
  };
});
vi.mock('../../../helpers/ui/menuItemHelper', async () => {
  const React = await import('react');
  return {
    default: ({
      onClick,
      icon,
      text,
      customClass,
    }: {
      onClick: () => void;
      icon: React.ReactNode;
      text: React.ReactNode;
      customClass?: string;
    }) =>
      React.createElement(
        'button',
        {
          type: 'button',
          'data-testid': 'shared-menu-item',
          'data-custom-class': customClass ?? '',
          onClick,
        },
        React.createElement('span', { 'data-testid': 'shared-menu-item-icon' }, icon),
        React.createElement('span', null, text),
      ),
  };
});

import HeaderMenus from '../menus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const handlers = {
  onOpenAlert: vi.fn(),
  onOpenExportHub: vi.fn(),
};

const renderMenus = async (extraItems?: React.ReactNode) => {
  handlers.onOpenAlert.mockClear();
  handlers.onOpenExportHub.mockClear();
  await act(async () => {
    root?.render(
      createElement(HeaderMenus, {
        onOpenAlert: handlers.onOpenAlert,
        onOpenExportHub: handlers.onOpenExportHub,
        extraItems,
      }),
    );
  });
};

beforeEach(() => {
  h.dispatch.mockClear();
  h.state.current = {
    session: {
      currentRoom: { metadata: { isBreakoutRoom: false } },
      currentUser: { metadata: { isAdmin: false } },
      overallConnectionQuality: undefined,
    },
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

describe('HeaderMenus', () => {
  it('renders extra items before the last leave item and keeps the mobile row', async () => {
    await renderMenus(createElement('span', { 'data-testid': 'custom-menu-item' }));

    const items = container.querySelector<HTMLElement>('[data-testid="header-menu-items"]');
    expect(items).not.toBeNull();
    expect(items?.querySelector('button[aria-expanded]')).not.toBeNull();

    const custom = items!.querySelector('[data-testid="custom-menu-item"]');
    expect(custom).not.toBeNull();

    const buttons = Array.from(items!.querySelectorAll('button'));
    const leaveButton = buttons.find((button) => button.textContent === 'header.menus.logout');
    expect(leaveButton).not.toBeUndefined();
    expect(buttons[buttons.length - 1]).toBe(leaveButton);

    expect(
      custom!.compareDocumentPosition(leaveButton!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(items!.lastElementChild?.contains(leaveButton!)).toBe(true);
  });

  it('keeps the existing items when no extra items are provided', async () => {
    await renderMenus();

    const items = container.querySelector<HTMLElement>('[data-testid="header-menu-items"]');
    expect(items).not.toBeNull();
    expect(items?.querySelector('[data-testid="custom-menu-item"]')).toBeNull();
    expect(
      Array.from(items!.querySelectorAll('button')).map((button) => button.textContent),
    ).toEqual([
      'header.connection-status.title',
      'header.menus.settings',
      'header.menus.keyboard-shortcuts',
      'header.menus.logout',
    ]);

    const sharedItems = Array.from(items!.querySelectorAll('[data-testid="shared-menu-item"]'));
    expect(sharedItems.map((item) => item.textContent)).toEqual([
      'header.menus.settings',
      'header.menus.keyboard-shortcuts',
      'header.menus.logout',
    ]);
    const mobileRow = items!.querySelector('button[aria-expanded]');
    expect(mobileRow?.getAttribute('data-testid')).toBeNull();
  });

  it('renders the admin export row through the shared helper and keeps leave last', async () => {
    h.state.current.session.currentUser.metadata.isAdmin = true;
    await renderMenus(createElement('span', { 'data-testid': 'custom-menu-item' }));

    const items = container.querySelector<HTMLElement>('[data-testid="header-menu-items"]');
    expect(items).not.toBeNull();
    const sharedItems = Array.from(
      items!.querySelectorAll<HTMLElement>('[data-testid="shared-menu-item"]'),
    );
    expect(sharedItems.map((item) => item.textContent)).toEqual([
      'header.menus.settings',
      'header.menus.keyboard-shortcuts',
      'header.menus.export',
      'header.menus.logout',
    ]);
    expect(sharedItems[2].getAttribute('data-custom-class')).toBe('whitespace-nowrap');
    expect(sharedItems[0].getAttribute('data-custom-class')).toBe('');
    for (const item of sharedItems) {
      expect(item.querySelector('[data-testid="shared-menu-item-icon"] svg')).not.toBeNull();
    }

    const custom = items!.querySelector('[data-testid="custom-menu-item"]');
    const leave = sharedItems[sharedItems.length - 1];
    expect(custom).not.toBeNull();
    expect(custom!.compareDocumentPosition(leave) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(items!.lastElementChild).toBe(leave);
    expect(items!.querySelector('button[aria-expanded]')).not.toBeNull();
  });

  it('can omit the duplicate exit item while keeping settings and extra items', async () => {
    await act(async () => {
      root?.render(
        createElement(HeaderMenus, {
          onOpenAlert: handlers.onOpenAlert,
          onOpenExportHub: handlers.onOpenExportHub,
          extraItems: createElement('span', { 'data-testid': 'custom-menu-item' }),
          hideLeaveItem: true,
        }),
      );
    });

    const items = container.querySelector<HTMLElement>('[data-testid="header-menu-items"]');
    expect(items).not.toBeNull();
    expect(
      Array.from(items!.querySelectorAll('[data-testid="shared-menu-item"]')).map(
        (item) => item.textContent,
      ),
    ).toEqual(['header.menus.settings', 'header.menus.keyboard-shortcuts']);
    expect(items!.querySelector('[data-testid="custom-menu-item"]')).not.toBeNull();
    expect(items!.textContent).not.toContain('header.menus.logout');
  });

  it('preserves the standard action callbacks', async () => {
    h.state.current.session.currentUser.metadata.isAdmin = true;
    await renderMenus();

    const items = container.querySelector<HTMLElement>('[data-testid="header-menu-items"]');
    expect(items).not.toBeNull();
    const findButton = (label: string) =>
      Array.from(items!.querySelectorAll<HTMLButtonElement>('button')).find(
        (button) => button.textContent === label,
      )!;

    await act(async () => {
      findButton('header.menus.settings').click();
      findButton('header.menus.keyboard-shortcuts').click();
      findButton('header.menus.export').click();
      findButton('header.menus.logout').click();
    });

    expect(h.dispatch).toHaveBeenCalledWith({ type: 'test/showRoomSettings', payload: true });
    expect(h.dispatch).toHaveBeenCalledWith({ type: 'test/showKeyboardShortcuts', payload: true });
    expect(handlers.onOpenExportHub).toHaveBeenCalledTimes(1);
    expect(handlers.onOpenAlert).toHaveBeenCalledWith('logout');
  });
});
