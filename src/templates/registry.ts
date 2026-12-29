import { getConfigValue } from '../helpers/utils';
import type { Template } from './sdk';

export type TemplateRegistry = Map<string, Template>;

export const DEFAULT_TEMPLATE_ID = 'default';

const modules = import.meta.glob<{ default?: Template }>('./*/index.ts', { eager: true });

export function createTemplateRegistry(
  modules: Record<string, { default?: Template }>,
): TemplateRegistry {
  const registry: TemplateRegistry = new Map();

  for (const [path, module] of Object.entries(modules)) {
    if (path === './sdk/index.ts') {
      continue;
    }

    const template = module.default;
    if (!template) {
      throw new Error(`Missing default template export in ${path}`);
    }
    if (registry.has(template.id)) {
      throw new Error(`Duplicate template id "${template.id}"`);
    }
    registry.set(template.id, template);
  }

  return registry;
}

export function resolveTemplateId(
  registry: TemplateRegistry,
  candidates: Array<string | null | undefined>,
): string {
  for (const candidate of candidates) {
    const id = candidate?.trim();
    if (!id) {
      continue;
    }
    if (registry.has(id)) {
      return id;
    }
    console.warn(`Unknown template id "${id}", skipping.`);
  }

  return DEFAULT_TEMPLATE_ID;
}

function getLocationSearch(): string {
  return typeof window === 'undefined' ? '' : window.location.search;
}

export function getTemplateCandidates(search = getLocationSearch()): Array<string | undefined> {
  return [
    new URLSearchParams(search).get('template') ?? undefined,
    getConfigValue<string | undefined>('defaultTemplate'),
  ];
}

export const templateRegistry = createTemplateRegistry(modules);

export function getTemplates(registry: TemplateRegistry = templateRegistry): Template[] {
  const discovered = Array.from(registry.values());
  return [
    ...discovered.filter((template) => template.id === DEFAULT_TEMPLATE_ID),
    ...discovered.filter((template) => template.id !== DEFAULT_TEMPLATE_ID),
  ];
}

export function resolveRoomTemplateId(
  registry: TemplateRegistry = templateRegistry,
  options: { selectedTemplateId?: string | null; isRecorder?: boolean } = {},
): string {
  const [urlTemplateId, configTemplateId] = getTemplateCandidates();
  const candidates = options.isRecorder
    ? [urlTemplateId, options.selectedTemplateId, configTemplateId]
    : [options.selectedTemplateId, urlTemplateId, configTemplateId];
  return resolveTemplateId(registry, candidates);
}

export function resolveStartupTemplateId(
  registry: TemplateRegistry = templateRegistry,
  options: { isRecorder?: boolean } = {},
): string {
  if (options.isRecorder) {
    return DEFAULT_TEMPLATE_ID;
  }
  return resolveTemplateId(registry, getTemplateCandidates());
}
