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

  // Every presenter-driven visibility transition is authoritative. Primitive selectors
  // keep unrelated metadata refreshes from re-running this, so a participant's own
  // open/closed choice stands until `visible` actually changes.
  useEffect(() => {
    reconcileWhiteboardStage();
    // Metadata selectors only trigger reconciliation; the coordinator reads the store.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [allowedWhiteboard, isVisible]);
};
