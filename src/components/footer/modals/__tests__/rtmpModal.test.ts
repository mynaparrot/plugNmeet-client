// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, lazy, type ChangeEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { CommonResponseSchema, RecordingReqSchema, RecordingTasks } from 'plugnmeet-protocol-js';

const h = vi.hoisted(() => ({
  state: {
    session: {
      isActiveRtmpBroadcasting: false,
      currentRoom: {
        sid: 'room-sid',
        metadata: {
          roomFeatures: {
            externalBroadcastingFeatures: {
              recorderBotOptions: undefined as
                | {
                    templateId?: string;
                    enableAutoCloseChatPanel?: boolean;
                    durationAfterLastMessage?: number;
                  }
                | undefined,
            },
          },
        },
      },
    },
  },
  dispatch: vi.fn(),
  sendAPIRequest: vi.fn(),
}));

vi.mock('../../../../store', () => ({
  store: { getState: () => h.state },
  useAppDispatch: () => h.dispatch,
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
}));

vi.mock('../../../../store/slices/bottomIconsActivitySlice', () => ({
  updateShowRtmpModal: (value: boolean) => ({ type: 'test/updateShowRtmpModal', payload: value }),
}));

vi.mock('../../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: (payload: unknown) => ({ type: 'test/addUserNotification', payload }),
}));

vi.mock('../../../../helpers/api/plugNmeetAPI', () => ({
  default: h.sendAPIRequest,
}));

vi.mock('../../../../helpers/utils', () => ({
  getConfigValue: () => undefined,
}));

vi.mock('../../../../templates/sdk', () => ({
  defineTemplate: <T>(template: T) => template,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../../../helpers/ui/modal', async () => {
  const React = await import('react');
  return {
    default: ({
      children,
      renderButtons,
    }: {
      children: ReactNode;
      renderButtons?: () => ReactNode;
    }) => React.createElement('div', null, children, renderButtons?.()),
  };
});

vi.mock('../../../../helpers/ui/actionButton', async () => {
  const React = await import('react');
  return {
    default: ({
      onClick,
      children,
    }: {
      onClick?: (event: { preventDefault: () => void }) => void;
      children?: ReactNode;
    }) =>
      React.createElement(
        'button',
        {
          type: 'button',
          'data-start-broadcast': true,
          onClick: () => onClick?.({ preventDefault: () => {} }),
        },
        children,
      ),
  };
});

vi.mock('../../../../helpers/ui/dropdown', async () => {
  const React = await import('react');
  return {
    default: ({
      id,
      value,
      options,
      onChange,
      helpText,
    }: {
      id: string;
      value: string;
      options: Array<{ value: string; text: string }>;
      onChange: (value: string) => void;
      helpText?: string;
    }) =>
      React.createElement(
        'div',
        { 'data-testid': `dropdown-${id}`, 'data-help': helpText },
        React.createElement(
          'select',
          {
            value,
            onChange: (event: ChangeEvent<HTMLSelectElement>) => onChange(event.target.value),
          },
          options.map((option) =>
            React.createElement('option', { key: option.value, value: option.value }, option.text),
          ),
        ),
      ),
  };
});

vi.mock('../../../../helpers/ui/formattedInputField', async () => {
  const React = await import('react');
  return {
    default: ({
      id,
      value,
      onChange,
    }: {
      id: string;
      value?: string;
      onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
    }) =>
      React.createElement(
        'button',
        {
          type: 'button',
          'data-field': id,
          'data-value': value ?? '',
          onClick: () =>
            onChange?.({
              currentTarget: { value: 'stream-key' },
            } as ChangeEvent<HTMLInputElement>),
        },
        value ?? '',
      ),
  };
});

vi.mock('../../../../helpers/ui/settingsSwitch', () => ({ default: () => null }));
vi.mock('../../../../helpers/ui/confirmationModal', () => ({ default: () => null }));

import RtmpModal from '../rtmpModal';
import { DEFAULT_TEMPLATE_ID, templateRegistry } from '../../../../templates/registry';
import type { Template } from '../../../../templates/sdk';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const template = (id: string, name: string): Template => ({
  id,
  name,
  Room: lazy(() => Promise.resolve({ default: () => null })),
});

const originalRegistry = new Map(templateRegistry);

let container: HTMLDivElement;
let root: Root | null = null;

beforeEach(() => {
  h.state.session.currentRoom.metadata.roomFeatures.externalBroadcastingFeatures.recorderBotOptions =
    undefined;
  templateRegistry.clear();
  for (const item of [
    template('stage', 'Stage'),
    template(DEFAULT_TEMPLATE_ID, 'Default'),
    template('acme', 'Acme'),
  ]) {
    templateRegistry.set(item.id, item);
  }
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
  templateRegistry.clear();
  for (const [id, item] of originalRegistry) {
    templateRegistry.set(id, item);
  }
  h.dispatch.mockReset();
  h.sendAPIRequest.mockReset();
});

const renderModal = async () => {
  await act(async () => {
    root?.render(createElement(RtmpModal));
  });
};

const templateSelect = () =>
  container.querySelector<HTMLSelectElement>('[data-testid="dropdown-rtmp-template"] select');

describe('RtmpModal template options', () => {
  it('lists templates with default first, shows generic help, and falls back to default for unknown ids', async () => {
    h.state.session.currentRoom.metadata.roomFeatures.externalBroadcastingFeatures.recorderBotOptions =
      { templateId: 'missing' };
    await renderModal();

    const select = templateSelect();
    expect(Array.from(select?.options ?? []).map((option) => option.value)).toEqual([
      DEFAULT_TEMPLATE_ID,
      'stage',
      'acme',
    ]);
    expect(select?.value).toBe(DEFAULT_TEMPLATE_ID);
    expect(
      container.querySelector('[data-testid="dropdown-rtmp-template"]')?.getAttribute('data-help'),
    ).toBe('recorder-bot-options.template-help');
  });

  it('initializes from a known RTMP template and sends the selected template', async () => {
    h.state.session.currentRoom.metadata.roomFeatures.externalBroadcastingFeatures.recorderBotOptions =
      { templateId: 'stage' };
    h.sendAPIRequest.mockResolvedValue(
      toBinary(
        CommonResponseSchema,
        create(CommonResponseSchema, { status: true, msg: 'footer.notice.rtmp-starting' }),
      ),
    );
    await renderModal();

    expect(templateSelect()?.value).toBe('stage');
    await act(async () => {
      const select = templateSelect();
      if (select) {
        select.value = 'acme';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-field="stream-key"]')?.click();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-start-broadcast]')?.click();
      await Promise.resolve();
    });

    expect(h.sendAPIRequest).toHaveBeenCalledTimes(1);
    const decoded = fromBinary(RecordingReqSchema, h.sendAPIRequest.mock.calls[0][1] as Uint8Array);
    expect(decoded.task).toBe(RecordingTasks.START_RTMP);
    expect(decoded.recorderBotOptions?.templateId).toBe('acme');
  });
});
