import React from 'react';
import { useTranslation } from 'react-i18next';

import { useWaitingRoomController } from '../../sdk';
import { DevicePanel, JoinModal, LoadingIcon, QueuePanel } from '../../sdk/landing';

const Waiting = () => {
  const { t } = useTranslation();
  const { message: waitingRoomMessage, isAiSessionQueue } = useWaitingRoomController();

  return (
    <JoinModal
      title={t('landing.waiting-room-title')}
      panel={isAiSessionQueue ? <QueuePanel /> : <DevicePanel />}
    >
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="inner waiting-room-contents relative md:-mt-10 w-full"
      >
        <div className="texts text-center md:text-start">
          <h3 className="font-bold text-lg md:text-xl 3xl:text-2xl text-Gray-950 dark:text-white leading-snug pb-2 flex items-center justify-center md:justify-start gap-2">
            <LoadingIcon
              className={'inline h-5 w-5 text-Gray-200 animate-spin'}
              fillColor={'#004D90'}
            />
            {t('landing.waiting-for-approval-title')}
          </h3>
          <p className="max-w-prose text-sm leading-relaxed 3xl:text-base text-Gray-800 dark:text-white/90 md:ps-7">
            {waitingRoomMessage}
          </p>
        </div>
      </div>
    </JoinModal>
  );
};

export default Waiting;
