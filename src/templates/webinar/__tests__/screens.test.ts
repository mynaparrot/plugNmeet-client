// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

vi.mock('../../sdk', async () => {
  const React = await import('react');
  return { Logo: () => React.createElement('span', { 'data-testid': 'logo' }) };
});

import ErrorScreen from '../screens/Error';
import LoadingScreen from '../screens/Loading';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const render = async (element: React.ReactElement) => {
  await act(async () => {
    root?.render(element);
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

describe('webinar loading and error screens', () => {
  it('renders the boot/loading screen with status, brand, bars, and message', async () => {
    await render(createElement(LoadingScreen, { message: 'app.connecting' }));

    const screen = container.querySelector('.wb-screen');
    expect(screen?.className).toContain('wb-boot');
    expect(screen?.getAttribute('role')).toBe('status');
    expect(screen?.getAttribute('aria-live')).toBe('polite');
    expect(screen?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('[data-testid="logo"]')).not.toBeNull();
    expect(container.querySelectorAll('.wb-boot-bar')).toHaveLength(6);
    expect(container.querySelector('.wb-boot-track')).not.toBeNull();
    expect(container.querySelector('.wb-boot-message')?.textContent).toBe('app.connecting');
  });

  it('falls back to loading... when the message is empty', async () => {
    await render(createElement(LoadingScreen, { message: '' }));
    expect(container.querySelector('.wb-boot-message')?.textContent).toBe('loading...');
  });

  it('renders the error screen with alert semantics, icon, title, and text', async () => {
    await render(
      createElement(ErrorScreen, { title: 'Disconnected', text: 'The meeting has ended.' }),
    );

    const screen = container.querySelector('.wb-screen');
    expect(screen?.className).toContain('wb-error');
    expect(container.querySelector('[data-testid="logo"]')).not.toBeNull();
    const alert = container.querySelector('.wb-error-body');
    expect(alert?.getAttribute('role')).toBe('alert');
    expect(container.querySelector('.wb-error-glyph')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.wb-error-icon')).not.toBeNull();
    expect(container.querySelector('.wb-error-title')?.textContent).toBe('Disconnected');
    expect(container.querySelector('.wb-error-text')?.textContent).toBe('The meeting has ended.');
  });

  it('omits the error description when text is empty', async () => {
    await render(createElement(ErrorScreen, { title: 'Disconnected', text: '' }));
    expect(container.querySelector('.wb-error-text')).toBeNull();
  });
});
