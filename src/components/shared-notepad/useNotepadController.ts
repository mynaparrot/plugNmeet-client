import { useEffect } from 'react';

import { useAppSelector } from '../../store';
import { getNotepadController } from './NotepadController';
import { isSharedNotepadFeatureActive } from './helpers/sharedNotepadVisibility';
import { reconcileSharedNotepadStage } from '../../engine/controllers/stageCoordinator';

export const useNotepadController = () => {
  const isNotepadActive = useAppSelector((state) =>
    isSharedNotepadFeatureActive(
      state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures,
    ),
  );
  const isNotepadEnabled = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures?.isActive,
  );
  const isNotepadVisibleByPresenter = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures?.visible,
  );

  useEffect(() => {
    if (!isNotepadActive) {
      return;
    }
    void getNotepadController().sync();
  }, [isNotepadActive]);

  // Room visibility is authoritative; the coordinator ignores only our own
  // matching in-flight echo.
  useEffect(() => {
    reconcileSharedNotepadStage();
    // Metadata selectors only trigger reconciliation; the coordinator reads the store.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [isNotepadEnabled, isNotepadVisibleByPresenter]);
};
