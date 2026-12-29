import React from 'react';
import { useTranslation } from 'react-i18next';

import {
  AIAgentStatus,
  BackToMainButton,
  ConnectionStatus,
  CountdownTimer,
  Duration,
  HeaderMenu,
  Logo,
  MediaDegradationBanner,
  RoomTitle,
  UserNotifications,
  VolumeControl,
} from '../sdk';
import { store } from '../sdk/unstable';

const Header = () => {
  const { t } = useTranslation();
  const isRecorder = store.getState().session.currentUser?.isRecorder;

  if (isRecorder) {
    return null;
  }

  return (
    <>
      <header id="main-header" aria-label={t('header.aria-label').toString()} className="mr-header">
        <div className="mr-header-left">
          <div className="mr-brand">
            <Logo />
          </div>
          <div className="mr-header-extras">
            <AIAgentStatus />
            <CountdownTimer />
          </div>
        </div>

        <div className="mr-header-center">
          <RoomTitle className="mr-header-title" />
        </div>

        <div className="mr-header-right">
          <BackToMainButton />
          <Duration />
          <div className="mr-header-actions">
            <UserNotifications />
            <span className="mr-header-tool">
              <ConnectionStatus />
            </span>
            <span className="mr-header-tool">
              <VolumeControl />
            </span>
            <HeaderMenu />
          </div>
        </div>
      </header>
      <MediaDegradationBanner />
    </>
  );
};

export default React.memo(Header);
