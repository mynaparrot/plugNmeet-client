// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazy } from 'react';

import type { Template } from '../sdk';

const hoisted = vi.hoisted(() => ({
  getConfigValue: vi.fn(),
}));

vi.mock('../../helpers/utils', () => ({
  getConfigValue: hoisted.getConfigValue,
}));

import {
  createTemplateRegistry,
  DEFAULT_TEMPLATE_ID,
  getTemplateCandidates,
  getTemplates,
  resolveStartupTemplateId,
  resolveRoomTemplateId,
  resolveTemplateId,
  templateRegistry,
  type TemplateRegistry,
} from '../registry';

const template = (id: string): Template => ({
  id,
  name: id,
  Room: lazy(() => Promise.resolve({ default: () => null })),
});

const registry = (...ids: string[]): TemplateRegistry =>
  createTemplateRegistry(
    Object.fromEntries(ids.map((id) => [`./${id}/index.ts`, { default: template(id) }])),
  );

beforeEach(() => {
  hoisted.getConfigValue.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createTemplateRegistry', () => {
  it('discovers templates and excludes the sdk module', () => {
    const found = createTemplateRegistry({
      './sdk/index.ts': { default: template('sdk') },
      './default/index.ts': { default: template('default') },
      './acme/index.ts': { default: template('acme') },
    });

    expect([...found.keys()]).toEqual(['default', 'acme']);
  });

  it('discovers the built-in default template without sdk', () => {
    expect(templateRegistry.get(DEFAULT_TEMPLATE_ID)?.id).toBe('default');
    expect(templateRegistry.has('sdk')).toBe(false);
  });

  it('discovers the included media-room example', () => {
    expect(templateRegistry.get('media-room')?.id).toBe('media-room');
    expect(templateRegistry.get('media-room')?.name).toBe('Media Room');
  });

  it('discovers the included stage example', () => {
    expect(templateRegistry.get('stage')?.id).toBe('stage');
    expect(templateRegistry.get('stage')?.name).toBe('Stage');
    expect(templateRegistry.get('stage')?.Landing).toBeDefined();
    expect(templateRegistry.get('stage')?.Waiting).toBeDefined();
  });

  it('throws on duplicate template ids', () => {
    expect(() =>
      createTemplateRegistry({
        './default/index.ts': { default: template('default') },
        './duplicate/index.ts': { default: template('default') },
      }),
    ).toThrow('Duplicate template id "default"');
  });
});

describe('getTemplates', () => {
  it('returns default first and keeps discovery order for the rest', () => {
    const found = registry('acme', 'default', 'stage');

    expect(getTemplates(found).map((item) => item.id)).toEqual(['default', 'acme', 'stage']);
  });
});

describe('resolveTemplateId', () => {
  it('returns the first valid candidate after trimming', () => {
    const found = registry('default', 'acme', 'configured');
    expect(resolveTemplateId(found, [' acme ', 'configured'])).toBe('acme');
  });

  it('skips empty candidates without warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const found = registry('default', 'acme');

    expect(resolveTemplateId(found, [undefined, null, '', '   ', 'acme'])).toBe('acme');
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns and skips unknown candidates', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const found = registry('default', 'acme');

    expect(resolveTemplateId(found, ['missing', 'acme'])).toBe('acme');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('Unknown template id "missing", skipping.');
  });

  it('falls back to default when no candidate is usable', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const found = registry('default');

    expect(resolveTemplateId(found, ['missing', '  '])).toBe(DEFAULT_TEMPLATE_ID);
    expect(warn).toHaveBeenCalledWith('Unknown template id "missing", skipping.');
  });
});

describe('startup template resolution', () => {
  it('uses ?template before defaultTemplate and default for non-recorders', () => {
    vi.stubGlobal('window', { location: { search: '?template=acme' } });
    hoisted.getConfigValue.mockReturnValue('configured');
    const found = registry('default', 'acme', 'configured');

    expect(resolveStartupTemplateId(found)).toBe('acme');
    expect(resolveStartupTemplateId(found, { isRecorder: false })).toBe('acme');
    expect(hoisted.getConfigValue).toHaveBeenCalledWith('defaultTemplate');
  });

  it('always returns default for a known recorder without reading template config', () => {
    vi.stubGlobal('window', { location: { search: '?template=acme' } });
    hoisted.getConfigValue.mockReturnValue('configured');
    const found = registry('default', 'acme', 'configured');

    expect(resolveStartupTemplateId(found, { isRecorder: true })).toBe(DEFAULT_TEMPLATE_ID);
    expect(hoisted.getConfigValue).not.toHaveBeenCalled();
  });
});

describe('room template resolution', () => {
  it('uses ?template before defaultTemplate and default', () => {
    vi.stubGlobal('window', { location: { search: '?template=acme' } });
    hoisted.getConfigValue.mockReturnValue('configured');
    const found = registry('default', 'acme', 'configured');

    expect(getTemplateCandidates()).toEqual(['acme', 'configured']);
    expect(resolveRoomTemplateId(found)).toBe('acme');
    expect(hoisted.getConfigValue).toHaveBeenCalledWith('defaultTemplate');
  });

  it('uses selectedTemplateId then ?template before defaultTemplate for normal rooms', () => {
    vi.stubGlobal('window', { location: { search: '?template=url-template' } });
    hoisted.getConfigValue.mockReturnValue('configured');
    const found = registry('default', 'url-template', 'configured', 'chosen');

    expect(resolveRoomTemplateId(found, { selectedTemplateId: 'chosen' })).toBe('chosen');
    expect(resolveRoomTemplateId(found)).toBe('url-template');
  });

  it('skips an unknown selectedTemplateId and uses ?template', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('window', { location: { search: '?template=acme' } });
    hoisted.getConfigValue.mockReturnValue('configured');
    const found = registry('default', 'acme', 'configured');

    expect(resolveRoomTemplateId(found, { selectedTemplateId: 'missing' })).toBe('acme');
    expect(warn).toHaveBeenCalledWith('Unknown template id "missing", skipping.');
  });

  it('uses ?template then selectedTemplateId before defaultTemplate for recorders', () => {
    vi.stubGlobal('window', { location: { search: '?template=url-template' } });
    hoisted.getConfigValue.mockReturnValue('configured');
    const found = registry('default', 'url-template', 'configured', 'chosen');

    expect(
      resolveRoomTemplateId(found, {
        selectedTemplateId: 'chosen',
        isRecorder: true,
      }),
    ).toBe('url-template');

    vi.stubGlobal('window', { location: { search: '' } });
    expect(resolveRoomTemplateId(found, { selectedTemplateId: 'chosen', isRecorder: true })).toBe(
      'chosen',
    );
    expect(resolveRoomTemplateId(found, { isRecorder: true })).toBe('configured');
  });

  it('skips an unknown ?template and uses defaultTemplate', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('window', { location: { search: '?template=missing' } });
    hoisted.getConfigValue.mockReturnValue('configured');
    const found = registry('default', 'configured');

    expect(resolveRoomTemplateId(found)).toBe('configured');
    expect(warn).toHaveBeenCalledWith('Unknown template id "missing", skipping.');
  });

  it('falls back to default when ?template and defaultTemplate are absent or unknown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('window', { location: { search: '' } });
    hoisted.getConfigValue.mockReturnValue('missing');
    const found = registry('default');

    expect(resolveRoomTemplateId(found)).toBe(DEFAULT_TEMPLATE_ID);
    expect(warn).toHaveBeenCalledWith('Unknown template id "missing", skipping.');
  });

  it('skips URL and config lookups that are empty', () => {
    vi.stubGlobal('window', { location: { search: '' } });
    hoisted.getConfigValue.mockReturnValue(undefined);

    expect(getTemplateCandidates()).toEqual([undefined, undefined]);
  });
});
