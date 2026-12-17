import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { debounce } from 'es-toolkit';
import { useTranslation } from 'react-i18next';

import { store, useAppDispatch, useAppSelector } from '../../store';
import {
  setActiveSidePanel,
  updateIsEnabledExtendedVerticalCamView,
} from '../../store/slices/bottomIconsActivitySlice';
import { getSharedNotepadPlacement, isCentralNotepadVisible } from '../../helpers/aiAgentSession';

import { useMainAreaState } from './hooks/useMainAreaState';
import { useMainAreaCustomCSS } from './hooks/useMainAreaCustomCSS';
import { APP_LAYOUT_CLASSES, MAIN_AREA_DIMENSIONS } from '../../helpers/dimensions';
import { useSidePanelResize } from './hooks/useSidePanelResize';
import { useSharedNotepad } from './hooks/useSharedNotepad';
import { triggerRefreshWhiteboard } from '../../store/slices/whiteboard';
import { updateIsSidePanelOpened } from '../../store/slices/roomSettingsSlice';

import ActiveSpeakers from '../active-speakers';
import MainView from './mainView';
import PollsComponent from '../polls';
import ChatComponent from '../chat';
import ParticipantsComponent from '../participants';
import RoomsPanel from '../breakout-room/roomsPanel';
import { canAccessBreakoutRooms } from '../breakout-room/utils/breakoutRoom';
import SidePanel from './sidePanel';
import { PipProvider } from '../pip/pipProvider';
import PublicChatPip from '../pip/publicChatPip';

const MainArea = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const { isRecorder, roomFeatures } = useMemo(() => {
    const session = store.getState().session;
    const roomFeatures = session.currentRoom.metadata?.roomFeatures;
    return {
      isRecorder: !!session.currentUser?.isRecorder,
      roomFeatures,
    };
  }, []);

  const showBreakoutRoomsPanel = useAppSelector((state) =>
    canAccessBreakoutRooms(
      state.session.currentRoom?.metadata,
      !!state.session.currentUser?.metadata?.isAdmin,
    ),
  );

  const extendedViewPreference = useRef<boolean>(false);

  const {
    columnCameraWidth,
    columnCameraPosition,
    activeSidePanel,
    isActiveSharedNotePad,
    hasScreenShareSubscribers,
    hasVideoSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink,
  } = useMainAreaState();

  const sharedNotepadPlacement = useAppSelector(getSharedNotepadPlacement);
  const isCentralNotepad = sharedNotepadPlacement === 'central';
  const centralNotepadVisible = isCentralNotepadVisible({
    placement: sharedNotepadPlacement,
    isActiveSharedNotePad,
    hasScreenShareSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer: !!isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink: !!isActiveDisplayExternalLink,
  });

  useEffect(() => {
    if (!roomFeatures?.chatFeatures?.isAllow) {
      // If chat is not allowed and it's the active panel, close it.
      if (store.getState().bottomIconsActivity.activeSidePanel === 'CHAT') {
        dispatch(setActiveSidePanel(null));
      }
    }

    // if recorder then webcam always has extended view
    if (isRecorder) {
      dispatch(updateIsEnabledExtendedVerticalCamView(true));
    }

    // ask for notification permission
    // we'll not bother if permission was rejected before
    if (!isRecorder && 'Notification' in window && Notification.permission !== 'denied') {
      Notification.requestPermission().then();
    }
  }, [dispatch, isRecorder, roomFeatures]);

  const customCSS = useMainAreaCustomCSS({
    hasScreenShareSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink,
    isActiveCentralNotepad: centralNotepadVisible,
    isRecorder,
  });

  const debouncedRefresh = useMemo(
    () =>
      debounce(() => {
        dispatch(triggerRefreshWhiteboard());
      }, 500),
    [dispatch],
  );

  const handleSidePanelToggled = useCallback(() => {
    const anyPanelIsOpen = store.getState().bottomIconsActivity.activeSidePanel !== null;
    dispatch(updateIsSidePanelOpened(anyPanelIsOpen));

    if (isActiveWhiteboard) {
      debouncedRefresh();
    }

    if (anyPanelIsOpen && !isRecorder) {
      // Keep the original preference: panel-to-panel switches must not overwrite it.
      if (!extendedViewPreference.current) {
        extendedViewPreference.current =
          store.getState().bottomIconsActivity.isEnabledExtendedVerticalCamView;
      }
      dispatch(updateIsEnabledExtendedVerticalCamView(false));
    } else if (!anyPanelIsOpen && !isRecorder && extendedViewPreference.current) {
      // Only restore when the screen can fit the extended strip next to the panel.
      const screenWidth = store.getState().bottomIconsActivity.screenWidth;
      if (screenWidth >= MAIN_AREA_DIMENSIONS.verticalWebcams.extendedRestoreMinWidth) {
        dispatch(updateIsEnabledExtendedVerticalCamView(true));
      }
      extendedViewPreference.current = false;
    }
  }, [dispatch, debouncedRefresh, isActiveWhiteboard, isRecorder]);

  const { panelWidth, isResizing, dragHandleProps, nudgeWidth, resetWidth } = useSidePanelResize({
    isRecorder,
    onResizeEnd: isActiveWhiteboard ? () => debouncedRefresh() : undefined,
  });

  const sharedNotepadElm = useSharedNotepad();
  const centralNotepadElm =
    isCentralNotepad && sharedNotepadElm ? (
      <div className={centralNotepadVisible ? 'h-full w-full min-w-0 flex-1' : 'hidden'}>
        {sharedNotepadElm}
      </div>
    ) : null;

  const anyPanelActive = activeSidePanel !== null;
  const mainAreaClasses = `plugNmeet-app-main-area overflow-hidden relative flex flex-1 w-full ${customCSS} column-camera-width-${columnCameraWidth} column-camera-position-${columnCameraPosition} ${isResizing ? 'side-panel-resizing' : ''}`;
  const middleAreaClasses = `middle-area relative transition-all duration-300 w-full ${
    activeSidePanel ? APP_LAYOUT_CLASSES.middleAreaOpen : ''
  } ${isResizing ? 'transition-none!' : ''}`;

  return (
    <div id="main-area" className={mainAreaClasses}>
      <div className="inner flex justify-between flex-1 min-w-0">
        <div className={middleAreaClasses}>
          <div className="absolute top-2 start-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2 z-[9999] pointer-events-none w-full [will-change:transform] [backface-visibility:hidden]">
            <ActiveSpeakers activeSidePanel={activeSidePanel} />
          </div>
          <MainView
            isRecorder={isRecorder}
            isActiveWhiteboard={isActiveWhiteboard}
            isActiveExternalMediaPlayer={!!isActiveExternalMediaPlayer}
            isActiveDisplayExternalLink={!!isActiveDisplayExternalLink}
            hasScreenShareSubscribers={hasScreenShareSubscribers}
            hasVideoSubscribers={hasVideoSubscribers}
            isCentralNotepadVisible={centralNotepadVisible}
            centralNotepadElm={centralNotepadElm}
          />
        </div>
        {sharedNotepadElm && !isCentralNotepad && (
          <SidePanel
            isActive={
              sharedNotepadPlacement === 'side'
                ? isActiveSharedNotePad && activeSidePanel === 'SHARED_NOTEPAD'
                : isActiveSharedNotePad
            }
            unmount={false}
            isFloating={sharedNotepadPlacement === 'floating'}
            panelClass="shared-notepad-panel notepadMainParent"
            ariaLabel={t('footer.modal.shared-notepad').toString()}
            onToggle={handleSidePanelToggled}
            dragHandleProps={dragHandleProps}
            panelWidthForA11y={panelWidth}
            onNudgeWidth={nudgeWidth}
            onResetWidth={resetWidth}
            anyPanelActive={anyPanelActive}
          >
            {sharedNotepadElm}
          </SidePanel>
        )}
        <SidePanel
          isActive={activeSidePanel === 'PARTICIPANTS'}
          panelClass="participants-panel"
          ariaLabel={t('left-panel.participants', { total: '' }).toString().replace(' ()', '')}
          onToggle={handleSidePanelToggled}
          dragHandleProps={dragHandleProps}
          panelWidthForA11y={panelWidth}
          onNudgeWidth={nudgeWidth}
          onResetWidth={resetWidth}
          anyPanelActive={anyPanelActive}
        >
          <ParticipantsComponent />
        </SidePanel>
        {roomFeatures?.chatFeatures?.isAllow && (
          <SidePanel
            isActive={activeSidePanel === 'CHAT'}
            panelClass="chat-panel"
            ariaLabel="Chat panel"
            onToggle={handleSidePanelToggled}
            dragHandleProps={dragHandleProps}
            panelWidthForA11y={panelWidth}
            onNudgeWidth={nudgeWidth}
            onResetWidth={resetWidth}
            anyPanelActive={anyPanelActive}
          >
            <ChatComponent />
          </SidePanel>
        )}
        {roomFeatures?.pollsFeatures?.isAllow && (
          <SidePanel
            isActive={activeSidePanel === 'POLLS'}
            panelClass="polls-panel"
            ariaLabel="Polls panel"
            onToggle={handleSidePanelToggled}
            dragHandleProps={dragHandleProps}
            panelWidthForA11y={panelWidth}
            onNudgeWidth={nudgeWidth}
            onResetWidth={resetWidth}
            anyPanelActive={anyPanelActive}
          >
            <PollsComponent />
          </SidePanel>
        )}
        {showBreakoutRoomsPanel && (
          <SidePanel
            isActive={activeSidePanel === 'BREAKOUT_ROOMS'}
            panelClass="breakout-rooms-panel"
            ariaLabel={t('breakout-room.rooms-panel-title').toString()}
            onToggle={handleSidePanelToggled}
            dragHandleProps={dragHandleProps}
            panelWidthForA11y={panelWidth}
            onNudgeWidth={nudgeWidth}
            onResetWidth={resetWidth}
            anyPanelActive={anyPanelActive}
          >
            <RoomsPanel />
          </SidePanel>
        )}
      </div>
    </div>
  );
};

const MainAreaWithPip = () => (
  <PipProvider>
    <MainArea />
    <PublicChatPip />
  </PipProvider>
);

export default MainAreaWithPip;
