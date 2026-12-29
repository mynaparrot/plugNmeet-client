import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Header from '../default/Header';
import {
  APP_LAYOUT_CLASSES,
  Chat,
  LayoutWrapper,
  Participants,
  ScreenShare,
  Webcams,
  useMainAreaCustomCSS,
  useMainAreaState,
  useVideoLayout,
} from '../sdk';
import {
  ChatIcon,
  LeaveButton,
  MicIcon,
  ParticipantsIcon,
  ReactionsIcon,
  ScreenShareIcon,
  WebcamIcon,
} from '../sdk/controls';
import { store } from '../sdk/unstable';

const Layout = () => {
  const { t } = useTranslation();
  const [isResizing, setIsResizing] = useState(false);
  const isRecorder = store.getState().session.currentUser?.isRecorder;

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

  const hasOpenSidePanel = activeSidePanel === 'CHAT' || activeSidePanel === 'PARTICIPANTS';
  const { showVerticalVideoView, showVideoElms, pinCamUserId } = useVideoLayout({
    hasScreenShareSubscribers,
    isActiveWhiteboard: false,
    isActiveExternalMediaPlayer: false,
    isActiveDisplayExternalLink: false,
    isActiveCentralNotepad: false,
    hasVideoSubscribers,
  });

  const mainAreaClasses = `plugNmeet-app-main-area overflow-hidden relative flex flex-1 w-full ${mainAreaCustomCSS} column-camera-width-${columnCameraWidth} column-camera-position-${columnCameraPosition} ${isResizing ? 'side-panel-resizing' : ''}`;
  const middleAreaClasses = `middle-area relative transition-all duration-300 w-full ${
    hasOpenSidePanel ? APP_LAYOUT_CLASSES.middleAreaOpen : ''
  } ${isResizing ? 'transition-none!' : ''}`;

  return (
    <main className="plugNmeet-app overflow-hidden h-full flex flex-col" aria-label="Main content">
      <Header />
      <div id="main-area" className={mainAreaClasses}>
        <div className="inner flex justify-between flex-1 min-w-0">
          <div className={middleAreaClasses}>
            <LayoutWrapper
              isActiveScreenShare={hasScreenShareSubscribers}
              showVideoElms={showVideoElms}
              showVerticalVideoView={showVerticalVideoView}
              pinCamUserId={pinCamUserId}
            >
              <Webcams mode={showVerticalVideoView ? 'vertical' : 'grid'} />
              <ScreenShare />
            </LayoutWrapper>
          </div>
          <Participants onResizeStateChange={setIsResizing} />
          <Chat onResizeStateChange={setIsResizing} />
        </div>
      </div>

      <footer
        id="main-footer"
        aria-label={t('footer.aria-label').toString()}
        className={`px-2 md:px-4 flex items-center justify-between bg-Gray-25 dark:border-Gray-800 dark:bg-dark-primary h-[54px] 3xl:h-[76px] border-t border-Gray-200 relative z-[100] ${
          isRecorder ? 'hidden' : ''
        }`}
      >
        <div className="footer-inner flex items-center justify-between w-full">
          <div className="footer-left w-[155px] lg:w-72 flex items-center gap-1 3xl:gap-2 relative z-50">
            <MicIcon />
            <WebcamIcon />
          </div>
          <div className="footer-middle flex items-center gap-1 3xl:gap-2">
            <ScreenShareIcon />
            <ReactionsIcon />
            <div className="icon block md:hidden">
              <ParticipantsIcon />
            </div>
            <div className="icon block md:hidden">
              <ChatIcon />
            </div>
            <div className="icon block md:hidden">
              <LeaveButton />
            </div>
          </div>
          <div className="footer-right w-[155px] lg:w-72 hidden md:flex items-center justify-end gap-2">
            <ParticipantsIcon />
            <ChatIcon />
            <div className="line h-6 w-px bg-Gray-200 dark:bg-Gray-700"></div>
            <LeaveButton />
          </div>
        </div>
      </footer>
    </main>
  );
};

export default Layout;
