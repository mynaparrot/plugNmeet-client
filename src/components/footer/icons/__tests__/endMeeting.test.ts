// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
  leaveRoom: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('react-toastify', () => ({
  toast: { loading: vi.fn(), update: vi.fn(), dismiss: vi.fn() },
}));
vi.mock('@bufbuild/protobuf', () => ({
  create: (_schema: unknown, value: unknown) => value,
  fromBinary: () => ({ status: true }),
  toBinary: () => new Uint8Array(),
}));
vi.mock('plugnmeet-protocol-js', () => ({
  CommonResponseSchema: {},
  RoomEndAPIReqSchema: {},
}));
vi.mock('../../../../store', () => ({
  useAppSelector: (selector: (state: Record<string, any>) => unknown) => selector(h.state.current),
}));
vi.mock('../../../../helpers/nats', () => ({
  getNatsConn: () => ({ leaveRoom: h.leaveRoom }),
}));
vi.mock('../../../../helpers/api/plugNmeetAPI', () => ({ default: vi.fn() }));
vi.mock('../../../../helpers/ui/modal', async () => {
  const React = await import('react');
  return {
    default: ({
      show,
      title,
      children,
      renderButtons,
    }: {
      show: boolean;
      title: string;
      children?: React.ReactNode;
      renderButtons?: () => React.ReactNode;
    }) =>
      show
        ? React.createElement(
            'div',
            { 'data-testid': 'admin-modal', 'data-title': title },
            children,
            renderButtons?.(),
          )
        : null,
  };
});
vi.mock('../../../../helpers/ui/confirmationModal', async () => {
  const React = await import('react');
  return {
    default: ({
      show,
      title,
      text,
      onConfirm,
    }: {
      show: boolean;
      title: string;
      text: string;
      onConfirm: () => void;
    }) =>
      show
        ? React.createElement(
            'div',
            { 'data-testid': 'confirmation', 'data-title': title, 'data-text': text },
            React.createElement('button', { type: 'button', onClick: onConfirm }, 'confirm'),
          )
        : null,
  };
});
vi.mock('../../../../helpers/ui/radioOptions', async () => {
  const React = await import('react');
  return {
    default: ({
      options,
      checked,
      onChange,
    }: {
      options: Array<{ id: string; value: 'end' | 'leave'; label: string }>;
      checked: 'end' | 'leave';
      onChange: (value: 'end' | 'leave') => void;
    }) =>
      React.createElement(
        'div',
        { 'data-testid': 'radio-options', 'data-checked': checked },
        options.map((option) =>
          React.createElement(
            'button',
            {
              key: option.id,
              type: 'button',
              'data-option': option.value,
              onClick: () => onChange(option.value),
            },
            option.label,
          ),
        ),
      ),
  };
});
vi.mock('../../../../assets/Icons/EndMeetingIconSVG', async () => {
  const React = await import('react');
  return { EndMeetingIconSVG: () => React.createElement('span', { 'data-testid': 'end-icon' }) };
});
vi.mock('../../../../components/breakout-room/utils/breakoutRoom', () => ({
  canLeaveBreakoutRoom: (metadata?: Record<string, any>, isAdmin = false) =>
    !isAdmin &&
    !!metadata?.isBreakoutRoom &&
    metadata?.roomFeatures?.breakoutRoomFeatures?.isPerUserAiSession === true,
  getEndActionUi: (metadata?: Record<string, any>, isAdmin = false) => {
    const ai =
      !isAdmin &&
      !!metadata?.isBreakoutRoom &&
      metadata?.roomFeatures?.breakoutRoomFeatures?.isPerUserAiSession === true;
    if (ai) {
      return {
        footerLabelKey: 'header.menus.end-ai-session',
        menuLabelKey: 'header.menus.end-ai-session',
        titleKey: 'header.menus.alert.end-ai-session-title',
        textKey: 'header.menus.alert.end-ai-session',
      };
    }
    return {
      footerLabelKey: isAdmin ? 'header.menus.end' : 'header.menus.logout',
      menuLabelKey: 'header.menus.logout',
      titleKey: 'header.menus.alert.confirm',
      textKey: 'header.menus.alert.logout',
    };
  },
}));

import EndMeetingButton from '../endMeeting';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const makeState = ({
  isAdmin = false,
  isBreakoutRoom = false,
  isPerUserAiSession = false,
} = {}) => ({
  session: {
    currentUser: { metadata: { isAdmin } },
    userDeviceType: 'desktop',
    currentRoom: {
      roomId: 'room-1',
      metadata: {
        isBreakoutRoom,
        roomFeatures: {
          breakoutRoomFeatures: { isPerUserAiSession },
        },
      },
    },
  },
});

let container: HTMLDivElement;
let root: Root | null = null;

const renderButton = async () => {
  await act(async () => {
    root?.render(createElement(EndMeetingButton));
  });
};

beforeEach(() => {
  h.state.current = makeState();
  h.leaveRoom.mockReset();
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

describe('EndMeetingButton', () => {
  it('keeps the default icon-only control and opens the existing leave confirmation', async () => {
    await renderButton();

    const button = container.querySelector<HTMLButtonElement>('button');
    expect(button?.getAttribute('aria-label')).toBe('header.menus.logout');
    expect(button?.className).toContain('w-10');
    expect(button?.querySelector('.end-meeting-label')).toBeNull();

    await act(async () => {
      button?.click();
    });

    const confirmation = container.querySelector('[data-testid="confirmation"]');
    expect(confirmation?.getAttribute('data-title')).toBe('header.menus.alert.confirm');
    expect(confirmation?.getAttribute('data-text')).toBe('header.menus.alert.logout');
  });

  it('keeps AI-session learner wording, admin end/leave choice, and breakout hiding', async () => {
    h.state.current = makeState({ isBreakoutRoom: true, isPerUserAiSession: true });
    await renderButton();
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe(
      'header.menus.end-ai-session',
    );
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button')?.click();
    });
    expect(
      container.querySelector('[data-testid="confirmation"]')?.getAttribute('data-title'),
    ).toBe('header.menus.alert.end-ai-session-title');

    h.state.current = makeState({ isAdmin: true });
    await act(async () => {
      root?.unmount();
    });
    root = createRoot(container);
    await renderButton();
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe('header.menus.end');
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button')?.click();
    });
    const adminModal = container.querySelector('[data-testid="admin-modal"]');
    expect(adminModal?.getAttribute('data-title')).toBe('header.menus.alert.leave-or-end-title');
    expect(adminModal?.querySelector('[data-option="end"]')?.textContent).toBe(
      'header.menus.alert.end-for-everyone',
    );
    expect(adminModal?.querySelector('[data-option="leave"]')?.textContent).toBe(
      'header.menus.logout',
    );

    h.state.current = makeState({ isBreakoutRoom: true, isPerUserAiSession: false });
    await act(async () => {
      root?.unmount();
    });
    root = createRoot(container);
    await renderButton();
    expect(container.querySelector('button')).toBeNull();
  });
});
