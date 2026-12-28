// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, lazy } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

vi.mock('../../../helpers/utils', () => ({
  getConfigValue: vi.fn(() => undefined),
}));

import { TemplateRoot } from '../index';
import { DEFAULT_TEMPLATE_ID, templateRegistry } from '../../../templates/registry';
import type { Template } from '../../../templates/sdk';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const originalDefaultTemplate = templateRegistry.get(DEFAULT_TEMPLATE_ID);
const defaultLayoutState = { fails: false };

const DefaultLayout = () => {
  if (defaultLayoutState.fails) {
    throw new Error('default layout failed');
  }
  return createElement('div', { 'data-testid': 'default-layout' }, 'default-layout');
};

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
): Template => {
  const template: Template = {
    id,
    name: id,
    Layout: lazy(() => layoutPromise),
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

const renderTemplate = async (templateId?: string) => {
  await act(async () => {
    root?.render(createElement(TemplateRoot, templateId === undefined ? {} : { templateId }));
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
