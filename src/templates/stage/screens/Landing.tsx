import React from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { RoomTitle, useDeviceSetupController, useLandingController } from '../../sdk';
import { DevicePanel, LoadingIcon, Volume } from '../../sdk/landing';
import StageGate from './StageGate';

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
      className="primary-button stage-gate-btn stage-gate-btn-primary"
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
      className="secondary-button stage-gate-btn stage-gate-btn-secondary"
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
          className="primary-button stage-gate-btn stage-gate-btn-primary"
          onClick={() => void enableDevices()}
        >
          {!micLocked && !webcamLocked && isWebcamAllowed
            ? t('landing.enable-mic-cam-btn')
            : micLocked
              ? t('landing.enable-cam-btn')
              : t('landing.enable-mic-btn')}
        </button>
        {listenOnlyButton}
      </>
    );
  }

  return (
    <StageGate
      kicker={<RoomTitle className="stage-gate-room-title" />}
      title={t('landing.ready-to-join')}
      description={t(joinPrompt)}
      panel={<DevicePanel />}
    >
      {message ? (
        <div role="status" aria-live="polite" aria-atomic="true" className="stage-gate-status">
          <LoadingIcon className="inline h-5 w-5 animate-spin" fillColor="#7aa2ff" />
          <span>{message}</span>
        </div>
      ) : (
        <div className="stage-gate-actions">{actions}</div>
      )}
    </StageGate>
  );
};

export default Landing;
