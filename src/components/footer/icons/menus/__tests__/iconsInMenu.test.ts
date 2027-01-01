// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
  dispatch: vi.fn(),
  screenshare: {
    isScreenShareAllowed: true,
    isMobileOrTablet: false,
    hybrid: false,
    isActiveShare: false,
    isLocked: false,
    toggleScreenShare: vi.fn(),
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@headlessui/react', async () => {
  const React = await import('react');
  return {
    MenuItem: ({ children }: { children?: React.ReactNode }) =>
      React.createElement('div', {}, children),
  };
});
vi.mock('../../../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, any>) => unknown) => selector(h.state.current),
  useAppDispatch: () => h.dispatch,
  store: { getState: () => h.state.current, dispatch: h.dispatch },
}));
vi.mock('../../../../../store/slices/bottomIconsActivitySlice', () => ({
  setActiveSidePanel: (panel: string) => ({ type: 'test/setActiveSidePanel', payload: panel }),
  updateDisplaySpeechSettingOptionsModal: (value: boolean) => ({
    type: 'test/speechSettings',
    payload: value,
  }),
  updateIsActiveInsightsAiTextChat: (value: boolean) => ({
    type: 'test/aiTextChat',
    payload: value,
  }),
  updateIsActiveSharedNotePad: (value: boolean) => ({
    type: 'test/sharedNotepad',
    payload: value,
  }),
}));
vi.mock('../../../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: (payload: unknown) => ({ type: 'test/addUserNotification', payload }),
}));
vi.mock('../../../../../store/services/breakoutRoomApi', () => ({
  useGetBreakoutRoomsQuery: () => ({ data: { rooms: [] } }),
}));
vi.mock('../../../../../engine/controllers/stageCoordinator', () => ({
  setSharedNotepadActive: vi.fn(),
  setWhiteboardActive: vi.fn(),
}));
vi.mock('../../../../../helpers/aiAgentSession', () => ({
  getSharedNotepadPlacement: () => 'floating',
  isWorkspaceControlledByAIAgent: () => false,
  resolveSharedNotepadToggle: () => 'activate-local',
}));
vi.mock('../../../../insights-ai/featureGate', () => ({
  selectIsInsightsAiTextChatEnabled: () => false,
}));
vi.mock('../../../../breakout-room/utils/breakoutRoom', () => ({
  canAccessBreakoutRooms: () => false,
  isAgenticSessionsMode: () => false,
}));
vi.mock('../../hooks/useScreenshare', () => ({
  default: () => h.screenshare,
}));

import IconsInMenu from '../iconsInMenu';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root | null = null;

const makeState = () => ({
  session: {
    currentRoom: {
      metadata: {
        roomFeatures: {
          whiteboardFeatures: { isAllow: true },
          sharedNotePadFeatures: { isAllow: true, isActive: true, visible: false },
          pollsFeatures: { isAllow: true, isActive: true },
          breakoutRoomFeatures: { isAllow: true, isActive: true },
        },
      },
    },
    currentUser: { metadata: { isAdmin: false, isPresenter: false } },
  },
  bottomIconsActivity: {
    isActiveWhiteboard: false,
    isActiveSharedNotePad: false,
    activeSidePanel: null,
    isActiveInsightsAiTextChat: false,
    showSpeechSettingOptionsModal: false,
  },
});

const Menu = IconsInMenu as ComponentType<{ exposeSecondaryTools?: boolean }>;

const renderMenu = async (exposeSecondaryTools?: boolean) => {
  await act(async () => {
    root?.render(createElement(Menu, { exposeSecondaryTools }));
  });
};

const menuItem = (label: string) =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
    (button) => button.textContent === label,
  );

beforeEach(() => {
  h.dispatch.mockClear();
  h.screenshare.toggleScreenShare.mockClear();
  h.state.current = makeState();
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

describe('IconsInMenu', () => {
  it('keeps compact-only share and polls rows for the default menu', async () => {
    await renderMenu();

    expect(menuItem('footer.icons.show-whiteboard')?.className).toContain('md:hidden');
    expect(menuItem('footer.icons.start-screen-sharing')?.className).toContain('md:hidden');
    expect(menuItem('footer.icons.show-polls-panel')?.className).toContain('md:hidden');
    expect(menuItem('footer.icons.show-shared-notepad')?.className).toContain('md:hidden');
  });

  it('keeps whiteboard in grouped More without duplicating direct share or polls', async () => {
    await renderMenu(true);

    expect(menuItem('footer.icons.show-whiteboard')?.className).toContain('md:hidden');
    expect(menuItem('footer.icons.start-screen-sharing')).toBeUndefined();
    expect(menuItem('footer.icons.show-polls-panel')).toBeUndefined();
    expect(menuItem('footer.icons.hide-polls-panel')).toBeUndefined();
    expect(menuItem('footer.icons.show-shared-notepad')).toBeUndefined();
    expect(menuItem('footer.icons.hide-shared-notepad')).toBeUndefined();
  });
});
