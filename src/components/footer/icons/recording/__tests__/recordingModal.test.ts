// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, lazy, type ChangeEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { CloudRecordingVariants } from 'plugnmeet-protocol-js';

const h = vi.hoisted(() => ({
  state: {
    session: {
      currentRoom: {
        metadata: {
          roomFeatures: {
            recordingFeatures: {
              isAllowCloud: true,
              isAllowLocal: false,
              recorderBotOptions: undefined as { templateId?: string } | undefined,
            },
          },
        },
      },
    },
  },
  onCloseModal: vi.fn(),
}));

vi.mock('../../../../../store', () => ({
  store: { getState: () => h.state },
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../../../../helpers/i18n', () => ({
  default: { t: (key: string) => key, language: 'en' },
}));

vi.mock('../../../../../helpers/ui/modal', async () => {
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

vi.mock('../../../../../helpers/ui/actionButton', () => ({ default: () => null }));

vi.mock('../../../../../helpers/ui/radioOptions', async () => {
  const React = await import('react');
  return {
    default: ({
      options,
      onChange,
    }: {
      options: Array<{ id: string; value: unknown; label: string }>;
      onChange: (value: unknown) => void;
    }) =>
      React.createElement(
        'div',
        null,
        options.map((option) =>
          React.createElement(
            'button',
            {
              key: option.id,
              type: 'button',
              'data-radio': option.id,
              onClick: () => onChange(option.value),
            },
            option.label,
          ),
        ),
      ),
  };
});

vi.mock('../../../../../helpers/ui/dropdown', async () => {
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

vi.mock('../../../../../helpers/ui/settingsSwitch', () => ({ default: () => null }));
vi.mock('../../../../../helpers/ui/formattedInputField', () => ({ default: () => null }));

import RecordingModal from '../recordingModal';
import { DEFAULT_TEMPLATE_ID, templateRegistry } from '../../../../../templates/registry';
import type { Template } from '../../../../../templates/sdk';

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
  h.state.session.currentRoom.metadata.roomFeatures.recordingFeatures.recorderBotOptions =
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
  h.onCloseModal.mockReset();
});

const renderModal = async () => {
  await act(async () => {
    root?.render(createElement(RecordingModal, { showModal: true, onCloseModal: h.onCloseModal }));
  });
};

const selectCloudRecording = async () => {
  const button = container.querySelector<HTMLButtonElement>('[data-radio="full-screen"]');
  await act(async () => {
    button?.click();
  });
};

const templateSelect = () =>
  container.querySelector<HTMLSelectElement>('[data-testid="dropdown-recorder-template"] select');

const submitForm = async () => {
  await act(async () => {
    container
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
};

describe('RecordingModal template options', () => {
  it('lists templates with default first, shows help text, and selects default for missing or unknown values', async () => {
    h.state.session.currentRoom.metadata.roomFeatures.recordingFeatures.recorderBotOptions = {
      templateId: 'missing',
    };
    await renderModal();
    await selectCloudRecording();

    const select = templateSelect();
    expect(Array.from(select?.options ?? []).map((option) => option.value)).toEqual([
      DEFAULT_TEMPLATE_ID,
      'stage',
      'acme',
    ]);
    expect(select?.value).toBe(DEFAULT_TEMPLATE_ID);
    expect(
      container
        .querySelector('[data-testid="dropdown-recorder-template"]')
        ?.getAttribute('data-help'),
    ).toBe('recorder-bot-options.template-help');

    await submitForm();
    expect(h.onCloseModal.mock.calls[0][1].templateId).toBe(DEFAULT_TEMPLATE_ID);
  });

  it('initializes from a known recorder template and sends the selected template', async () => {
    h.state.session.currentRoom.metadata.roomFeatures.recordingFeatures.recorderBotOptions = {
      templateId: 'stage',
    };
    await renderModal();
    await selectCloudRecording();

    expect(templateSelect()?.value).toBe('stage');
    const select = templateSelect();
    await act(async () => {
      if (select) {
        select.value = 'acme';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });

    await submitForm();
    const [selected, options] = h.onCloseModal.mock.calls[0];
    expect(selected).toEqual({
      type: 'cloud',
      variant: CloudRecordingVariants.FULL_SCREEN_CLOUD_RECORDING,
    });
    expect(options.templateId).toBe('acme');
  });
});
