import React from 'react';
import { useTranslation } from 'react-i18next';

import {
  BreakoutIcon,
  ChatIcon,
  InsightsAiChatIcon,
  LeaveButton,
  MicIcon,
  MoreMenuIcon,
  NotepadIcon,
  ParticipantsIcon,
  PollsIcon,
  ReactionsIcon,
  RecordingIcon,
  ScreenShareIcon,
  TranslationIcon,
  WebcamIcon,
  WhiteboardIcon,
} from '../sdk/controls';
import { store } from '../sdk/unstable';

interface IFooterProps {
  extraItems?: React.ReactNode;
}

const Footer = ({ extraItems }: IFooterProps) => {
  const { t } = useTranslation();
  const isRecorder = store.getState().session.currentUser?.isRecorder;

  return (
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
          <WhiteboardIcon />
          <ReactionsIcon />
          <NotepadIcon />
          <PollsIcon />
          <BreakoutIcon />
          <TranslationIcon />
          <InsightsAiChatIcon />
          <RecordingIcon />
          <div className="icon block md:hidden">
            <ParticipantsIcon />
          </div>
          <div className="icon block md:hidden">
            <ChatIcon />
          </div>
          <MoreMenuIcon extraItems={extraItems} />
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
  );
};

export default React.memo(Footer);
