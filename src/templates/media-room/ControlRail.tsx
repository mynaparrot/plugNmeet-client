import React from 'react';
import { useTranslation } from 'react-i18next';

import { useBlockState } from '../sdk';
import {
  ChatIcon,
  LeaveButton,
  MicIcon,
  ParticipantsIcon,
  ReactionsIcon,
  RecordingIcon,
  ScreenShareIcon,
  WebcamIcon,
} from '../sdk/controls';
import { store } from '../sdk/unstable';

const RecordingStatus = () => {
  const { t } = useTranslation();
  const label = t('notifications.session-recording').toString();

  return (
    <div
      className="recorder-icon recorder-status record footer-icon relative w-10 md:w-11 3xl:w-[52px] h-10 md:h-11 3xl:h-[52px] rounded-[15px] 3xl:rounded-[18px] border-[3px] 3xl:border-4 border-Red-100"
      role="status"
      aria-label={label}
    >
      <div className="footer-icon-bg relative h-full w-full flex items-center justify-center rounded-[12px] 3xl:rounded-[15px] border border-Red-200 dark:border-Red-400 shadow-IconBox has-tooltip text-Red-600 dark:text-Red-200">
        <span className="tooltip">{label}</span>
        <i className="pnm-rec text-[11px] lg:text-[12px]" aria-hidden="true" />
      </div>
    </div>
  );
};

const RecordingControl = () => {
  const block = useBlockState('recording');
  if (block.allowed) {
    return <RecordingIcon />;
  }
  if (!block.active) {
    return null;
  }
  return <RecordingStatus />;
};

const ControlRail = () => {
  const { t } = useTranslation();
  const isRecorder = store.getState().session.currentUser?.isRecorder;

  return (
    <footer
      id="main-footer"
      aria-label={t('footer.aria-label').toString()}
      className={`mr-rail ${isRecorder ? 'hidden' : ''}`}
    >
      <div className="mr-rail-group mr-rail-nav">
        <ChatIcon />
        <ParticipantsIcon />
      </div>
      <div className="mr-rail-divider" aria-hidden="true" />
      <div className="mr-rail-group mr-rail-media">
        <MicIcon />
        <WebcamIcon />
        <ScreenShareIcon />
        <ReactionsIcon />
        <RecordingControl />
      </div>
      <div className="mr-rail-leave">
        <LeaveButton />
      </div>
    </footer>
  );
};

export default React.memo(ControlRail);
