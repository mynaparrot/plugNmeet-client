// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

type TemplateFeaturesState = {
  templateId?: string;
  revision?: string;
  disableRuntimeChange?: boolean;
  lockForUsers?: boolean;
};

const h = vi.hoisted(() => ({
  state: {
    roomSettings: {
      theme: 'light',
      focusActiveSpeakerWebcam: false,
      allowPlayAudioNotification: false,
      selectedTemplateId: null as string | null,
    },
    session: {
      currentUser: {
        isRecorder: false,
        metadata: { isAdmin: false },
      },
      currentRoom: {
        metadata: {
          roomFeatures: {
            templateFeatures: undefined as TemplateFeaturesState | undefined,
          },
        },
      },
    },
  },
  dispatch: vi.fn(),
  switchTemplate: vi.fn(),
  updateRoomTemplate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('../../../../store', () => ({
  store: { getState: () => h.state, dispatch: h.dispatch },
  useAppDispatch: () => h.dispatch,
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
}));

vi.mock('../../../../store/slices/roomSettingsSlice', () => ({
  updateAllowPlayAudioNotification: (value: boolean) => ({
    type: 'test/updateAllowPlayAudioNotification',
    payload: value,
  }),
  updateFocusActiveSpeakerWebcam: (value: boolean) => ({
    type: 'test/updateFocusActiveSpeakerWebcam',
    payload: value,
  }),
  updateTheme: (value: string) => ({ type: 'test/updateTheme', payload: value }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { languages: ['en'], language: 'en', changeLanguage: vi.fn() },
  }),
}));

vi.mock('../../../../helpers/i18n', () => ({
  default: { t: (key: string) => key, language: 'en' },
}));

vi.mock('react-toastify', () => ({
  toast: h.toast,
}));

vi.mock('../../../../helpers/ui/settingsSwitch', () => ({
  default: () => null,
}));

vi.mock('../../../../helpers/ui/dropdown', async () => {
  const React = await import('react');
  type Option = { value: string | number; text: string };
  return {
    default: ({ id, value, options }: { id: string; value: string | number; options: Option[] }) =>
      React.createElement(
        'div',
        { 'data-testid': `dropdown-${id}`, 'data-value': String(value) },
        options.map((option) =>
          React.createElement(
            'span',
            { key: String(option.value), 'data-option': String(option.value) },
            option.text,
          ),
        ),
      ),
  };
});

vi.mock('../../../../templates/sdk', () => ({
  defineTemplate: <T>(template: T) => template,
  switchTemplate: h.switchTemplate,
  updateRoomTemplate: h.updateRoomTemplate,
}));

import ApplicationSettings from '../application';
import { DEFAULT_TEMPLATE_ID, templateRegistry } from '../../../../templates/registry';
import type { Template } from '../../../../templates/sdk';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const template = (id: string, name: string): Template => ({
  id,
  name,
  Room: lazy(() => Promise.resolve({ default: () => null })),
});

const originalRegistry = new Map(templateRegistry);

const setRegistryOrder = (...templates: Template[]) => {
  templateRegistry.clear();
  for (const item of templates) {
    templateRegistry.set(item.id, item);
  }
};

let container: HTMLDivElement;
let root: Root | null = null;

beforeEach(() => {
  h.state.roomSettings.selectedTemplateId = null;
  h.state.session.currentUser = {
    isRecorder: false,
    metadata: { isAdmin: false },
  };
  h.state.session.currentRoom.metadata.roomFeatures.templateFeatures = undefined;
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
  h.switchTemplate.mockReset();
  h.updateRoomTemplate.mockReset();
  h.toast.mockReset();
});

const renderSettings = async () => {
  await act(async () => {
    root?.render(createElement(ApplicationSettings));
  });
};

const templateOptions = () =>
  Array.from(container.querySelectorAll('[data-testid="dropdown-template"] [data-option]')).map(
    (node) => node.getAttribute('data-option'),
  );

const templateSelectedValue = () =>
  container.querySelector('[data-testid="dropdown-template"]')?.getAttribute('data-value');

describe('ApplicationSettings template ordering', () => {
  it('renders the default template first while keeping discovery order for the rest', async () => {
    setRegistryOrder(
      template('collaboration-canvas', 'Collaboration Canvas'),
      template(DEFAULT_TEMPLATE_ID, 'Default'),
      template('media-room', 'Media Room'),
    );

    await renderSettings();

    expect(templateOptions()).toEqual([DEFAULT_TEMPLATE_ID, 'collaboration-canvas', 'media-room']);
    expect(templateSelectedValue()).toBe(DEFAULT_TEMPLATE_ID);
  });

  it('resolves the selected template value from selectedTemplateId', async () => {
    h.state.roomSettings.selectedTemplateId = 'media-room';
    setRegistryOrder(
      template('collaboration-canvas', 'Collaboration Canvas'),
      template(DEFAULT_TEMPLATE_ID, 'Default'),
      template('media-room', 'Media Room'),
    );

    await renderSettings();

    expect(templateOptions()).toEqual([DEFAULT_TEMPLATE_ID, 'collaboration-canvas', 'media-room']);
    expect(templateSelectedValue()).toBe('media-room');
  });

  it('does not resolve the dropdown value from TemplateFeatures', async () => {
    h.state.session.currentRoom.metadata.roomFeatures.templateFeatures = {
      templateId: 'media-room',
      revision: '1',
    };
    setRegistryOrder(
      template('collaboration-canvas', 'Collaboration Canvas'),
      template(DEFAULT_TEMPLATE_ID, 'Default'),
      template('media-room', 'Media Room'),
    );

    await renderSettings();

    expect(templateSelectedValue()).toBe(DEFAULT_TEMPLATE_ID);
  });

  it('shows Sync beside the dropdown for admins and allows same-template sync', async () => {
    h.state.session.currentUser.metadata.isAdmin = true;
    h.state.roomSettings.selectedTemplateId = 'media-room';
    h.state.session.currentRoom.metadata.roomFeatures.templateFeatures = {
      templateId: 'media-room',
      revision: '1',
      lockForUsers: true,
    };
    h.updateRoomTemplate.mockResolvedValue({ status: true, msg: 'notifications.success' });
    setRegistryOrder(
      template('collaboration-canvas', 'Collaboration Canvas'),
      template(DEFAULT_TEMPLATE_ID, 'Default'),
      template('media-room', 'Media Room'),
    );

    await renderSettings();

    expect(templateSelectedValue()).toBe('media-room');
    const syncButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="header.room-settings.template-sync"]',
    );
    expect(syncButton?.getAttribute('title')).toBe('header.room-settings.template-sync');
    expect(syncButton?.querySelector('svg')).not.toBeNull();
    expect(syncButton?.querySelector('i.pnm-send')).toBeNull();
    expect(syncButton?.textContent).toBe('');
    expect(
      syncButton?.parentElement?.querySelector('[data-testid="dropdown-template"]'),
    ).not.toBeNull();

    await act(async () => {
      syncButton?.click();
      await Promise.resolve();
    });

    expect(h.updateRoomTemplate).toHaveBeenCalledWith('media-room');
    expect(h.toast).toHaveBeenCalledWith('header.room-settings.template-applied', {
      type: 'success',
    });
  });

  it('hides the selector for locked non-admins and hides selector and Sync when runtime changes are disabled', async () => {
    setRegistryOrder(
      template(DEFAULT_TEMPLATE_ID, 'Default'),
      template('media-room', 'Media Room'),
    );
    h.state.session.currentRoom.metadata.roomFeatures.templateFeatures = {
      templateId: 'media-room',
      revision: '1',
      lockForUsers: true,
    };

    await renderSettings();
    expect(templateOptions()).toEqual([]);
    expect(
      container.querySelector('button[aria-label="header.room-settings.template-sync"]'),
    ).toBeNull();

    h.state.session.currentUser.metadata.isAdmin = true;
    h.state.session.currentRoom.metadata.roomFeatures.templateFeatures = {
      templateId: 'media-room',
      revision: '1',
      disableRuntimeChange: true,
    };
    await renderSettings();
    expect(templateOptions()).toEqual([]);
    expect(
      container.querySelector('button[aria-label="header.room-settings.template-sync"]'),
    ).toBeNull();
  });

  it('shows the local selector but no Sync for old servers without TemplateFeatures', async () => {
    setRegistryOrder(
      template(DEFAULT_TEMPLATE_ID, 'Default'),
      template('media-room', 'Media Room'),
    );

    await renderSettings();

    expect(templateOptions()).toEqual([DEFAULT_TEMPLATE_ID, 'media-room']);
    expect(
      container.querySelector('button[aria-label="header.room-settings.template-sync"]'),
    ).toBeNull();
  });
});
