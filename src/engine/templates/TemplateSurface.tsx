import React, { Suspense, useCallback, useId, useLayoutEffect, useRef } from 'react';

import { DEFAULT_TEMPLATE_ID } from '../../templates/registry';
import type { Template } from '../../templates/sdk';
import Loading from '../../components/extra-pages/Loading';
import { TemplateErrorBoundary } from './ErrorBoundaries';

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
  onTemplateError,
}: {
  template: Template;
  onTemplateError?: () => void;
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const readyOwner = useRef<string | null>(null);
  const { id, Layout } = template;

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
    document.documentElement.dataset.template = id;
    return () => {
      if (document.documentElement.dataset.template === id) {
        delete document.documentElement.dataset.template;
      }
    };
  }, [id]);

  const content = (
    <>
      <Layout key={`layout-${id}`} />
      <RoomReadySentinel key={`ready-${id}`} onReady={markReady} onUnready={clearReady} />
    </>
  );

  return (
    <div ref={wrapperRef} className="h-full" data-pnm-screen="room" data-template={id}>
      <Suspense fallback={<Loading text="" />}>
        {id === DEFAULT_TEMPLATE_ID || !onTemplateError ? (
          content
        ) : (
          <TemplateErrorBoundary key={id} onError={onTemplateError}>
            {content}
          </TemplateErrorBoundary>
        )}
      </Suspense>
    </div>
  );
};
