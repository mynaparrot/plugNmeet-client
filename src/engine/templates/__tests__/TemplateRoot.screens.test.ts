// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, lazy } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';

const hoisted = vi.hoisted(() => ({
  getConfigValue: vi.fn(),
}));

vi.mock('../../../helpers/utils', () => ({
  getConfigValue: hoisted.getConfigValue,
}));
vi.mock('../../../store', () => ({
  useAppSelector: (selector: (state: { roomSettings: { selectedTemplateId: null } }) => unknown) =>
    selector({
      roomSettings: { selectedTemplateId: null },
    }),
}));

import { TemplateRoot } from '../index';
import type { TemplateRootProps } from '../index';
import { DEFAULT_TEMPLATE_ID, templateRegistry } from '../../../templates/registry';
import type { ErrorScreenProps, LoadingScreenProps, Template } from '../../../templates/sdk';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const originalDefaultTemplate = templateRegistry.get(DEFAULT_TEMPLATE_ID);

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const lazyComponent = <P>(component: ComponentType<P>) =>
  lazy(() => Promise.resolve({ default: component }));

const room = (id: string) =>
  lazyComponent(() => createElement('div', { 'data-testid': `${id}-room` }, `${id}-room`));

const loadingScreen = (id: string) =>
  lazyComponent(({ message }: LoadingScreenProps) =>
    createElement('div', { 'data-testid': `${id}-loading` }, message),
  );

const errorScreen = (id: string) =>
  lazyComponent(({ title, text }: ErrorScreenProps) =>
    createElement('div', { 'data-testid': `${id}-error` }, `${title}:${text}`),
  );

const plainScreen = (id: string, screen: string) =>
  lazyComponent(() =>
    createElement('div', { 'data-testid': `${id}-${screen}` }, `${id}-${screen}`),
  );

let container: HTMLDivElement;
let root: Root | null = null;
let addedTemplateIds: string[] = [];

const setDefaultTemplate = (screens: Partial<Template> = {}) => {
  templateRegistry.set(DEFAULT_TEMPLATE_ID, {
    id: DEFAULT_TEMPLATE_ID,
    name: 'Default',
    Room: room(DEFAULT_TEMPLATE_ID),
    ...screens,
  });
};

const registerTemplate = (template: Template): Template => {
  templateRegistry.set(template.id, template);
  addedTemplateIds.push(template.id);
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

const unmountRoot = async () => {
  await act(async () => {
    root?.unmount();
  });
  root = null;
};

const screenWrapper = (screen: string) =>
  container.querySelector<HTMLElement>(`[data-pnm-screen="${screen}"]`);

beforeEach(() => {
  hoisted.getConfigValue.mockReset();
  hoisted.getConfigValue.mockReturnValue(undefined);
  setDefaultTemplate();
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

describe('TemplateRoot screens', () => {
  it('falls back to the default screen when a non-default template omits it', async () => {
    const defaultLoading = deferred<{ default: ComponentType<LoadingScreenProps> }>();
    setDefaultTemplate({
      Loading: lazy(() => defaultLoading.promise),
    });
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: room('acme'),
    });
    window.history.replaceState({}, '', '/?template=acme');

    await renderRoot({ screen: 'loading', screenProps: { message: 'Preparing room' } });

    expect(screenWrapper('loading')?.getAttribute('data-template')).toBe('default');
    expect(document.documentElement.dataset.template).toBe('default');
    expect(screenWrapper('loading')?.getAttribute('data-pnm-ready')).toBeNull();
    expect(
      screenWrapper('loading')?.querySelector('[role="status"]')?.getAttribute('aria-busy'),
    ).toBe('true');
    expect(container.querySelector('[data-testid="acme-room"]')).toBeNull();
    expect(container.querySelector('[data-testid="default-room"]')).toBeNull();

    await act(async () => {
      defaultLoading.resolve({
        default: ({ message }: LoadingScreenProps) =>
          createElement('div', { 'data-testid': 'default-loading' }, message),
      });
      await defaultLoading.promise;
    });
    await flush();

    expect(container.querySelector('[data-testid="default-loading"]')?.textContent).toBe(
      'Preparing room',
    );
    expect(container.querySelector('[data-testid="acme-loading"]')).toBeNull();
    expect(container.querySelector('[data-testid="default-room"]')).toBeNull();
    expect(screenWrapper('loading')?.getAttribute('data-template')).toBe('default');
    expect(document.documentElement.dataset.template).toBe('default');
  });

  it('shows the Loading fallback for a delayed startup screen without a ready marker', async () => {
    const acmeLoading = deferred<{ default: ComponentType<LoadingScreenProps> }>();
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: room('acme'),
      Loading: lazy(() => acmeLoading.promise),
    });
    window.history.replaceState({}, '', '/?template=acme');

    await renderRoot({ screen: 'loading', screenProps: { message: 'Please wait' } });

    expect(screenWrapper('loading')?.getAttribute('data-template')).toBe('acme');
    expect(screenWrapper('loading')?.getAttribute('data-pnm-ready')).toBeNull();
    expect(
      screenWrapper('loading')?.querySelector('[role="status"]')?.getAttribute('aria-busy'),
    ).toBe('true');
    expect(container.querySelector('[data-testid="acme-loading"]')).toBeNull();
    expect(document.documentElement.dataset.template).toBe('acme');

    await act(async () => {
      acmeLoading.resolve({
        default: ({ message }: LoadingScreenProps) =>
          createElement('div', { 'data-testid': 'acme-loading' }, message),
      });
      await acmeLoading.promise;
    });
    await flush();

    expect(container.querySelector('[data-testid="acme-loading"]')?.textContent).toBe(
      'Please wait',
    );
    expect(screenWrapper('loading')?.querySelector('[role="status"]')).toBeNull();
    expect(screenWrapper('loading')?.getAttribute('data-pnm-ready')).toBeNull();
    expect(screenWrapper('loading')?.getAttribute('data-template')).toBe('acme');
    expect(document.documentElement.dataset.template).toBe('acme');
  });

  it('uses a synchronous template Loading screen as the fallback for lazy screens', async () => {
    const acmeRoom = deferred<{ default: ComponentType }>();
    const SyncLoading = ({ message }: LoadingScreenProps) =>
      createElement('div', { 'data-testid': 'acme-sync-loading' }, message);
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: lazy(() => acmeRoom.promise),
      Loading: SyncLoading,
    });
    window.history.replaceState({}, '', '/?template=acme');

    await renderRoot({ screen: 'room' });

    expect(screenWrapper('room')?.getAttribute('data-template')).toBe('acme');
    expect(screenWrapper('room')?.getAttribute('data-pnm-ready')).toBeNull();
    expect(container.querySelector('[data-testid="acme-sync-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-room"]')).toBeNull();

    await act(async () => {
      acmeRoom.resolve({
        default: () => createElement('div', { 'data-testid': 'acme-room' }),
      });
      await acmeRoom.promise;
    });
    await flush();

    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-sync-loading"]')).toBeNull();
  });

  it('falls back to the default screen when a non-default lazy screen fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const acmeLanding = deferred<{ default: ComponentType }>();
    setDefaultTemplate({
      Landing: plainScreen('default', 'landing'),
    });
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: room('acme'),
      Landing: lazy(() => acmeLanding.promise),
    });
    window.history.replaceState({}, '', '/?template=acme');

    await renderRoot({ screen: 'landing' });

    expect(screenWrapper('landing')?.getAttribute('data-template')).toBe('acme');
    expect(screenWrapper('landing')?.getAttribute('data-pnm-ready')).toBeNull();

    await act(async () => {
      acmeLanding.reject(new Error('landing chunk failed'));
      await acmeLanding.promise.catch(() => {});
    });
    await flush();

    expect(container.querySelector('[data-testid="default-landing"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-landing"]')).toBeNull();
    expect(screenWrapper('landing')?.getAttribute('data-template')).toBe('default');
    expect(screenWrapper('landing')?.getAttribute('data-pnm-ready')).toBeNull();
    expect(document.documentElement.dataset.template).toBe('default');
    expect(container.querySelector('#errorPage')).toBeNull();
    expect(consoleError.mock.calls.some(([label]) => label === '[template-error-boundary]')).toBe(
      true,
    );
    expect(consoleError.mock.calls.some(([label]) => label === '[fatal-error-boundary]')).toBe(
      false,
    );
  });

  it('renders the fatal recovery screen when a default screen fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const FailingLoading = (_props: LoadingScreenProps) => {
      throw new Error('default loading failed');
    };
    setDefaultTemplate({
      Loading: lazyComponent(FailingLoading),
    });

    await renderRoot({ screen: 'loading', screenProps: { message: 'Loading' } });
    await flush();

    const fatal = container.querySelector<HTMLElement>('#errorPage');
    expect(fatal?.getAttribute('data-pnm-screen')).toBe('error');
    expect(fatal?.textContent).toContain('Reload');
    expect(fatal?.textContent).toContain('Leave');
    expect(screenWrapper('loading')).toBeNull();
    expect(document.documentElement.dataset.template).toBeUndefined();
    expect(consoleError.mock.calls.some(([label]) => label === '[fatal-error-boundary]')).toBe(
      true,
    );
    expect(consoleError.mock.calls.some(([label]) => label === '[template-error-boundary]')).toBe(
      false,
    );
  });

  it('renders the fatal recovery screen when the default fallback screen fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const acmeLanding = deferred<{ default: ComponentType }>();
    const FailingLanding = () => {
      throw new Error('default fallback landing failed');
    };
    setDefaultTemplate({
      Landing: lazyComponent(FailingLanding),
    });
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: room('acme'),
      Landing: lazy(() => acmeLanding.promise),
    });
    window.history.replaceState({}, '', '/?template=acme');

    await renderRoot({ screen: 'landing' });
    await act(async () => {
      acmeLanding.reject(new Error('landing chunk failed'));
      await acmeLanding.promise.catch(() => {});
    });
    await flush();

    const fatal = container.querySelector<HTMLElement>('#errorPage');
    expect(fatal?.getAttribute('data-pnm-screen')).toBe('error');
    expect(fatal?.textContent).toContain('Reload');
    expect(screenWrapper('landing')).toBeNull();
    expect(document.documentElement.dataset.template).toBeUndefined();
    expect(consoleError.mock.calls.some(([label]) => label === '[template-error-boundary]')).toBe(
      true,
    );
    expect(consoleError.mock.calls.some(([label]) => label === '[fatal-error-boundary]')).toBe(
      true,
    );
  });

  it('fails safely to fatal recovery when the default template lacks the screen', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    await renderRoot({ screen: 'landing' });
    await flush();

    const fatal = container.querySelector<HTMLElement>('#errorPage');
    expect(fatal?.getAttribute('data-pnm-screen')).toBe('error');
    expect(fatal?.textContent).toContain('Reload');
    expect(screenWrapper('landing')).toBeNull();
    expect(document.documentElement.dataset.template).toBeUndefined();
    expect(consoleError.mock.calls.some(([label]) => label === '[fatal-error-boundary]')).toBe(
      true,
    );
  });

  it('forces default startup screens for a known recorder while keeping room resolution', async () => {
    window.history.replaceState({}, '', '/?template=acme');
    hoisted.getConfigValue.mockReturnValue('acme');
    setDefaultTemplate({
      Room: room('default'),
      Loading: loadingScreen('default'),
    });
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: room('acme'),
      Loading: loadingScreen('acme'),
    });

    await renderRoot({
      screen: 'loading',
      isRecorder: true,
      screenProps: { message: 'Joining' },
    });
    await flush();

    expect(container.querySelector('[data-testid="default-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-loading"]')).toBeNull();
    expect(screenWrapper('loading')?.getAttribute('data-template')).toBe('default');
    expect(document.documentElement.dataset.template).toBe('default');
    expect(hoisted.getConfigValue).not.toHaveBeenCalled();

    await unmountRoot();
    root = createRoot(container);
    await renderRoot({ screen: 'room', isRecorder: true });
    await flush();

    expect(container.querySelector('[data-testid="acme-room"]')).not.toBeNull();
    expect(screenWrapper('room')?.getAttribute('data-template')).toBe('acme');
    expect(screenWrapper('room')?.getAttribute('data-pnm-ready')).toBe('room');
    expect(document.documentElement.dataset.template).toBe('acme');
  });

  it('uses config defaultTemplate on startup screens until ?template overrides it', async () => {
    hoisted.getConfigValue.mockReturnValue('acme');
    setDefaultTemplate({ Loading: loadingScreen('default') });
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: room('acme'),
      Loading: loadingScreen('acme'),
    });
    registerTemplate({
      id: 'bravo',
      name: 'Bravo',
      Room: room('bravo'),
      Loading: loadingScreen('bravo'),
    });

    await renderRoot({ screen: 'loading', screenProps: { message: 'Connecting' } });
    await flush();

    expect(container.querySelector('[data-testid="acme-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-loading"]')).toBeNull();
    expect(hoisted.getConfigValue).toHaveBeenCalledWith('defaultTemplate');

    await unmountRoot();
    root = createRoot(container);
    window.history.replaceState({}, '', '/?template=bravo');
    await renderRoot({ screen: 'loading', screenProps: { message: 'Connecting' } });
    await flush();

    expect(container.querySelector('[data-testid="bravo-loading"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="acme-loading"]')).toBeNull();
  });

  it('owns the errorPage id and screen marker on the error and e2ee wrappers', async () => {
    setDefaultTemplate({
      Error: errorScreen('default'),
      E2EEKey: plainScreen('default', 'e2ee'),
    });

    await renderRoot({
      screen: 'error',
      screenProps: { title: 'Error title', text: 'Error text' },
    });
    await flush();

    let wrapper = container.querySelector<HTMLElement>('#errorPage');
    expect(wrapper?.getAttribute('data-pnm-screen')).toBe('error');
    expect(wrapper?.getAttribute('data-template')).toBe('default');
    expect(wrapper?.getAttribute('data-pnm-ready')).toBeNull();
    expect(wrapper?.querySelector('[data-testid="default-error"]')?.textContent).toBe(
      'Error title:Error text',
    );
    expect(document.documentElement.dataset.template).toBe('default');
    expect(container.querySelectorAll('#errorPage')).toHaveLength(1);

    await renderRoot({ screen: 'e2ee' });
    await flush();

    wrapper = container.querySelector<HTMLElement>('#errorPage');
    expect(wrapper?.getAttribute('data-pnm-screen')).toBe('e2ee');
    expect(wrapper?.getAttribute('data-template')).toBe('default');
    expect(wrapper?.getAttribute('data-pnm-ready')).toBeNull();
    expect(wrapper?.querySelector('[data-testid="default-e2ee"]')).not.toBeNull();
    expect(wrapper?.querySelector('[data-testid="default-error"]')).toBeNull();
    expect(container.querySelectorAll('#errorPage')).toHaveLength(1);
  });

  it('resets screen fallback after switching screens on the same template', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const acmeLanding = deferred<{ default: ComponentType }>();
    setDefaultTemplate({
      Landing: plainScreen('default', 'landing'),
      Waiting: plainScreen('default', 'waiting'),
    });
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: room('acme'),
      Landing: lazy(() => acmeLanding.promise),
      Waiting: plainScreen('acme', 'waiting'),
    });
    window.history.replaceState({}, '', '/?template=acme');

    await renderRoot({ screen: 'landing' });
    await act(async () => {
      acmeLanding.reject(new Error('landing failed'));
      await acmeLanding.promise.catch(() => {});
    });
    await flush();

    expect(container.querySelector('[data-testid="default-landing"]')).not.toBeNull();
    expect(screenWrapper('landing')?.getAttribute('data-template')).toBe('default');

    await renderRoot({ screen: 'waiting' });
    await flush();

    expect(container.querySelector('[data-testid="acme-waiting"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-waiting"]')).toBeNull();
    expect(screenWrapper('waiting')?.getAttribute('data-template')).toBe('acme');
    expect(document.documentElement.dataset.template).toBe('acme');
    expect(consoleError.mock.calls.some(([label]) => label === '[template-error-boundary]')).toBe(
      true,
    );
  });

  it('resets fallback after switching templates on the same screen', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const acmeLanding = deferred<{ default: ComponentType }>();
    setDefaultTemplate({
      Landing: plainScreen('default', 'landing'),
    });
    registerTemplate({
      id: 'acme',
      name: 'Acme',
      Room: room('acme'),
      Landing: lazy(() => acmeLanding.promise),
    });
    registerTemplate({
      id: 'bravo',
      name: 'Bravo',
      Room: room('bravo'),
      Landing: plainScreen('bravo', 'landing'),
    });
    window.history.replaceState({}, '', '/?template=acme');

    await renderRoot({ screen: 'landing' });
    await act(async () => {
      acmeLanding.reject(new Error('landing failed'));
      await acmeLanding.promise.catch(() => {});
    });
    await flush();

    expect(container.querySelector('[data-testid="default-landing"]')).not.toBeNull();
    expect(screenWrapper('landing')?.getAttribute('data-template')).toBe('default');

    await renderRoot({ screen: 'landing', templateId: 'bravo' });
    await flush();

    expect(container.querySelector('[data-testid="bravo-landing"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="default-landing"]')).toBeNull();
    expect(screenWrapper('landing')?.getAttribute('data-template')).toBe('bravo');
    expect(document.documentElement.dataset.template).toBe('bravo');
  });
});
