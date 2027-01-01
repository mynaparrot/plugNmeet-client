import React from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Logo, RoomTitle, useDeviceSetupController, useLandingController } from '../../sdk';
import { DevicePanel, LoadingIcon, Volume } from '../../sdk/landing';
import '../style.css';

const primaryButtonClass = 'wb-landing-btn wb-landing-btn-primary';
const secondaryButtonClass = 'wb-landing-btn wb-landing-btn-secondary';

const Landing = () => {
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
  const { joinPrompt, join, joinAsListener, isJoinRequested, message } = useLandingController();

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

  const listenerButton = (primary: boolean) => (
    <button
      id="listenOnlyJoin"
      type="button"
      disabled={isJoinRequested}
      className={primary ? primaryButtonClass : secondaryButtonClass}
      onClick={() => joinAsListener()}
    >
      {t('landing.join-as-listener-btn')}
      <Volume />
    </button>
  );

  const enableButtonText =
    !micLocked && !webcamLocked && isWebcamAllowed
      ? t('landing.enable-mic-cam-btn')
      : micLocked
        ? t('landing.enable-cam-btn')
        : t('landing.enable-mic-btn');

  const enableButton = (
    <button
      type="button"
      disabled={isJoinRequested}
      className={secondaryButtonClass}
      onClick={() => void enableDevices()}
    >
      {enableButtonText}
    </button>
  );

  let actions: ReactNode;
  if (isHybrid) {
    actions = joinButton;
  } else if (micLocked && (webcamLocked || !isWebcamAllowed)) {
    actions = listenerButton(true);
  } else if (selectedAudioDevice !== '' || selectedVideoDevice !== '') {
    actions = (
      <div className="wb-landing-action-stack">
        {joinButton}
        {listenerButton(false)}
      </div>
    );
  } else {
    actions = (
      <div className="wb-landing-action-stack">
        {listenerButton(true)}
        {enableButton}
      </div>
    );
  }

  return (
    <div className="wb-landing" role="dialog" aria-modal="true" aria-labelledby="wb-landing-title">
      <div className="wb-landing-shell">
        <section className="wb-landing-hero">
          <div className="wb-landing-brand">
            <Logo />
          </div>
          <div className="wb-landing-hero-copy">
            <div className="wb-landing-kicker">
              <RoomTitle className="wb-landing-room-title" />
            </div>
            <h1 id="wb-landing-title" className="wb-landing-title">
              {t('landing.ready-to-join')}
            </h1>
            <p className="wb-landing-lede">{t(joinPrompt)}</p>
          </div>
          <div className="wb-landing-pulse" aria-hidden="true" />
        </section>

        <section className="wb-landing-card" aria-label={t('landing.modal-title').toString()}>
          <h2 className="wb-landing-card-title">{t('landing.modal-title')}</h2>
          <DevicePanel />
          <div className="wb-landing-actions">
            {message ? (
              <div
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="wb-landing-status"
              >
                <LoadingIcon className="wb-landing-spinner animate-spin" fillColor="currentColor" />
                <span>{message}</span>
              </div>
            ) : (
              actions
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Landing;
