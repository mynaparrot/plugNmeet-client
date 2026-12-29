import { useEffect } from 'react';

import { useAppSelector } from '../../../../store';
import { reconcileWhiteboardStage } from '../../../../engine/controllers/stageCoordinator';

export const useWhiteboardController = () => {
  const allowedWhiteboard = useAppSelector(
    (state) => state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures?.isAllow,
  );
  const isVisible = useAppSelector(
    (state) => state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures?.visible,
  );

  // Room visibility is authoritative; the coordinator ignores only our own
  // matching in-flight echo.
  useEffect(() => {
    reconcileWhiteboardStage();
    // Metadata selectors only trigger reconciliation; the coordinator reads the store.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [allowedWhiteboard, isVisible]);
};
