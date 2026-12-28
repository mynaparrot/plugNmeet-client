import React, { startTransition, useEffect, useMemo, useState } from 'react';

import {
  DEFAULT_TEMPLATE_ID,
  resolveStartupTemplateId,
  resolveRoomTemplateId,
  resolveTemplateId,
  templateRegistry,
} from '../../templates/registry';
import type { ErrorScreenProps, LoadingScreenProps, TemplateScreen } from '../../templates/sdk';
import { useAppSelector } from '../../store';
import { FatalErrorBoundary } from './ErrorBoundaries';
import { hasTemplateScreen, TemplateSurface } from './TemplateSurface';

interface TemplateContentProps {
  templateId: string;
  screen: TemplateScreen;
  loadingProps?: LoadingScreenProps;
  errorProps?: ErrorScreenProps;
}

interface FallbackTarget {
  templateId: string;
  screen: TemplateScreen;
}

const TemplateContent = ({
  templateId,
  screen,
  loadingProps,
  errorProps,
}: TemplateContentProps) => {
  const template = templateRegistry.get(templateId) ?? templateRegistry.get(DEFAULT_TEMPLATE_ID);
  if (!template) {
    throw new Error(`Template "${templateId}" is not registered.`);
  }

  const defaultTemplate = templateRegistry.get(DEFAULT_TEMPLATE_ID);
  if (!defaultTemplate) {
    throw new Error(`Default template "${DEFAULT_TEMPLATE_ID}" is not registered.`);
  }

  const [fallbackFor, setFallbackFor] = useState<FallbackTarget | null>(null);

  useEffect(() => {
    if (
      fallbackFor !== null &&
      (fallbackFor.templateId !== template.id || fallbackFor.screen !== screen)
    ) {
      setFallbackFor(null);
    }
  }, [fallbackFor, screen, template.id]);

  const fallbackActive = fallbackFor?.templateId === template.id && fallbackFor.screen === screen;
  const missingRequestedScreen =
    template.id !== DEFAULT_TEMPLATE_ID && !hasTemplateScreen(template, screen);
  const effectiveTemplate = fallbackActive || missingRequestedScreen ? defaultTemplate : template;

  return (
    <TemplateSurface
      template={effectiveTemplate}
      screen={screen}
      loadingProps={loadingProps}
      errorProps={errorProps}
      onTemplateError={
        template.id === DEFAULT_TEMPLATE_ID
          ? undefined
          : () => setFallbackFor({ templateId: template.id, screen })
      }
    />
  );
};

type TemplateRootScreenProps =
  | { screen?: 'room' | 'e2ee' | 'landing' | 'waiting' }
  | { screen: 'loading'; screenProps: LoadingScreenProps }
  | { screen: 'error'; screenProps: ErrorScreenProps };

export type TemplateRootProps = {
  templateId?: string;
  isRecorder?: boolean;
} & TemplateRootScreenProps;

export const TemplateRoot = (props: TemplateRootProps) => {
  const { templateId, isRecorder } = props;
  const screen = props.screen ?? 'room';
  const userSelectedTemplateId = useAppSelector(
    (state) => state.roomSettings?.userSelectedTemplateId ?? null,
  );
  const requestedTemplateId = useMemo(() => {
    if (screen !== 'room' && isRecorder) {
      return DEFAULT_TEMPLATE_ID;
    }
    if (templateId === undefined) {
      return screen === 'room'
        ? resolveRoomTemplateId(templateRegistry, isRecorder ? undefined : userSelectedTemplateId)
        : resolveStartupTemplateId(templateRegistry, { isRecorder });
    }
    return resolveTemplateId(templateRegistry, [templateId]);
  }, [isRecorder, screen, templateId, userSelectedTemplateId]);
  const [activeTemplateId, setActiveTemplateId] = useState(requestedTemplateId);

  useEffect(() => {
    if (requestedTemplateId === activeTemplateId) {
      return;
    }
    startTransition(() => setActiveTemplateId(requestedTemplateId));
  }, [activeTemplateId, requestedTemplateId]);

  const effectiveActiveTemplateId =
    screen !== 'room' && isRecorder ? DEFAULT_TEMPLATE_ID : activeTemplateId;
  const loadingProps = props.screen === 'loading' ? props.screenProps : undefined;
  const errorProps = props.screen === 'error' ? props.screenProps : undefined;

  return (
    <FatalErrorBoundary>
      <TemplateContent
        templateId={effectiveActiveTemplateId}
        screen={screen}
        loadingProps={loadingProps}
        errorProps={errorProps}
      />
    </FatalErrorBoundary>
  );
};

export default TemplateRoot;
