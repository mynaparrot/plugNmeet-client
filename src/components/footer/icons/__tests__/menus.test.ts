// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@headlessui/react', async () => {
  const React = await import('react');
  return {
    Menu: ({ children }: { children: (state: { open: boolean }) => React.ReactNode }) =>
      children({ open: false }),
    MenuButton: ({ children, ...props }: { children?: React.ReactNode }) =>
      React.createElement('button', props, children),
    MenuItems: ({ children, id }: { children?: React.ReactNode; id?: string }) =>
      React.createElement('div', { id }, children),
  };
});
vi.mock('../../../../assets/Icons/FooterMenuIconSVG', async () => {
  const React = await import('react');
  return { FooterMenuIconSVG: () => React.createElement('span', { 'data-testid': 'menu-icon' }) };
});
vi.mock('../menus/adminMenus', () => ({ default: () => null }));
vi.mock('../menus/iconsInMenu', async () => {
  const React = await import('react');
  return { default: () => React.createElement('span', { 'data-testid': 'icons-in-menu' }) };
});

import MenusIcon from '../menus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const renderMenus = async (extraItems?: React.ReactNode) => {
  await act(async () => {
    root?.render(createElement(MenusIcon, { isAdmin: false, extraItems }));
  });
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

describe('MenusIcon', () => {
  it('renders extra items after the built-in menu items', async () => {
    await renderMenus(createElement('span', { 'data-testid': 'custom-menu-item' }));

    const menu = container.querySelector<HTMLElement>('#footer-menu');
    expect(menu).not.toBeNull();

    const builtIn = menu!.querySelector('[data-testid="icons-in-menu"]');
    const custom = menu!.querySelector('[data-testid="custom-menu-item"]');
    expect(builtIn).not.toBeNull();
    expect(custom).not.toBeNull();

    expect(
      builtIn!.compareDocumentPosition(custom!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(menu!.lastElementChild).toBe(custom);
  });

  it('keeps the built-in items when no extra items are provided', async () => {
    await renderMenus();

    const menu = container.querySelector<HTMLElement>('#footer-menu');
    expect(menu?.querySelector('[data-testid="icons-in-menu"]')).not.toBeNull();
    expect(menu?.querySelector('[data-testid="custom-menu-item"]')).toBeNull();
  });
});
