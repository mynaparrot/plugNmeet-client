import type { ComponentType, LazyExoticComponent } from 'react';

export interface Template {
  id: string;
  name: string;
  Layout: LazyExoticComponent<ComponentType>;
}

export function defineTemplate(template: Template): Template {
  return template;
}
