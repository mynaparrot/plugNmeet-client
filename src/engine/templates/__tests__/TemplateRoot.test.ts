// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, lazy } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const templateState = vi.hoisted(() => {
  let state = { roomSettings: { userSelectedTemplateId: null as string | null } };
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    setUserSelectedTemplateId: (templateId: string | null) => {
      state = { roomSettings: { userSelectedTemplateId: templateId } };
      listeners.forEach((listener) => listener());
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
    useAppSelector: (
      selector: (state: { roomSettings: { userSelectedTemplateId: string | null } }) => unknown,
    ) =>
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
const defaultLayoutState = { fails: false };

const DefaultLayout = () => {
  const templateId = useTemplate();
  if (defaultLayoutState.fails) {
    throw new Error('default layout failed');
  }
  return createElement(
    'div',
    { 'data-testid': 'default-layout', 'data-template-id': templateId },
    'default-layout',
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

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const layoutModule = (id: string): { default: ComponentType } => ({
  default: () => createElement('div', { 'data-testid': `${id}-layout` }, `${id}-layout`),
});

let container: HTMLDivElement;
let root: Root | null = null;
let addedTemplateIds: string[] = [];

const registerTemplate = (
  id: string,
  layoutPromise: Promise<{ default: ComponentType }> = Promise.resolve(layoutModule(id)),
  extra: Partial<Template> = {},
): Template => {
  const template: Template = {
    id,
    name: id,
    Layout: lazy(() => layoutPromise),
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
    templateState.setUserSelectedTemplateId(templateId);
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
  defaultLayoutState.fails = false;
  templateState.setUserSelectedTemplateId(null);
  templateRegistry.set(DEFAULT_TEMPLATE_ID, {
    id: DEFAULT_TEMPLATE_ID,
    name: 'Default',
    Layout: lazy(() => Promise.resolve({ default: DefaultLayout })),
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
    window.history.replaceState({}, '', '/?layout=acme');
    registerTemplate('acme');

    await renderTemplate();
    await flush();

    expect(container.querySelector('[data-testid="acme-layout"]')).not.toBeNull();
    expect(roomWrapper()?.getAttribute('data-template')).toBe('acme');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('acme');

    await unmountRoot();

    expect(document.documentElement.dataset.template).toBeUndefined();
    expect(roomWrapper()).toBeNull();
  });

  it('reactively switches the room template from userSelectedTemplateId', async () => {
    registerTemplate('acme');
    registerTemplate('bravo');

    await renderTemplate();
    await flush();
    expect(container.querySelector('[data-testid="default-layout"]')).not.toBeNull();

    await selectTemplate('acme');
    await flush();
    expect(container.querySelector('[data-testid="acme-layout"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-layout"]')).toBeNull();

    await selectTemplate('bravo');
    await flush();
    expect(container.querySelector('[data-testid="bravo-layout"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-layout"]')).toBeNull();
  });

  it('keeps an explicit templateId ahead of user selection', async () => {
    registerTemplate('acme');
    registerTemplate('bravo');
    await selectTemplate('acme');

    await renderTemplate('bravo');
    await flush();

    expect(container.querySelector('[data-testid="bravo-layout"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-layout"]')).toBeNull();
  });

  it('ignores user selection for recorder rooms and non-room screens', async () => {
    window.history.replaceState({}, '', '/?layout=acme');
    const loadingModule = (id: string) => ({
      default: () => createElement('div', { 'data-testid': `${id}-loading` }, id),
    });
    registerTemplate('acme', Promise.resolve(layoutModule('acme')), {
      Loading: lazy(() => Promise.resolve(loadingModule('acme'))),
    });
    registerTemplate('bravo', Promise.resolve(layoutModule('bravo')), {
      Loading: lazy(() => Promise.resolve(loadingModule('bravo'))),
    });
    await selectTemplate('bravo');

    await renderRoot({ screen: 'loading', screenProps: { message: 'Loading' } });
    await flush();
    expect(container.querySelector('[data-testid="acme-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="bravo-loading"]')).toBeNull();

    await unmountRoot();
    root = createRoot(container);
    await renderRoot({ screen: 'room', isRecorder: true });
    await flush();
    expect(container.querySelector('[data-testid="acme-layout"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="bravo-layout"]')).toBeNull();
  });

  it('exposes the committed template id through useTemplate', async () => {
    registerTemplate('acme', Promise.resolve(layoutModule('acme')), {
      Layout: hookComponent('acme-hook-layout'),
    });

    await renderTemplate('acme');
    await flush();

    expect(container.querySelector('[data-testid="acme-hook-layout"]')?.textContent).toBe('acme');
  });

  it('exposes default through useTemplate after fallback from a missing screen', async () => {
    window.history.replaceState({}, '', '/?layout=acme');
    templateRegistry.set(DEFAULT_TEMPLATE_ID, {
      id: DEFAULT_TEMPLATE_ID,
      name: 'Default',
      Layout: lazy(() => Promise.resolve({ default: DefaultLayout })),
      Loading: hookComponent('default-hook-loading'),
    });
    registerTemplate('acme');

    await renderRoot({ screen: 'loading', screenProps: { message: 'Loading' } });
    await flush();

    expect(container.querySelector('[data-testid="default-hook-loading"]')?.textContent).toBe(
      'default',
    );
  });

  it('does not mark ready until a delayed lazy layout mounts', async () => {
    const layout = deferred<{ default: ComponentType }>();
    registerTemplate('acme', layout.promise);

    await renderTemplate('acme');

    expect(roomWrapper()?.getAttribute('data-template')).toBe('acme');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBeNull();
    const loading = roomWrapper()?.querySelector('[role="status"]');
    expect(loading?.getAttribute('aria-busy')).toBe('true');
    expect(loading?.textContent).toContain('loading...');
    expect(container.querySelector('[data-testid="acme-layout"]')).toBeNull();

    await act(async () => {
      layout.resolve(layoutModule('acme'));
      await layout.promise;
    });
    await flush();

    expect(container.querySelector('[data-testid="acme-layout"]')).not.toBeNull();
    expect(roomWrapper()?.querySelector('[role="status"]')).toBeNull();
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('acme');
  });

  it('keeps the committed template and data-template until a lazy target commits', async () => {
    registerTemplate('acme');
    const bravoLayout = deferred<{ default: ComponentType }>();
    registerTemplate('bravo', bravoLayout.promise);

    await renderTemplate('acme');
    await flush();

    expect(container.querySelector('[data-testid="acme-layout"]')).not.toBeNull();
    expect(roomWrapper()?.getAttribute('data-template')).toBe('acme');
    expect(document.documentElement.dataset.template).toBe('acme');

    await renderTemplate('bravo');

    expect(container.querySelector('[data-testid="acme-layout"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="bravo-layout"]')).toBeNull();
    expect(roomWrapper()?.getAttribute('data-template')).toBe('acme');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('acme');

    await act(async () => {
      bravoLayout.resolve(layoutModule('bravo'));
      await bravoLayout.promise;
    });
    await flush();

    expect(container.querySelector('[data-testid="bravo-layout"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-layout"]')).toBeNull();
    expect(roomWrapper()?.getAttribute('data-template')).toBe('bravo');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('bravo');
  });

  it('falls back to default when a non-default lazy import fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const brokenLayout = deferred<{ default: ComponentType }>();
    registerTemplate('broken', brokenLayout.promise);

    await renderTemplate('broken');

    expect(roomWrapper()?.getAttribute('data-template')).toBe('broken');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBeNull();
    expect(container.querySelector('[data-testid="default-layout"]')).toBeNull();

    await act(async () => {
      brokenLayout.reject(new Error('chunk failed'));
      await brokenLayout.promise.catch(() => {});
    });
    await flush();

    expect(container.querySelector('[data-testid="default-layout"]')).not.toBeNull();
    expect(
      container.querySelector('[data-testid="default-layout"]')?.getAttribute('data-template-id'),
    ).toBe('default');
    expect(roomWrapper()?.getAttribute('data-template')).toBe('default');
    expect(roomWrapper()?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('default');
    expect(consoleError.mock.calls.some(([label]) => label === '[template-error-boundary]')).toBe(
      true,
    );
  });

  it('renders the fatal recovery screen directly when the active default layout fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    defaultLayoutState.fails = true;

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

  it('renders the fatal recovery screen when the default fallback layout fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    defaultLayoutState.fails = true;
    const brokenLayout = deferred<{ default: ComponentType }>();
    registerTemplate('broken', brokenLayout.promise);

    await renderTemplate('broken');

    await act(async () => {
      brokenLayout.reject(new Error('non-default failed'));
      await brokenLayout.promise.catch(() => {});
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
