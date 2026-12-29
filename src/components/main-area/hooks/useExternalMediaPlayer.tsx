import React, { Suspense, useMemo } from 'react';
import { resolveStagePrecedence } from '../../../engine/controllers/stageCoordinator';
import { useCloseSidePanelsOnShow } from './useCloseSidePanelsOnShow';

const ExternalMediaPlayer = React.lazy(() => import('../../external-media-player'));

export const useExternalMediaPlayer = (
  isActiveExternalMediaPlayer: boolean,
  isActiveScreenShare: boolean,
  isActiveWhiteboard: boolean,
  isRecorder: boolean,
  hasWebcams = false,
  display: 'default' | 'whenActive' = 'default',
) => {
  const shouldShow = useMemo(
    () =>
      resolveStagePrecedence({
        hasScreenShareSubscribers: isActiveScreenShare,
        isActiveWhiteboard: display === 'whenActive' ? false : isActiveWhiteboard,
        isActiveExternalMediaPlayer,
        isActiveDisplayExternalLink: false,
        isActiveCentralNotepad: false,
      }).showExternalMediaPlayer,
    [display, isActiveExternalMediaPlayer, isActiveScreenShare, isActiveWhiteboard],
  );

  useCloseSidePanelsOnShow(shouldShow, isRecorder);

  return useMemo(() => {
    return (
      <div
        className={`${shouldShow ? 'Div-external-media-player w-full flex items-center justify-center' : 'hidden'} ${
          shouldShow && hasWebcams ? 'pnm-external-media-with-webcams' : ''
        }`}
      >
        {shouldShow ? (
          <Suspense fallback={null}>
            <ExternalMediaPlayer />
          </Suspense>
        ) : null}
      </div>
    );
  }, [shouldShow, hasWebcams]);
};
