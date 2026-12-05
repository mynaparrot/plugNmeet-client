import { useCallback, useEffect, useMemo, useRef } from 'react';
import type {
  AppState,
  ExcalidrawImperativeAPI,
  NormalizedZoomValue,
} from '@excalidraw/excalidraw/types';
import type { Theme } from '@excalidraw/excalidraw/element/types';
import { debounce } from 'es-toolkit';

import { useAppSelector } from '../../../../store';
import { isWorkspaceControlledByAIAgent } from '../../../../helpers/aiAgentSession';
import { A4_VIEWPORT_PADDING_LEFT } from '../../export-pdf/types';
import { getA4WidthBasedZoom, getPageBoundaryMetrics, resolvePageInfoFromElements } from '../utils';

const VIEWPORT_SYNC_DEBOUNCE_TIMEOUT = 150;

interface IUseWhiteboardAppStateSync {
  excalidrawAPI: ExcalidrawImperativeAPI | null;
  isFollowing: boolean;
  isPresenter: boolean;
}

const useWhiteboardAppStateSync = ({
  excalidrawAPI,
  isFollowing,
  isPresenter,
}: IUseWhiteboardAppStateSync) => {
  const whiteboardAppState = useAppSelector((state) => state.whiteboard.whiteboardAppState);
  const isAiWorkspaceControlled = useAppSelector(isWorkspaceControlledByAIAgent);
  const refreshWhiteboardSignal = useAppSelector(
    (state) => state.whiteboard.refreshWhiteboardSignal,
  );
  // A signal raised before this mount (an earlier sidebar/screen-share toggle)
  // must not recalibrate the freshly restored viewport on remount, so it is
  // treated as already handled.
  const handledFollowSignalRef = useRef(refreshWhiteboardSignal);
  const handledPresenterSignalRef = useRef(refreshWhiteboardSignal);

  const debouncedSync = useMemo(
    () =>
      debounce((api: ExcalidrawImperativeAPI, state: typeof whiteboardAppState) => {
        if (!state) return;

        const receiverState = api.getAppState();

        const senderWidth = state.width;
        const senderHeight = state.height;
        const receiverWidth = receiverState.width;
        const receiverHeight = receiverState.height;
        const senderZoom = state.zoomValue;

        if (!senderWidth || !senderHeight || !receiverWidth || !receiverHeight || !senderZoom) {
          return;
        }

        const scaleThreshold = 0.9;
        const padding = 16;

        const rawWidthRatio = receiverWidth / senderWidth;
        const rawHeightRatio = receiverHeight / senderHeight;

        const safeReceiverWidth = Math.max(receiverWidth - padding * 2, 1);
        const safeReceiverHeight = Math.max(receiverHeight - padding * 2, 1);

        const widthScale =
          rawWidthRatio < scaleThreshold
            ? safeReceiverWidth / senderWidth
            : Math.min(1, rawWidthRatio);

        const heightScale =
          rawHeightRatio < scaleThreshold
            ? safeReceiverHeight / senderHeight
            : Math.min(1, rawHeightRatio);

        const responsiveMultiplier = Math.min(widthScale, heightScale, 1);

        const adjustedZoom = Math.max(senderZoom * responsiveMultiplier, 0.1);

        // Keep follower centered on the same scene/world point as presenter.
        const senderCenterX = -state.scrollX + senderWidth / (2 * senderZoom);
        const senderCenterY = -state.scrollY + senderHeight / (2 * senderZoom);

        const appState: Partial<AppState> = {
          theme: state.theme as Theme,
          viewBackgroundColor: state.viewBackgroundColor,
          zenModeEnabled: state.zenModeEnabled,
          gridSize: state.gridSize ?? undefined,
          zoom: {
            value: adjustedZoom as NormalizedZoomValue,
          },
          scrollX: -(senderCenterX - receiverWidth / (2 * adjustedZoom)),
          scrollY: -(senderCenterY - receiverHeight / (2 * adjustedZoom)),
        };

        api.updateScene({
          appState: appState as AppState,
        });
      }, VIEWPORT_SYNC_DEBOUNCE_TIMEOUT),
    [],
  );

  // Handle incoming AppState changes from the presenter. In a session run by
  // the AI agent the local client owns its A4 fit instead (see below).
  useEffect(() => {
    if (
      excalidrawAPI &&
      !isPresenter &&
      !isAiWorkspaceControlled &&
      whiteboardAppState &&
      isFollowing
    ) {
      debouncedSync(excalidrawAPI, whiteboardAppState);
    }

    return () => {
      debouncedSync.cancel();
    };
  }, [
    excalidrawAPI,
    isPresenter,
    isAiWorkspaceControlled,
    whiteboardAppState,
    isFollowing,
    debouncedSync,
  ]);

  // Recalibrate the local viewport when refreshWhiteboardSignal is triggered.
  // refreshWhiteboardSignal happens on width change, sidebar open, webcam/screen sharing on/off etc.
  useEffect(() => {
    if (
      excalidrawAPI &&
      !isPresenter &&
      isFollowing &&
      whiteboardAppState &&
      refreshWhiteboardSignal > 0 &&
      refreshWhiteboardSignal !== handledFollowSignalRef.current
    ) {
      handledFollowSignalRef.current = refreshWhiteboardSignal;
      debouncedSync(excalidrawAPI, whiteboardAppState);
    }

    return () => {
      debouncedSync.cancel();
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps, react/exhaustive-effect-dependencies
  }, [isFollowing, isPresenter, refreshWhiteboardSignal]);

  /** For presenter */

  const refreshPresenterViewport = useCallback((api: ExcalidrawImperativeAPI) => {
    const appState = api.getAppState();
    const pageInfo = resolvePageInfoFromElements(api.getSceneElements());
    const { width: targetWidth, startX } = getPageBoundaryMetrics(
      pageInfo.orientation,
      pageInfo.pageWidth,
      pageInfo.pageHeight,
    );

    const nextZoom = getA4WidthBasedZoom(appState.width, targetWidth);

    if (!appState.width || !appState.height || !nextZoom || !Number.isFinite(nextZoom)) {
      return;
    }

    api.updateScene({
      appState: {
        zoom: {
          value: nextZoom,
        },
        scrollX: -startX + A4_VIEWPORT_PADDING_LEFT,
        scrollY: appState.scrollY,
      },
    });
  }, []);

  const debouncedRefreshPresenterViewport = useMemo(
    () =>
      debounce((api: ExcalidrawImperativeAPI) => {
        refreshPresenterViewport(api);
      }, VIEWPORT_SYNC_DEBOUNCE_TIMEOUT),
    [refreshPresenterViewport],
  );

  const ownsViewport = isPresenter || isAiWorkspaceControlled || !whiteboardAppState;

  useEffect(() => {
    if (
      excalidrawAPI &&
      ownsViewport &&
      refreshWhiteboardSignal > 0 &&
      refreshWhiteboardSignal !== handledPresenterSignalRef.current
    ) {
      handledPresenterSignalRef.current = refreshWhiteboardSignal;
      debouncedRefreshPresenterViewport(excalidrawAPI);
    }

    return () => {
      debouncedRefreshPresenterViewport.cancel();
    };
  }, [excalidrawAPI, ownsViewport, refreshWhiteboardSignal, debouncedRefreshPresenterViewport]);
};

export default useWhiteboardAppStateSync;
