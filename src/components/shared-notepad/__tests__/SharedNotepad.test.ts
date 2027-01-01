// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
  dispatch: vi.fn(),
  snapshot: { fragment: null, awareness: null, generation: 0 },
  controller: {
    subscribe: () => () => {},
    getSnapshot: () => h.snapshot,
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../../../store', () => ({
  store: { getState: () => h.state.current },
  useAppDispatch: () => h.dispatch,
  useAppSelector: (selector: (state: Record<string, any>) => unknown) => selector(h.state.current),
}));
vi.mock('../../../store/slices/bottomIconsActivitySlice', () => ({
  setActiveSidePanel: (payload: string | null) => ({
    type: 'test/setActiveSidePanel',
    payload,
  }),
  updateIsSharedNotepadDocked: (payload: boolean) => ({
    type: 'test/updateIsSharedNotepadDocked',
    payload,
  }),
}));
vi.mock('../../../engine/controllers/stageCoordinator', () => ({
  setSharedNotepadActive: vi.fn(),
}));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: (payload: unknown) => ({ type: 'test/addUserNotification', payload }),
}));
vi.mock('../NotepadController', () => ({
  getNotepadController: () => h.controller,
}));
vi.mock('../NotepadEditor', async () => {
  const React = await import('react');
  const MockEditor = React.forwardRef(function MockEditor() {
    return React.createElement('div', { 'data-testid': 'notepad-editor' });
  });
  return { default: MockEditor };
});
vi.mock('../NotepadExportMenu', async () => {
  const React = await import('react');
  return { default: () => React.createElement('div', { 'data-testid': 'notepad-export' }) };
});
vi.mock('../helpers/notepadExport', () => ({
  getNotepadExportMode: () => 'none',
  canHandoffNotepadToWhiteboard: () => false,
}));
vi.mock('react-draggable', async () => {
  const React = await import('react');
  return {
    default: ({
      children,
      position,
      onStop,
    }: {
      children?: React.ReactNode;
      position?: { x: number; y: number };
      onStop?: (event: unknown, data: { x: number; y: number }) => void;
    }) =>
      React.createElement(
        'div',
        {
          'data-testid': 'draggable',
          'data-x': String(position?.x ?? 0),
          'data-y': String(position?.y ?? 0),
        },
        React.createElement('button', {
          type: 'button',
          'data-testid': 'drag-stop',
          onClick: () => onStop?.(null, { x: 120, y: 45 }),
        }),
        children,
      ),
  };
});

import SharedNotepad from '../index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface StateOptions {
  aiAgent?: boolean;
  whiteboardAllow?: boolean;
  docked?: boolean;
  sidePanel?: string | null;
}

const makeState = ({
  aiAgent = false,
  whiteboardAllow = true,
  docked = false,
  sidePanel = null,
}: StateOptions = {}) => ({
  session: {
    currentUser: {
      userId: 'me',
      name: 'Me',
      isRecorder: false,
      metadata: { isAdmin: false, isPresenter: true },
    },
    currentRoom: {
      metadata: {
        roomFeatures: {
          sharedNotePadFeatures: { isAllow: true, isActive: true, visible: false },
          whiteboardFeatures: { isAllow: whiteboardAllow },
          insightsFeatures: { aiAgentFeatures: { isAllow: aiAgent } },
        },
        defaultLockSettings: {},
      },
    },
  },
  bottomIconsActivity: {
    isActiveSharedNotePad: true,
    isSharedNotepadDocked: docked,
    activeSidePanel: sidePanel,
  },
  roomSettings: { theme: 'light' },
  aiAgent: { agent: aiAgent ? { sessionId: 'agent-session' } : null },
  participants: {
    ids: ['me'],
    entities: { me: { userId: 'me', name: 'Me', metadata: { isPresenter: true } } },
  },
});

let container: HTMLDivElement;
let root: Root | null = null;

const render = async () => {
  await act(async () => {
    root?.render(createElement(SharedNotepad));
  });
};

beforeEach(() => {
  h.state.current = makeState();
  h.dispatch.mockReset();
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

describe('SharedNotepad docking', () => {
  it('shows the mode toggle by default and keeps floating geometry across tab changes', async () => {
    await render();

    expect(container.querySelector('.notepad-mode-btn')).not.toBeNull();
    expect(container.querySelector('.notepad-wrapper.notepad-side-panel')).toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="drag-stop"]')?.click();
    });
    expect(container.querySelector('[data-testid="draggable"]')?.getAttribute('data-x')).toBe(
      '120',
    );

    h.state.current = makeState({ sidePanel: 'CHAT' });
    await render();
    expect(container.querySelector('[data-testid="draggable"]')?.getAttribute('data-x')).toBe(
      '120',
    );
  });

  it('toggles a normal room from floating into the side panel', async () => {
    await render();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('.notepad-mode-btn')?.click();
    });
    expect(h.dispatch).toHaveBeenCalledWith({
      type: 'test/updateIsSharedNotepadDocked',
      payload: true,
    });
  });

  it('keeps a normal room docked when remounted in the side panel', async () => {
    h.state.current = makeState({ docked: true, sidePanel: 'SHARED_NOTEPAD' });
    await render();

    expect(container.querySelector('.notepad-wrapper.notepad-side-panel')).not.toBeNull();
    expect(container.querySelector('.notepad-mode-btn')).not.toBeNull();
    expect(h.dispatch).not.toHaveBeenCalledWith({
      type: 'test/updateIsSharedNotepadDocked',
      payload: false,
    });
  });
});
