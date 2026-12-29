// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, unknown> },
}));

vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, unknown>) => unknown) =>
    selector(h.state.current),
  store: { getState: () => h.state.current, dispatch: () => undefined },
}));
vi.mock('../../../store/services/breakoutRoomApi', () => ({
  breakoutRoomApi: { endpoints: { backToMain: { initiate: () => () => ({}) } } },
}));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: () => ({ type: 'test/addUserNotification' }),
}));
vi.mock('../../../store/slices/breakoutRoomSlice', () => ({
  setReturningToMainRoom: () => ({ type: 'test/setReturningToRoom' }),
}));
vi.mock('../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));

import { useBlockState, type BlockId } from '../useBlockState';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const roomState = (allowed: boolean, active: boolean) => ({
  session: {
    currentUser: { userId: 'me', metadata: {} },
    currentRoom: {
      metadata: { roomFeatures: { chatFeatures: { isAllow: allowed } } },
    },
    screenSharing: { isActive: false },
    totalVideoSubscribers: 0,
  },
  bottomIconsActivity: { activeSidePanel: active ? 'CHAT' : null },
  participants: { ids: [], entities: {} },
  activeSpeakers: { ids: [], entities: {} },
  aiAgent: { agent: null },
});

const Probe = ({ id }: { id: BlockId }) => {
  const block = useBlockState(id);
  return createElement('div', { 'data-testid': 'block' }, `${block.allowed}:${block.active}`);
};

const LockProbe = ({ id }: { id: BlockId }) => {
  const block = useBlockState(id);
  return createElement('div', { 'data-testid': 'lock' }, String(block.isLocked));
};

let container: HTMLDivElement;
let root: Root | null = null;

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

const renderProbe = async (id: BlockId) => {
  await act(async () => {
    root?.render(createElement(Probe, { id }));
  });
};

describe('useBlockState', () => {
  it('reads the current block state and updates on re-render', async () => {
    h.state.current = roomState(true, false);
    await renderProbe('chat');
    expect(container.textContent).toBe('true:false');

    h.state.current = roomState(true, true);
    await renderProbe('chat');
    expect(container.textContent).toBe('true:true');

    h.state.current = roomState(false, true);
    await renderProbe('chat');
    expect(container.textContent).toBe('false:true');
  });

  it('returns unavailable state for an unknown block id', async () => {
    h.state.current = roomState(true, true);
    await renderProbe('unknown' as BlockId);
    expect(container.textContent).toBe('false:false');
  });

  it('exposes the optional lock state for a lockable block', async () => {
    const state = roomState(true, false) as {
      session: { currentUser: { metadata: Record<string, unknown> } };
    };
    state.session.currentUser.metadata = { lockSettings: { lockMicrophone: true } };
    h.state.current = state;
    await act(async () => {
      root?.render(createElement(LockProbe, { id: 'microphone' }));
    });
    expect(container.textContent).toBe('true');
  });
});
