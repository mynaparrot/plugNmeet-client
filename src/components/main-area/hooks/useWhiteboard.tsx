import React, { Suspense, useEffect, useMemo } from 'react';
import { debounce } from 'es-toolkit';

import { useAppDispatch, useAppSelector } from '../../../store';
import { triggerRefreshWhiteboard } from '../../../store/slices/whiteboard';
import { resolveStagePrecedence } from '../../../engine/controllers/stageCoordinator';
import LazyFeatureFallback from '../lazyFeatureFallback';
import { useStageDocking } from '../docking/stageDocking';

const Whiteboard = React.lazy(() => import('../../whiteboard'));

export const useWhiteboard = (
  isActiveWhiteboard: boolean,
  isActiveScreenShare: boolean,
  showVideoElms: boolean,
) => {
  const dispatch = useAppDispatch();

  const isEnabledExtendedVerticalCamView = useAppSelector(
    (state) => state.bottomIconsActivity.isEnabledExtendedVerticalCamView,
  );
  const { sidePanelDock, webcamStripDock } = useStageDocking();

  const debouncedRefresh = useMemo(
    () =>
      debounce(() => {
        dispatch(triggerRefreshWhiteboard());
      }, 500),
    [dispatch],
  );

  const layoutKey = `${showVideoElms}:${isEnabledExtendedVerticalCamView}:${sidePanelDock}:${webcamStripDock}`;

  // Refresh when the layout around the whiteboard changes.
  useEffect(() => {
    if (isActiveWhiteboard) {
      debouncedRefresh();
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [layoutKey, isActiveWhiteboard, debouncedRefresh]);

  return useMemo(() => {
    const { showWhiteboard } = resolveStagePrecedence({
      hasScreenShareSubscribers: isActiveScreenShare,
      isActiveWhiteboard,
      isActiveExternalMediaPlayer: false,
      isActiveDisplayExternalLink: false,
      isActiveCentralNotepad: false,
    });

    if (showWhiteboard) {
      return (
        <Suspense fallback={<LazyFeatureFallback label="whiteboard.whiteboard-area" />}>
          <Whiteboard />
        </Suspense>
      );
    }
    return null;
  }, [isActiveScreenShare, isActiveWhiteboard]);
};
