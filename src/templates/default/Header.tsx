import React from 'react';
import { useTranslation } from 'react-i18next';

import {
  AIAgentStatus,
  BackToMainButton,
  ConnectionStatus,
  CountdownTimer,
  DarkThemeSwitcher,
  Duration,
  HeaderMenu,
  Logo,
  MediaDegradationBanner,
  RoomTitle,
  UserNotifications,
  VolumeControl,
} from '../sdk';
import { store } from '../sdk/unstable';

interface IHeaderProps {
  extraItems?: React.ReactNode;
}

const Header = ({ extraItems }: IHeaderProps) => {
  const { t } = useTranslation();
  const isRecorder = store.getState().session.currentUser?.isRecorder;

  if (isRecorder) {
    return null;
  }

  return (
    <>
      <header
        id="main-header"
        aria-label={t('header.aria-label').toString()}
        className="relative z-99999 px-4 min-h-[54px] 3xl:min-h-[68px] py-1 md:py-0 flex flex-nowrap items-center justify-between bg-white dark:bg-dark-primary transition-transform border-b border-Gray-200 dark:border-Gray-800"
      >
        <div className="left md:relative z-20 flex flex-1 items-center gap-2 md:gap-2.5 lg:gap-5 justify-start">
          <Logo />
          <DarkThemeSwitcher />
          <div className="max-md:absolute max-md:top-full max-md:inset-x-0 max-md:px-3 max-md:mt-1.5 max-md:pointer-events-none md:relative">
            <CountdownTimer />
          </div>
          <div className="max-md:absolute max-md:top-full max-md:inset-x-0 max-md:px-3 max-md:mt-1.5 max-md:pointer-events-none max-md:flex max-md:justify-end md:relative">
            <AIAgentStatus />
          </div>
        </div>
        <div className="middle flex-initial min-w-0 flex items-center justify-center z-10 order-2 py-0.5 mx-2 gap-2">
          <RoomTitle />
        </div>
        <div className="right flex flex-1 items-center justify-end relative gap-0.5 z-30 order-3">
          <BackToMainButton />
          <Duration />
          <UserNotifications />
          <div className="hidden md:block">
            <ConnectionStatus />
          </div>
          <div className="hidden md:block">
            <VolumeControl />
          </div>
          <HeaderMenu extraItems={extraItems} />
        </div>
      </header>
      <MediaDegradationBanner />
    </>
  );
};

export default React.memo(Header);
