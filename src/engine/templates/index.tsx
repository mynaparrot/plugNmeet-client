import React, { startTransition, useEffect, useMemo, useState } from 'react';

import {
  DEFAULT_TEMPLATE_ID,
  resolveRoomTemplateId,
  resolveTemplateId,
  templateRegistry,
} from '../../templates/registry';
import { FatalErrorBoundary } from './ErrorBoundaries';
import { TemplateSurface } from './TemplateSurface';

const TemplateContent = ({ templateId }: { templateId: string }) => {
  const template = templateRegistry.get(templateId) ?? templateRegistry.get(DEFAULT_TEMPLATE_ID);
  if (!template) {
    throw new Error(`Template "${templateId}" is not registered.`);
  }

  const defaultTemplate = templateRegistry.get(DEFAULT_TEMPLATE_ID);
  if (!defaultTemplate) {
    throw new Error(`Default template "${DEFAULT_TEMPLATE_ID}" is not registered.`);
  }

  const [fallbackFor, setFallbackFor] = useState<string | null>(null);

  useEffect(() => {
    if (fallbackFor !== null && fallbackFor !== template.id) {
      setFallbackFor(null);
    }
  }, [fallbackFor, template.id]);

  const effectiveTemplate =
    template.id !== DEFAULT_TEMPLATE_ID && fallbackFor === template.id ? defaultTemplate : template;

  return (
    <TemplateSurface
      template={effectiveTemplate}
      onTemplateError={
        template.id === DEFAULT_TEMPLATE_ID ? undefined : () => setFallbackFor(template.id)
      }
    />
  );
};

export interface TemplateRootProps {
  templateId?: string;
}

export const TemplateRoot = ({ templateId }: TemplateRootProps) => {
  const requestedTemplateId = useMemo(
    () =>
      templateId === undefined
        ? resolveRoomTemplateId()
        : resolveTemplateId(templateRegistry, [templateId]),
    [templateId],
  );
  const [activeTemplateId, setActiveTemplateId] = useState(requestedTemplateId);

  useEffect(() => {
    if (requestedTemplateId === activeTemplateId) {
      return;
    }
    startTransition(() => setActiveTemplateId(requestedTemplateId));
  }, [activeTemplateId, requestedTemplateId]);

  return (
    <FatalErrorBoundary>
      <TemplateContent templateId={activeTemplateId} />
    </FatalErrorBoundary>
  );
};

export default TemplateRoot;
