import React from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useDeviceSetupController, useLandingController } from '../../sdk';
import { Volume } from '../../sdk/landing';

const primaryButtonClass =
  'primary-button w-full h-10 3xl:h-11 cursor-pointer text-sm 3xl:text-base font-semibold bg-Blue hover:bg-white border border-Blue2-600 rounded-[15px] text-white hover:text-Gray-950 transition-all duration-300 shadow-button-shadow disabled:bg-Gray-200 disabled:border-Gray-300 disabled:text-Gray-400 disabled:cursor-not-allowed dark:disabled:bg-dark-secondary dark:disabled:text-Gray-600';
const secondaryButtonClass =
  'secondary-button w-full h-10 3xl:h-11 cursor-pointer text-sm 3xl:text-base font-semibold bg-Gray-25 hover:bg-Blue dark:hover:bg-Blue hover:text-white border border-Gray-300 rounded-[15px] flex justify-center items-center gap-2 transition-all duration-300 shadow-button-shadow dark:bg-dark-secondary dark:text-white dark:shadow-none dark:border-Gray-800 disabled:bg-Gray-200 disabled:border-Gray-300 disabled:text-Gray-400 disabled:cursor-not-allowed dark:disabled:bg-dark-secondary dark:disabled:text-Gray-600';
const enableButtonClass =
  'primary-button w-full h-10 3xl:h-11 cursor-pointer text-sm 3xl:text-base font-semibold hover:bg-white border rounded-[15px] transition-all duration-300 shadow-button-shadow relative border-Blue2-600 bg-Blue text-white hover:text-Gray-950 disabled:bg-Gray-200 disabled:border-Gray-300 disabled:text-Gray-400 disabled:cursor-not-allowed dark:disabled:bg-dark-secondary dark:disabled:text-Gray-600';

const LandingActions = () => {
  const { t } = useTranslation();
  const {
    selectedAudioDevice,
    selectedVideoDevice,
    enableDevices,
    micLocked,
    webcamLocked,
    isWebcamAllowed,
    isHybrid,
  } = useDeviceSetupController();
  const { joinPrompt, join, joinAsListener, isJoinRequested } = useLandingController();

  const enableDeviceButtonText =
    !micLocked && !webcamLocked && isWebcamAllowed
      ? t('landing.enable-mic-cam-btn')
      : micLocked
        ? t('landing.enable-cam-btn')
        : t('landing.enable-mic-btn');

  const joinButton = (
    <button
      type="button"
      disabled={isJoinRequested}
      className={primaryButtonClass}
      onClick={() => join()}
    >
      {t('join')}
    </button>
  );

  const listenOnlyButton = (
    <button
      id="listenOnlyJoin"
      type="button"
      disabled={isJoinRequested}
      className={secondaryButtonClass}
      onClick={() => joinAsListener()}
    >
      {t('landing.join-as-listener-btn')}
      <Volume />
    </button>
  );

  let actions: ReactNode;
  if (isHybrid) {
    actions = joinButton;
  } else if (micLocked && (webcamLocked || !isWebcamAllowed)) {
    actions = listenOnlyButton;
  } else if (selectedAudioDevice !== '' || selectedVideoDevice !== '') {
    actions = joinButton;
  } else {
    actions = (
      <>
        <button
          type="button"
          disabled={isJoinRequested}
          className={enableButtonClass}
          onClick={() => void enableDevices()}
        >
          {enableDeviceButtonText}
        </button>
        {listenOnlyButton}
      </>
    );
  }

  return (
    <div className="inner relative w-full">
      <div className="texts text-center md:text-start">
        <h3 className="font-bold text-xl 3xl:text-2xl text-Gray-950 dark:text-white leading-snug pb-2">
          {t('landing.ready-to-join')}
        </h3>
        <p className="text-sm 3xl:text-base text-Gray-800 dark:text-white/90">{t(joinPrompt)}</p>
      </div>
      <div className="buttons grid gap-3 w-full pt-10">{actions}</div>
    </div>
  );
};

export default LandingActions;
