import React from 'react';
import { useTranslation } from 'react-i18next';

import { useLandingController } from '../../sdk';
import { DevicePanel, JoinModal, LoadingIcon } from '../../sdk/landing';
import LandingActions from './LandingActions';

const Landing = () => {
  const { t } = useTranslation();
  const { message: showLoadingMsg } = useLandingController();

  return (
    <JoinModal title={t('landing.modal-title')} panel={<DevicePanel />}>
      {showLoadingMsg ? (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="inner waiting-room-contents relative md:-mt-10 w-full"
        >
          <div className="texts text-center md:text-start">
            <h3 className="font-bold text-lg md:text-xl 3xl:text-2xl text-Gray-950 dark:text-white leading-snug pb-2 flex items-center justify-center md:justify-start gap-2">
              <LoadingIcon
                className={'inline w-7 h-7 text-Gray-200 animate-spin'}
                fillColor={'#004D90'}
              />
              {showLoadingMsg}
            </h3>
          </div>
        </div>
      ) : (
        <LandingActions />
      )}
    </JoinModal>
  );
};

export default Landing;
