// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

vi.mock('@headlessui/react', async () => {
  const React = await import('react');
  return {
    Menu: ({ children }: { children: (state: { open: boolean }) => ReactNode }) =>
      React.createElement(React.Fragment, null, children({ open: false })),
    MenuButton: ({ children, ...props }: { children?: ReactNode }) =>
      React.createElement('button', props, children),
  };
});
vi.mock('../mic-menu/items', () => ({ default: () => null }));
vi.mock('../webcam-menu/items', () => ({ default: () => null }));
vi.mock('../../../../assets/Icons/ArrowUp', async () => {
  const React = await import('react');
  return { ArrowUp: () => React.createElement('span', { 'data-glyph': 'up' }) };
});
vi.mock('../../../../assets/Icons/DropdownIconSVG', async () => {
  const React = await import('react');
  return { DropdownIconSVG: () => React.createElement('span', { 'data-glyph': 'down' }) };
});

import MicMenu from '../mic-menu';
import WebcamMenu from '../webcam-menu';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const render = async (element: ReactElement) => {
  await act(async () => {
    root?.render(element);
  });
};

const glyph = (label: string) =>
  container.querySelector(`button[aria-label="${label}"] [data-glyph]`)?.getAttribute('data-glyph');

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

describe('split device menu carets', () => {
  it('keeps the footer upward carets by default for mic and webcam', async () => {
    await render(
      createElement(MicMenu, {
        currentRoom: {} as never,
        isActiveMicrophone: true,
        isMicMuted: false,
      }),
    );
    expect(glyph('Microphone options')).toBe('up');

    await render(
      createElement(WebcamMenu, {
        currentRoom: {} as never,
        isHybrid: false,
        toggleWebcam: vi.fn(),
      }),
    );
    expect(glyph('Webcam options')).toBe('up');
  });

  it('points mic and webcam carets downward when their menus open below', async () => {
    await render(
      createElement(MicMenu, {
        currentRoom: {} as never,
        isActiveMicrophone: true,
        isMicMuted: false,
        placement: 'bottom',
      }),
    );
    expect(glyph('Microphone options')).toBe('down');

    await render(
      createElement(WebcamMenu, {
        currentRoom: {} as never,
        isHybrid: false,
        toggleWebcam: vi.fn(),
        placement: 'bottom',
      }),
    );
    expect(glyph('Webcam options')).toBe('down');
  });
});
