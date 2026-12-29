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

const StageConsole = () => {
  const { t } = useTranslation();
  const isRecorder = store.getState().session.currentUser?.isRecorder;

  return (
    <footer
      id="main-footer"
      aria-label={t('footer.aria-label').toString()}
      className={`stage-console ${isRecorder ? 'hidden' : ''}`}
    >
      <div className="stage-console-deck">
        <div className="stage-console-group stage-console-present">
          <MicIcon />
          <WebcamIcon />
          <div className="stage-console-present-content hidden md:flex items-center gap-1 3xl:gap-2">
            <span className="stage-console-divider hidden lg:block" aria-hidden="true" />
            <ScreenShareIcon />
            <WhiteboardIcon />
            <NotepadIcon />
          </div>
        </div>

        <span className="stage-console-divider hidden md:block" aria-hidden="true" />

        <div className="stage-console-group stage-console-engage">
          <ReactionsIcon />
          <PollsIcon />
          <BreakoutIcon />
          <TranslationIcon />
          <InsightsAiChatIcon />
          <RecordingIcon />
        </div>

        <span className="stage-console-divider hidden md:block" aria-hidden="true" />

        <div className="stage-console-group stage-console-room">
          <div className="icon block md:hidden">
            <ParticipantsIcon />
          </div>
          <div className="icon block md:hidden">
            <ChatIcon />
          </div>
          <MoreMenuIcon />
          <div className="icon block md:hidden">
            <LeaveButton />
          </div>
          <div className="hidden md:flex items-center gap-1 3xl:gap-2">
            <ParticipantsIcon />
            <ChatIcon />
            <span className="stage-console-divider" aria-hidden="true" />
            <LeaveButton />
          </div>
        </div>
      </div>
    </footer>
  );
};

export default StageConsole;
