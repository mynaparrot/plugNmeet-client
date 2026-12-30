import React, { useState } from 'react';

import { useAppSelector } from '../../../store';
import {
  getSharedNotepadPlacement,
  isCentralNotepadVisible,
} from '../../../helpers/aiAgentSession';
import { APP_LAYOUT_CLASSES } from '../../../helpers/dimensions';
import { useMainAreaState } from '../../../components/main-area/hooks/useMainAreaState';
import { useMainAreaCustomCSS } from '../../../components/main-area/hooks/useMainAreaCustomCSS';
import { useVideoLayout } from '../../../components/main-area/hooks/useVideoLayout';
import LayoutWrapper from '../../../components/main-area/layoutWrapper';
import { useStageDocking } from '../../../components/main-area/docking/stageDocking';
import { useIsDesktopLayout } from '../../../components/main-area/hooks/useIsDesktopLayout';
import {
  ActiveSpeakers,
  ExternalLink,
  ExternalMediaPlayer,
  InsightsAiChat,
  ScreenShare,
  Transcription,
  Webcams,
  Whiteboard,
} from './stage';
import { BreakoutRooms, Chat, Participants, Polls, SharedNotepad } from './panels';

export const DefaultStage = () => {
  const [isResizing, setIsResizing] = useState(false);
  const isDesktop = useIsDesktopLayout();
  const { sidePanelEnabled, sidePanelDock, webcamStripEnabled, webcamStripDock } =
    useStageDocking();

  const {
    activeSidePanel,
    isActiveSharedNotePad,
    hasScreenShareSubscribers,
    hasVideoSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink,
  } = useMainAreaState();

  const sharedNotepadPlacement = useAppSelector(getSharedNotepadPlacement);
  const centralNotepadVisible = isCentralNotepadVisible({
    placement: sharedNotepadPlacement,
    isActiveSharedNotePad,
    hasScreenShareSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer: !!isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink: !!isActiveDisplayExternalLink,
  });

  const customCSS = useMainAreaCustomCSS({
    hasScreenShareSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink,
    isActiveCentralNotepad: centralNotepadVisible,
  });

  const { showVerticalVideoView, showVideoElms, pinCamUserId } = useVideoLayout({
    hasScreenShareSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer: !!isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink: !!isActiveDisplayExternalLink,
    isActiveCentralNotepad: centralNotepadVisible,
    hasVideoSubscribers,
  });

  const hasPhysicalSidePanelDock = sidePanelEnabled && isDesktop;
  const effectiveWebcamDock = webcamStripEnabled && isDesktop ? webcamStripDock : null;
  const showWebcamStrip = showVideoElms && (showVerticalVideoView || !!pinCamUserId);
  const shiftActiveSpeakersForTopStrip =
    !!effectiveWebcamDock && effectiveWebcamDock === 'top' && showWebcamStrip;

  const mainAreaClasses = `plugNmeet-app-main-area overflow-hidden relative flex flex-1 w-full ${customCSS} ${isResizing ? 'side-panel-resizing' : ''}`;
  const middleAreaOpenClass = hasPhysicalSidePanelDock
    ? sidePanelDock === 'left'
      ? APP_LAYOUT_CLASSES.middleAreaOpenLeft
      : APP_LAYOUT_CLASSES.middleAreaOpenRight
    : APP_LAYOUT_CLASSES.middleAreaOpen;
  const middleAreaClasses = `middle-area relative transition-all duration-300 w-full ${
    activeSidePanel ? middleAreaOpenClass : ''
  } ${isResizing ? 'transition-none!' : ''}`;

  return (
    <div id="main-area" className={mainAreaClasses}>
      <div className="inner flex justify-between flex-1 min-w-0">
        <div className={middleAreaClasses}>
          <div
            className={`absolute ${
              shiftActiveSpeakersForTopStrip
                ? 'top-[calc(var(--webcam-strip-height)+0.5rem)]'
                : 'top-2'
            } start-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2 z-[9999] pointer-events-none w-full [will-change:transform] [backface-visibility:hidden]`}
          >
            <ActiveSpeakers />
          </div>
          <LayoutWrapper
            isActiveScreenShare={hasScreenShareSubscribers}
            showVideoElms={showVideoElms}
            showVerticalVideoView={showVerticalVideoView}
            pinCamUserId={pinCamUserId}
          >
            <Webcams mode={showVerticalVideoView ? 'vertical' : 'grid'} />
            <ScreenShare />
            <InsightsAiChat />
            <Whiteboard />
            <Transcription />
            <ExternalMediaPlayer />
            <ExternalLink />
            <SharedNotepad slot="central" />
          </LayoutWrapper>
        </div>
        <SharedNotepad slot="panel" onResizeStateChange={setIsResizing} />
        <Participants onResizeStateChange={setIsResizing} />
        <Chat onResizeStateChange={setIsResizing} />
        <Polls onResizeStateChange={setIsResizing} />
        <BreakoutRooms onResizeStateChange={setIsResizing} />
      </div>
    </div>
  );
};
