import { useEffect, useRef } from 'react';

import { useAppSelector } from '../../store';
import { hideWhiteboardForLocalScreenShare } from './stageCoordinator';

/** Applies the coordinator side effect after a local screen share succeeds. */
export const useStageCoordinator = (): void => {
  const isActiveScreenshare = useAppSelector(
    (state) => state.bottomIconsActivity.isActiveScreenshare,
  );
  const wasActive = useRef(isActiveScreenshare);

  useEffect(() => {
    const started = isActiveScreenshare && !wasActive.current;
    wasActive.current = isActiveScreenshare;
    if (started) {
      void hideWhiteboardForLocalScreenShare();
    }
  }, [isActiveScreenshare]);
};
