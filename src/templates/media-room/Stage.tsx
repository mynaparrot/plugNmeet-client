import React, { useState } from 'react';

import {
  APP_LAYOUT_CLASSES,
  ActiveSpeakers,
  Chat,
  LayoutWrapper,
  Participants,
  ScreenShare,
  useMainAreaCustomCSS,
  useMainAreaState,
  useVideoLayout,
  Webcams,
} from '../sdk';
import ControlRail from './ControlRail';

const Stage = () => {
  const [isResizing, setIsResizing] = useState(false);

  const {
    columnCameraWidth,
    columnCameraPosition,
    activeSidePanel,
    hasScreenShareSubscribers,
    hasVideoSubscribers,
  } = useMainAreaState();

  const mainAreaCustomCSS = useMainAreaCustomCSS({
    hasScreenShareSubscribers,
    isActiveWhiteboard: false,
    isActiveExternalMediaPlayer: false,
    isActiveDisplayExternalLink: false,
    isActiveCentralNotepad: false,
  });

  const { showVerticalVideoView, showVideoElms, pinCamUserId } = useVideoLayout({
    hasScreenShareSubscribers,
    isActiveWhiteboard: false,
    isActiveExternalMediaPlayer: false,
    isActiveDisplayExternalLink: false,
    isActiveCentralNotepad: false,
    hasVideoSubscribers,
  });

  const hasOpenSidePanel = activeSidePanel === 'CHAT' || activeSidePanel === 'PARTICIPANTS';
  const mainAreaClasses = `plugNmeet-app-main-area overflow-hidden relative flex flex-1 w-full ${mainAreaCustomCSS} column-camera-width-${columnCameraWidth} column-camera-position-${columnCameraPosition} ${isResizing ? 'side-panel-resizing' : ''}`;
  const middleAreaClasses = `middle-area relative w-full transition-all duration-300 ${hasOpenSidePanel ? APP_LAYOUT_CLASSES.middleAreaOpen : ''} ${isResizing ? 'transition-none!' : ''}`;

  return (
    <div id="main-area" className={mainAreaClasses}>
      <div className="inner flex justify-between flex-1 min-w-0">
        <div className={middleAreaClasses}>
          <div className="mr-stage-shell">
            <LayoutWrapper
              isActiveScreenShare={hasScreenShareSubscribers}
              showVideoElms={showVideoElms}
              showVerticalVideoView={showVerticalVideoView}
              pinCamUserId={pinCamUserId}
            >
              <ActiveSpeakers />
              <Webcams mode={showVerticalVideoView ? 'vertical' : 'grid'} />
              <ScreenShare />
            </LayoutWrapper>
          </div>
        </div>
        <Participants onResizeStateChange={setIsResizing} />
        <Chat onResizeStateChange={setIsResizing} />
        <ControlRail />
      </div>
    </div>
  );
};

export default Stage;
