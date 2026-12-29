import { useEffect, useMemo } from 'react';

import { store, useAppDispatch } from '../../store';
import {
  setActiveSidePanel,
  updateIsEnabledExtendedVerticalCamView,
} from '../../store/slices/bottomIconsActivitySlice';
import type { SidePanelType } from '../../store/slices/interfaces/bottomIcons';
import { useHybridLockForwarder } from '../../helpers/nativeBridge';

export const shouldCloseChatSidePanel = (
  isChatAllowed: boolean | undefined,
  activeSidePanel: SidePanelType,
): boolean => !isChatAllowed && activeSidePanel === 'CHAT';

export const shouldRequestNotificationPermission = (
  isRecorder: boolean,
  notificationSupported: boolean,
  permission: string | undefined,
): boolean => !isRecorder && notificationSupported && permission !== 'denied';

export const useRoomEntryEffects = (): void => {
  const dispatch = useAppDispatch();

  useHybridLockForwarder();

  const { isRecorder, roomFeatures } = useMemo(() => {
    const session = store.getState().session;
    return {
      isRecorder: !!session.currentUser?.isRecorder,
      roomFeatures: session.currentRoom.metadata?.roomFeatures,
    };
  }, []);

  useEffect(() => {
    const activeSidePanel = store.getState().bottomIconsActivity.activeSidePanel;
    if (shouldCloseChatSidePanel(roomFeatures?.chatFeatures?.isAllow, activeSidePanel)) {
      dispatch(setActiveSidePanel(null));
    }

    // if recorder then webcam always has extended view
    if (isRecorder) {
      dispatch(updateIsEnabledExtendedVerticalCamView(true));
    }

    // ask for notification permission
    // we'll not bother if permission was rejected before
    const notificationSupported = 'Notification' in window;
    if (
      shouldRequestNotificationPermission(
        isRecorder,
        notificationSupported,
        notificationSupported ? Notification.permission : undefined,
      )
    ) {
      Notification.requestPermission().then();
    }
  }, [dispatch, isRecorder, roomFeatures]);
};
