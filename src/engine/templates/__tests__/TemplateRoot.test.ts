// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, lazy } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

type TemplateFeaturesState = {
  templateId?: string;
  revision?: string;
  disableRuntimeChange?: boolean;
  lockForUsers?: boolean;
};

const templateState = vi.hoisted(() => {
  let state = {
    roomSettings: {
      selectedTemplateId: null as string | null,
    },
    session: {
      currentRoom: {
        metadata: {
          roomFeatures: {
            templateFeatures: undefined as TemplateFeaturesState | undefined,
          },
        },
      },
    },
  };
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  return {
    getState: () => state,
    setSelectedTemplateId: (templateId: string | null) => {
      state = {
        ...state,
        roomSettings: {
          selectedTemplateId: templateId,
        },
      };
      notify();
    },
    setTemplateFeatures: (templateFeatures?: TemplateFeaturesState) => {
      state = {
        ...state,
        session: {
          currentRoom: {
            metadata: {
              roomFeatures: { templateFeatures },
            },
          },
        },
      };
      notify();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
});

vi.mock('../../../helpers/utils', () => ({
  getConfigValue: vi.fn(() => undefined),
}));
vi.mock('../../../store', async () => {
  const React = await import('react');
  return {
    useAppSelector: (selector: (state: ReturnType<typeof templateState.getState>) => unknown) =>
      React.useSyncExternalStore(templateState.subscribe, () => selector(templateState.getState())),
  };
});

import { TemplateRoot } from '../index';
import type { TemplateRootProps } from '../index';
import { DEFAULT_TEMPLATE_ID, templateRegistry } from '../../../templates/registry';
import type { Template } from '../../../templates/sdk';
import { useTemplate } from '../../../templates/sdk/useTemplate';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const originalDefaultTemplate = templateRegistry.get(DEFAULT_TEMPLATE_ID);
const defaultRoomState = { fails: false };

const DefaultRoom = () => {
  const templateId = useTemplate();
  if (defaultRoomState.fails) {
    throw new Error('default room failed');
  }
  return createElement(
    'div',
    { 'data-testid': 'default-room', 'data-template-id': templateId },
    'default-room',
  );
};

const hookComponent = (testId: string) =>
  lazy(() =>
    Promise.resolve({
      default: function TemplateIdView() {
        const templateId = useTemplate();
        return createElement('div', { 'data-testid': testId }, templateId);
      },
    }),
  );

const screenComponent = (testId: string) =>
  lazy(() =>
    Promise.resolve({
      default: () => createElement('div', { 'data-testid': testId }, testId),
    }),
  );

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const roomModule = (id: string): { default: ComponentType } => ({
  default: () => createElement('div', { 'data-testid': `${id}-room` }, `${id}-room`),
});

let container: HTMLDivElement;
let root: Root | null = null;
let addedTemplateIds: string[] = [];

const registerTemplate = (
  id: string,
  roomPromise: Promise<{ default: ComponentType }> = Promise.resolve(roomModule(id)),
  extra: Partial<Template> = {},
): Template => {
  const template: Template = {
    id,
    name: id,
    Room: lazy(() => roomPromise),
    ...extra,
  };
  templateRegistry.set(id, template);
  addedTemplateIds.push(id);
  return template;
};

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const renderRoot = async (props: TemplateRootProps = {}) => {
  await act(async () => {
    root?.render(createElement(TemplateRoot, props));
  });
};

const renderTemplate = async (templateId?: string) => {
  await renderRoot(templateId === undefined ? {} : { templateId });
};

const selectTemplate = async (templateId: string | null) => {
  await act(async () => {
    templateState.setSelectedTemplateId(templateId);
  });
};

const setTemplateFeatures = async (templateFeatures?: TemplateFeaturesState) => {
  await act(async () => {
    templateState.setTemplateFeatures(templateFeatures);
  });
};

const unmountRoot = async () => {
  await act(async () => {
    root?.unmount();
  });
  root = null;
};

const roomWrapper = () => container.querySelector<HTMLElement>('[data-pnm-screen="room"]');

beforeEach(() => {
  defaultRoomState.fails = false;
  templateState.setSelectedTemplateId(null);
  templateState.setTemplateFeatures(undefined);
  templateRegistry.set(DEFAULT_TEMPLATE_ID, {
    id: DEFAULT_TEMPLATE_ID,
    name: 'Default',
    Room: lazy(() => Promise.resolve({ default: DefaultRoom })),
  });
  addedTemplateIds = [];
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  window.history.replaceState({}, '', '/');
  delete document.documentElement.dataset.template;
});

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  root = null;
  container.remove();
  for (const id of addedTemplateIds) {
    templateRegistry.delete(id);
  }
  if (originalDefaultTemplate) {
    templateRegistry.set(DEFAULT_TEMPLATE_ID, originalDefaultTemplate);
  }
  window.history.replaceState({}, '', '/');
  delete document.documentElement.dataset.template;
  vi.restoreAllMocks();
});

describe('TemplateRoot', () => {
  it('resolves the room template by default, mounts it, and cleans up attributes on unmount', async () => {
    window.history.replaceState({}, '', '/?template=acme');
    registerTemplate('acme');

    await renderTemplate();
    await flush();

    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();
    expect(roomWrapper()?.getAttribute('data-template')).toBe('acme');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('acme');

    await unmountRoot();

    expect(document.documentElement.dataset.template).toBeUndefined();
    expect(roomWrapper()).toBeNull();
  });

  it('reactively switches the room template from selectedTemplateId', async () => {
    registerTemplate('acme');
    registerTemplate('bravo');

    await renderTemplate();
    await flush();
    expect(container.querySelector('[data-testid="default-room"]')).not.toBeNull();

    await selectTemplate('acme');
    await flush();
    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-room"]')).toBeNull();

    await selectTemplate('bravo');
    await flush();
    expect(container.querySelector('[data-testid="bravo-room"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-room"]')).toBeNull();
  });

  it('does not switch the room template from TemplateFeatures alone', async () => {
    registerTemplate('acme');

    await renderTemplate();
    await flush();
    expect(container.querySelector('[data-testid="default-room"]')).not.toBeNull();

    await setTemplateFeatures({ templateId: 'acme', revision: '10' });
    await flush();
    expect(container.querySelector('[data-testid="default-room"]')).not.toBeNull();
  });

  it('keeps an explicit templateId ahead of selected selection', async () => {
    registerTemplate('acme');
    registerTemplate('bravo');
    await selectTemplate('acme');

    await renderTemplate('bravo');
    await flush();

    expect(container.querySelector('[data-testid="bravo-room"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-room"]')).toBeNull();
  });

  it('keeps ?template ahead of the selection for recorder rooms', async () => {
    window.history.replaceState({}, '', '/?template=acme');
    registerTemplate('acme');
    registerTemplate('bravo');
    await selectTemplate('bravo');

    await renderRoot({ screen: 'room', isRecorder: true });
    await flush();
    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="bravo-room"]')).toBeNull();
  });

  it('carries the runtime selection from the room to loading and error screens', async () => {
    registerTemplate('acme', Promise.resolve(roomModule('acme')), {
      Loading: screenComponent('acme-loading'),
      Error: screenComponent('acme-error'),
    });

    await renderRoot();
    await flush();
    expect(container.querySelector('[data-testid="default-room"]')).not.toBeNull();

    await selectTemplate('acme');
    await flush();
    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();

    await renderRoot({ screen: 'loading', screenProps: { message: 'Reconnecting' } });
    await flush();
    expect(container.querySelector('[data-testid="acme-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-room"]')).toBeNull();
    expect(
      container.querySelector('[data-pnm-screen="loading"]')?.getAttribute('data-template'),
    ).toBe('acme');
    expect(document.documentElement.dataset.template).toBe('acme');

    await renderRoot({
      screen: 'error',
      screenProps: { title: 'Room ended', text: 'The room has ended' },
    });
    await flush();
    expect(container.querySelector('[data-testid="acme-error"]')).not.toBeNull();
    expect(document.documentElement.dataset.template).toBe('acme');
  });

  it('returns non-room screens to the default resolution once the selection is cleared', async () => {
    templateRegistry.set(DEFAULT_TEMPLATE_ID, {
      id: DEFAULT_TEMPLATE_ID,
      name: 'Default',
      Room: lazy(() => Promise.resolve({ default: DefaultRoom })),
      Loading: screenComponent('default-loading'),
    });
    registerTemplate('acme', Promise.resolve(roomModule('acme')), {
      Loading: screenComponent('acme-loading'),
    });
    await selectTemplate('acme');

    await renderRoot({ screen: 'loading', screenProps: { message: 'Loading' } });
    await flush();
    expect(container.querySelector('[data-testid="acme-loading"]')).not.toBeNull();

    await selectTemplate(null);
    await flush();
    expect(container.querySelector('[data-testid="default-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-loading"]')).toBeNull();
  });

  it('keeps an explicit templateId ahead of the selection on non-room screens', async () => {
    registerTemplate('acme', Promise.resolve(roomModule('acme')), {
      Loading: screenComponent('acme-loading'),
    });
    registerTemplate('bravo', Promise.resolve(roomModule('bravo')), {
      Loading: screenComponent('bravo-loading'),
    });
    await selectTemplate('acme');

    await renderRoot({
      screen: 'loading',
      templateId: 'bravo',
      screenProps: { message: 'Loading' },
    });
    await flush();

    expect(container.querySelector('[data-testid="bravo-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-loading"]')).toBeNull();
  });

  it('keeps default screens for a recorder even when a template is selected', async () => {
    templateRegistry.set(DEFAULT_TEMPLATE_ID, {
      id: DEFAULT_TEMPLATE_ID,
      name: 'Default',
      Room: lazy(() => Promise.resolve({ default: DefaultRoom })),
      Loading: screenComponent('default-loading'),
    });
    registerTemplate('acme', Promise.resolve(roomModule('acme')), {
      Loading: screenComponent('acme-loading'),
    });
    await selectTemplate('acme');

    await renderRoot({ screen: 'loading', isRecorder: true, screenProps: { message: 'Joining' } });
    await flush();

    expect(container.querySelector('[data-testid="default-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-loading"]')).toBeNull();
  });

  it('exposes the committed template id through useTemplate', async () => {
    registerTemplate('acme', Promise.resolve(roomModule('acme')), {
      Room: hookComponent('acme-hook-room'),
    });

    await renderTemplate('acme');
    await flush();

    expect(container.querySelector('[data-testid="acme-hook-room"]')?.textContent).toBe('acme');
  });

  it('exposes default through useTemplate after fallback from a missing screen', async () => {
    window.history.replaceState({}, '', '/?template=acme');
    templateRegistry.set(DEFAULT_TEMPLATE_ID, {
      id: DEFAULT_TEMPLATE_ID,
      name: 'Default',
      Room: lazy(() => Promise.resolve({ default: DefaultRoom })),
      Loading: hookComponent('default-hook-loading'),
    });
    registerTemplate('acme');

    await renderRoot({ screen: 'loading', screenProps: { message: 'Loading' } });
    await flush();

    expect(container.querySelector('[data-testid="default-hook-loading"]')?.textContent).toBe(
      'default',
    );
  });

  it('does not mark ready until a delayed lazy room mounts', async () => {
    const room = deferred<{ default: ComponentType }>();
    registerTemplate('acme', room.promise);

    await renderTemplate('acme');

    expect(roomWrapper()?.getAttribute('data-template')).toBe('acme');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBeNull();
    const loading = roomWrapper()?.querySelector('[role="status"]');
    expect(loading?.getAttribute('aria-busy')).toBe('true');
    expect(loading?.textContent).toContain('loading...');
    expect(container.querySelector('[data-testid="acme-room"]')).toBeNull();

    await act(async () => {
      room.resolve(roomModule('acme'));
      await room.promise;
    });
    await flush();

    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();
    expect(roomWrapper()?.querySelector('[role="status"]')).toBeNull();
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('acme');
  });

  it('keeps the committed template and data-template until a lazy target commits', async () => {
    registerTemplate('acme');
    const bravoRoom = deferred<{ default: ComponentType }>();
    registerTemplate('bravo', bravoRoom.promise);

    await renderTemplate('acme');
    await flush();

    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();
    expect(roomWrapper()?.getAttribute('data-template')).toBe('acme');
    expect(document.documentElement.dataset.template).toBe('acme');

    await renderTemplate('bravo');

    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="bravo-room"]')).toBeNull();
    expect(roomWrapper()?.getAttribute('data-template')).toBe('acme');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('acme');

    await act(async () => {
      bravoRoom.resolve(roomModule('bravo'));
      await bravoRoom.promise;
    });
    await flush();

    expect(container.querySelector('[data-testid="bravo-room"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-room"]')).toBeNull();
    expect(roomWrapper()?.getAttribute('data-template')).toBe('bravo');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('bravo');
  });

  it('falls back to default when a non-default lazy import fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const brokenRoom = deferred<{ default: ComponentType }>();
    registerTemplate('broken', brokenRoom.promise);

    await renderTemplate('broken');

    expect(roomWrapper()?.getAttribute('data-template')).toBe('broken');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBeNull();
    expect(container.querySelector('[data-testid="default-room"]')).toBeNull();

    await act(async () => {
      brokenRoom.reject(new Error('chunk failed'));
      await brokenRoom.promise.catch(() => {});
    });
    await flush();

    expect(container.querySelector('[data-testid="default-room"]')).not.toBeNull();
    expect(
      container.querySelector('[data-testid="default-room"]')?.getAttribute('data-template-id'),
    ).toBe('default');
    expect(roomWrapper()?.getAttribute('data-template')).toBe('default');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('default');
    expect(consoleError.mock.calls.some(([label]) => label === '[template-error-boundary]')).toBe(
      true,
    );
  });

  it('renders the fatal recovery screen directly when the active default room fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    defaultRoomState.fails = true;

    await renderTemplate('default');
    await flush();

    const fatal = container.querySelector<HTMLElement>('#errorPage');
    expect(fatal?.getAttribute('data-pnm-screen')).toBe('error');
    expect(fatal?.textContent).toContain('Reload');
    expect(fatal?.textContent).toContain('Leave');
    expect(roomWrapper()).toBeNull();
    expect(document.documentElement.dataset.template).toBeUndefined();
    expect(consoleError.mock.calls.some(([label]) => label === '[fatal-error-boundary]')).toBe(
      true,
    );
    expect(consoleError.mock.calls.some(([label]) => label === '[template-error-boundary]')).toBe(
      false,
    );
  });

  it('renders the fatal recovery screen when the default fallback room fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    defaultRoomState.fails = true;
    const brokenRoom = deferred<{ default: ComponentType }>();
    registerTemplate('broken', brokenRoom.promise);

    await renderTemplate('broken');

    await act(async () => {
      brokenRoom.reject(new Error('non-default failed'));
      await brokenRoom.promise.catch(() => {});
    });
    await flush();

    const fatal = container.querySelector<HTMLElement>('#errorPage');
    expect(fatal?.getAttribute('data-pnm-screen')).toBe('error');
    expect(roomWrapper()).toBeNull();
    expect(document.documentElement.dataset.template).toBeUndefined();
    expect(consoleError.mock.calls.some(([label]) => label === '[template-error-boundary]')).toBe(
      true,
    );
    expect(consoleError.mock.calls.some(([label]) => label === '[fatal-error-boundary]')).toBe(
      true,
    );
  });
});
