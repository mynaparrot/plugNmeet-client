import React, { Suspense, useMemo } from 'react';
import { resolveStagePrecedence } from '../../../engine/controllers/stageCoordinator';
import { useCloseSidePanelsOnShow } from './useCloseSidePanelsOnShow';

const DisplayExternalLink = React.lazy(() => import('../../display-external-link'));

export const useDisplayExternalLink = (
  isActiveDisplayExternalLink: boolean,
  isActiveScreenShare: boolean,
  isActiveWhiteboard: boolean,
  isActiveExternalMediaPlayer: boolean,
  isRecorder: boolean,
  display: 'default' | 'whenActive' = 'default',
) => {
  const shouldShow = useMemo(
    () =>
      resolveStagePrecedence({
        hasScreenShareSubscribers: isActiveScreenShare,
        isActiveWhiteboard: display === 'whenActive' ? false : isActiveWhiteboard,
        isActiveExternalMediaPlayer: display === 'whenActive' ? false : isActiveExternalMediaPlayer,
        isActiveDisplayExternalLink,
        isActiveCentralNotepad: false,
      }).showDisplayExternalLink,
    [
      display,
      isActiveDisplayExternalLink,
      isActiveScreenShare,
      isActiveWhiteboard,
      isActiveExternalMediaPlayer,
    ],
  );

  useCloseSidePanelsOnShow(shouldShow, isRecorder);

  return useMemo(() => {
    return (
      <div className={`${shouldShow ? 'w-full block' : 'hidden'}`}>
        {shouldShow ? (
          <Suspense fallback={null}>
            <DisplayExternalLink />
          </Suspense>
        ) : null}
      </div>
    );
  }, [shouldShow]);
};
