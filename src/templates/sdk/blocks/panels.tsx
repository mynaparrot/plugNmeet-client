import React, { Suspense, useCallback, useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { debounce } from 'es-toolkit';

import { store, useAppSelector } from '../../../store';
import { updateIsEnabledExtendedVerticalCamView } from '../../../store/slices/bottomIconsActivitySlice';
import { updateIsSidePanelOpened } from '../../../store/slices/roomSettingsSlice';
import { triggerRefreshWhiteboard } from '../../../store/slices/whiteboard';
import { MAIN_AREA_DIMENSIONS } from '../../../helpers/dimensions';
import {
  getSharedNotepadPlacement,
  isCentralNotepadVisible,
} from '../../../helpers/aiAgentSession';
import SidePanelBase from '../../../components/main-area/sidePanel';
import { useSidePanelResize } from '../../../components/main-area/hooks/useSidePanelResize';
import { useIsDesktopLayout } from '../../../components/main-area/hooks/useIsDesktopLayout';
import { useStageDocking } from '../../../components/main-area/docking/stageDocking';
import { getDefaultDock } from '../../../components/main-area/docking/dockPositions';
import { useSharedNotepad } from '../../../components/main-area/hooks/useSharedNotepad';
import LazyFeatureFallback from '../../../components/main-area/lazyFeatureFallback';
import ChatComponent from '../../../components/chat';
import ParticipantsComponent from '../../../components/participants';
import { useBlockState } from '../useBlockState';

const PollsPanel = React.lazy(() => import('../../../components/polls'));
const BreakoutRoomsPanel = React.lazy(() => import('../../../components/breakout-room/roomsPanel'));

let extendedViewPreference = false;
const refreshWhiteboard = debounce(() => {
  store.dispatch(triggerRefreshWhiteboard());
}, 500);

const handleSidePanelToggle = () => {
  const state = store.getState();
  const anyPanelIsOpen = state.bottomIconsActivity.activeSidePanel !== null;
  const isRecorder = !!state.session.currentUser?.isRecorder;

  store.dispatch(updateIsSidePanelOpened(anyPanelIsOpen));
  if (state.bottomIconsActivity.isActiveWhiteboard) {
    refreshWhiteboard();
  }

  if (anyPanelIsOpen && !isRecorder) {
    if (!extendedViewPreference) {
      extendedViewPreference = state.bottomIconsActivity.isEnabledExtendedVerticalCamView;
    }
    store.dispatch(updateIsEnabledExtendedVerticalCamView(false));
  } else if (!anyPanelIsOpen && !isRecorder && extendedViewPreference) {
    if (
      state.bottomIconsActivity.screenWidth >=
      MAIN_AREA_DIMENSIONS.verticalWebcams.extendedRestoreMinWidth
    ) {
      store.dispatch(updateIsEnabledExtendedVerticalCamView(true));
    }
    extendedViewPreference = false;
  }
};

export interface SidePanelProps {
  isActive: boolean;
  ariaLabel: string;
  children: ReactNode;
  panelClass?: string;
  unmount?: boolean;
  isFloating?: boolean;
  onResizeStateChange?: (isResizing: boolean) => void;
}

export interface SharedNotepadProps {
  slot?: 'auto' | 'central' | 'panel';
  onResizeStateChange?: (isResizing: boolean) => void;
}

export interface PanelBlockProps {
  onResizeStateChange?: (isResizing: boolean) => void;
}

export const SidePanel = ({
  isActive,
  ariaLabel,
  children,
  panelClass = '',
  unmount = true,
  isFloating = false,
  onResizeStateChange,
}: SidePanelProps) => {
  const isRecorder = useAppSelector((state) => !!state.session.currentUser?.isRecorder);
  const whiteboard = useBlockState('whiteboard');
  const anyPanelActive = useAppSelector(
    (state) => state.bottomIconsActivity.activeSidePanel !== null,
  );
  const isDesktop = useIsDesktopLayout();
  const { sidePanelEnabled, sidePanelDock, updateSidePanelDock, isRTL } = useStageDocking();
  const canDock = sidePanelEnabled && isDesktop;
  const panelDock = canDock ? sidePanelDock : getDefaultDock(isRTL);

  const onToggle = useCallback(() => {
    handleSidePanelToggle();
  }, []);

  const { panelWidth, isResizing, dragHandleProps, nudgeWidth, resetWidth } = useSidePanelResize({
    isRecorder,
    isActive,
    panelDock,
    onResizeEnd: whiteboard.active ? refreshWhiteboard : undefined,
  });

  useEffect(() => {
    onResizeStateChange?.(isResizing);
  }, [isResizing, onResizeStateChange]);

  return (
    <SidePanelBase
      isActive={isActive}
      anyPanelActive={anyPanelActive}
      panelClass={panelClass}
      onToggle={onToggle}
      ariaLabel={ariaLabel}
      dragHandleProps={dragHandleProps}
      panelWidthForA11y={panelWidth}
      onNudgeWidth={nudgeWidth}
      onResetWidth={resetWidth}
      panelDock={panelDock}
      onDock={canDock ? updateSidePanelDock : undefined}
      unmount={unmount}
      isFloating={isFloating}
    >
      {children}
    </SidePanelBase>
  );
};

export const Chat = ({ onResizeStateChange }: PanelBlockProps = {}) => {
  const block = useBlockState('chat');
  if (!block.allowed) {
    return null;
  }

  return (
    <SidePanel
      isActive={block.active}
      panelClass="chat-panel"
      ariaLabel="Chat panel"
      onResizeStateChange={onResizeStateChange}
    >
      <ChatComponent />
    </SidePanel>
  );
};

export const Participants = ({ onResizeStateChange }: PanelBlockProps = {}) => {
  const { t } = useTranslation();
  const block = useBlockState('participants');
  if (!block.allowed) {
    return null;
  }

  return (
    <SidePanel
      isActive={block.active}
      panelClass="participants-panel"
      ariaLabel={t('left-panel.participants', { total: '' }).toString().replace(' ()', '')}
      onResizeStateChange={onResizeStateChange}
    >
      <ParticipantsComponent />
    </SidePanel>
  );
};

export const Polls = ({ onResizeStateChange }: PanelBlockProps = {}) => {
  const block = useBlockState('polls');
  if (!block.allowed) {
    return null;
  }

  return (
    <SidePanel
      isActive={block.active}
      panelClass="polls-panel"
      ariaLabel="Polls panel"
      onResizeStateChange={onResizeStateChange}
    >
      <Suspense fallback={<LazyFeatureFallback label="polls.title" />}>
        <PollsPanel />
      </Suspense>
    </SidePanel>
  );
};

export const BreakoutRooms = ({ onResizeStateChange }: PanelBlockProps = {}) => {
  const { t } = useTranslation();
  const block = useBlockState('breakoutRooms');
  if (!block.allowed) {
    return null;
  }

  return (
    <SidePanel
      isActive={block.active}
      panelClass="breakout-rooms-panel"
      ariaLabel={t('breakout-room.rooms-panel-title').toString()}
      onResizeStateChange={onResizeStateChange}
    >
      <Suspense fallback={<LazyFeatureFallback label="breakout-room.rooms-panel-title" />}>
        <BreakoutRoomsPanel />
      </Suspense>
    </SidePanel>
  );
};

export const SharedNotepad = ({ slot = 'auto', onResizeStateChange }: SharedNotepadProps) => {
  const { t } = useTranslation();
  const block = useBlockState('sharedNotepad');
  const screenShare = useBlockState('screenShare');
  const whiteboard = useBlockState('whiteboard');
  const externalMedia = useBlockState('externalMediaPlayer');
  const externalLink = useBlockState('externalLink');
  const placement = useAppSelector(getSharedNotepadPlacement);
  const activeSidePanel = useAppSelector((state) => state.bottomIconsActivity.activeSidePanel);
  const notepadElement = useSharedNotepad();
  const isCentral = placement === 'central';

  if (
    !block.allowed ||
    !notepadElement ||
    (slot === 'central' && !isCentral) ||
    (slot === 'panel' && isCentral)
  ) {
    return null;
  }

  if (isCentral) {
    const visible = isCentralNotepadVisible({
      placement,
      isActiveSharedNotePad: block.active,
      hasScreenShareSubscribers: screenShare.active,
      isActiveWhiteboard: whiteboard.active,
      isActiveExternalMediaPlayer: externalMedia.active,
      isActiveDisplayExternalLink: externalLink.active,
    });

    return (
      <div className={visible ? 'h-full w-full min-w-0 flex-1' : 'hidden'}>{notepadElement}</div>
    );
  }

  const isActive =
    placement === 'side' ? block.active && activeSidePanel === 'SHARED_NOTEPAD' : block.active;

  return (
    <SidePanel
      isActive={isActive}
      unmount={false}
      isFloating={placement === 'floating'}
      panelClass="shared-notepad-panel notepadMainParent"
      ariaLabel={t('footer.modal.shared-notepad').toString()}
      onResizeStateChange={onResizeStateChange}
    >
      {notepadElement}
    </SidePanel>
  );
};
