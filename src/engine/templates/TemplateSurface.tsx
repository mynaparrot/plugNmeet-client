import React, { Suspense, useCallback, useId, useLayoutEffect, useRef } from 'react';

import { DEFAULT_TEMPLATE_ID } from '../../templates/registry';
import type {
  ErrorScreenProps,
  LoadingScreenProps,
  Template,
  TemplateScreen,
} from '../../templates/sdk';
import { TemplateIdContext } from '../../templates/sdk/useTemplate';
import Loading from '../../components/extra-pages/Loading';
import { TemplateErrorBoundary } from './ErrorBoundaries';

export const hasTemplateScreen = (template: Template, screen: TemplateScreen): boolean => {
  switch (screen) {
    case 'room':
      return !!template.Layout;
    case 'loading':
      return !!template.Loading;
    case 'error':
      return !!template.Error;
    case 'e2ee':
      return !!template.E2EEKey;
    case 'landing':
      return !!template.Landing;
    case 'waiting':
      return !!template.Waiting;
  }
};

const RoomReadySentinel = ({
  onReady,
  onUnready,
}: {
  onReady: (owner: string) => void;
  onUnready: (owner: string) => void;
}) => {
  const owner = useId();

  useLayoutEffect(() => {
    onReady(owner);
    return () => onUnready(owner);
  }, [onReady, onUnready, owner]);

  return null;
};

export const TemplateSurface = ({
  template,
  screen = 'room',
  loadingProps,
  errorProps,
  onTemplateError,
}: {
  template: Template;
  screen?: TemplateScreen;
  loadingProps?: LoadingScreenProps;
  errorProps?: ErrorScreenProps;
  onTemplateError?: () => void;
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const readyOwner = useRef<string | null>(null);
  const templateId = template.id;

  const markReady = useCallback((owner: string) => {
    readyOwner.current = owner;
    wrapperRef.current?.setAttribute('data-pnm-ready', 'room');
  }, []);

  const clearReady = useCallback((owner: string) => {
    if (readyOwner.current !== owner) {
      return;
    }
    readyOwner.current = null;
    wrapperRef.current?.removeAttribute('data-pnm-ready');
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.template = templateId;
    return () => {
      if (document.documentElement.dataset.template === templateId) {
        delete document.documentElement.dataset.template;
      }
    };
  }, [templateId]);

  const renderScreen = () => {
    switch (screen) {
      case 'room':
        return <template.Layout key={`room-${templateId}`} />;
      case 'loading': {
        const Screen = template.Loading;
        if (!Screen) {
          throw new Error(`Template "${templateId}" is missing screen "${screen}".`);
        }
        return <Screen key={`${screen}-${templateId}`} message={loadingProps?.message ?? ''} />;
      }
      case 'error': {
        const Screen = template.Error;
        if (!Screen) {
          throw new Error(`Template "${templateId}" is missing screen "${screen}".`);
        }
        return (
          <Screen
            key={`${screen}-${templateId}`}
            title={errorProps?.title ?? ''}
            text={errorProps?.text ?? ''}
          />
        );
      }
      case 'e2ee': {
        const Screen = template.E2EEKey;
        if (!Screen) {
          throw new Error(`Template "${templateId}" is missing screen "${screen}".`);
        }
        return <Screen key={`${screen}-${templateId}`} />;
      }
      case 'landing': {
        const Screen = template.Landing;
        if (!Screen) {
          throw new Error(`Template "${templateId}" is missing screen "${screen}".`);
        }
        return <Screen key={`${screen}-${templateId}`} />;
      }
      case 'waiting': {
        const Screen = template.Waiting;
        if (!Screen) {
          throw new Error(`Template "${templateId}" is missing screen "${screen}".`);
        }
        return <Screen key={`${screen}-${templateId}`} />;
      }
    }
  };

  const content = (
    <>
      {renderScreen()}
      {screen === 'room' && (
        <RoomReadySentinel key={`ready-${templateId}`} onReady={markReady} onUnready={clearReady} />
      )}
    </>
  );

  // Templates that ship a Loading screen use it for Suspense fallbacks too, so a
  // custom loading design never flashes the default page while a screen chunk loads.
  const TemplateLoading = template.Loading;
  const fallback =
    templateId !== DEFAULT_TEMPLATE_ID && TemplateLoading ? (
      <Suspense fallback={<Loading text="" />}>
        <TemplateLoading message={screen === 'loading' ? (loadingProps?.message ?? '') : ''} />
      </Suspense>
    ) : (
      <Loading text="" />
    );

  return (
    <TemplateIdContext.Provider value={templateId}>
      <div
        ref={wrapperRef}
        id={screen === 'error' || screen === 'e2ee' ? 'errorPage' : undefined}
        className="h-full"
        data-pnm-screen={screen}
        data-template={templateId}
      >
        <Suspense fallback={fallback}>
          {templateId === DEFAULT_TEMPLATE_ID || !onTemplateError ? (
            content
          ) : (
            <TemplateErrorBoundary key={`${screen}-${templateId}`} onError={onTemplateError}>
              {content}
            </TemplateErrorBoundary>
          )}
        </Suspense>
      </div>
    </TemplateIdContext.Provider>
  );
};
